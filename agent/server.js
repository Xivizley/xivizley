const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const http = require('http');
const https = require('https');
const { exec, execSync } = require('child_process');
const si = require('systeminformation');
const Docker = require('dockerode');
const rateLimit = require('express-rate-limit');
const yaml = require('js-yaml');

const app = express();
const PORT = parseInt(process.env.PORT || '8050', 10);
const DOCKER_SOCKET = process.env.DOCKER_SOCKET || '/var/run/docker.sock';
const DEPLOY_DIR = '/root/xivizley-stack';
const AGENT_TOKEN = process.env.XIV_AGENT_TOKEN || '';

let docker;
try { docker = new Docker({ socketPath: DOCKER_SOCKET }); } catch { docker = new Docker(); }

// ─── Brute-Force & Rate-Limiting Protection ──────────────────
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Çok fazla istek yapıldı. Lütfen 15 dakika sonra tekrar deneyin.' },
});

const authFailureLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  skipSuccessfulRequests: true,
  message: { error: 'Çok fazla hatalı güvenlik anahtarı denendi. IP adresiniz 15 dakika askıya alındı.' },
});

// ─── Path Traversal Guard (Strict Relative Boundary Check) ─
function getSafePath(userPath) {
  const base = path.resolve(DEPLOY_DIR);
  if (!userPath) return base;
  const clean = userPath.replace(/^[\\\/]+/, '');
  const resolved = path.resolve(base, clean);
  const rel = path.relative(base, resolved);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('Güvenlik İhlali: Belirtilen dizin dışına erişim engellendi (Path Traversal Protection).');
  }
  return resolved;
}

// ─── Cloud Push YAML Validator ─────
function validateComposeYaml(yamlString) {
  if (typeof yamlString !== 'string' || !yamlString.trim()) {
    throw new Error('Geçersiz YAML verisi');
  }
  let parsed;
  try {
    parsed = yaml.load(yamlString);
  } catch (err) {
    throw new Error('YAML Sözdizimi Hatası: ' + err.message);
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Geçersiz Docker Compose yapısı');
  }
  if (!parsed.services || typeof parsed.services !== 'object' || Object.keys(parsed.services).length === 0) {
    throw new Error('Docker Compose dosyasında en az bir servis ("services") tanımlanmalıdır.');
  }
  return true;
}

// ─── Strict CORS Configuration ──────────────────────────────
const ALLOWED_ORIGINS = [
  'https://xivizley.com.tr',
  'https://www.xivizley.com.tr',
  'https://xivizley.xyz',
  'https://www.xivizley.xyz',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

app.use(cors({
  origin: function(origin, callback) {
    if (!origin) return callback(null, true);
    const isAllowed = ALLOWED_ORIGINS.includes(origin) ||
                      origin.endsWith('.xivizley.com.tr') ||
                      origin.endsWith('.xivizley.xyz');
    if (isAllowed) {
      return callback(null, true);
    }
    return callback(new Error('CORS Policy: Bu origin adresi üzerinden ajana erişim engellendi.'));
  },
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/api/', apiLimiter);

// ─── Security Token Middleware for all /api endpoints ──────
app.use('/api', authFailureLimiter, (req, res, next) => {
  if (req.path === '/ping') return res.json({ ok: true });

  const authHeader = req.headers['authorization'];
  const tokenHeader = req.headers['x-agent-token'];

  const bearerToken = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const clientToken = bearerToken || tokenHeader;

  if (AGENT_TOKEN && clientToken === AGENT_TOKEN) {
    return next();
  }

  return res.status(401).json({
    error: 'Yetkisiz erişim: Geçersiz veya eksik XIVIZLEY Agent Güvenlik Anahtarı (Token).',
    authenticated: false,
  });
});

app.get('/api/stats', async (req, res) => {
  try {
    const [cpu, mem, fsSize, net, time, osInfo] = await Promise.all([
      si.currentLoad(), si.mem(), si.fsSize(), si.networkStats(), si.time(), si.osInfo()
    ]);
    const mainDisk = fsSize.find((d) => d.mount === '/' || d.mount === '/root') || fsSize[0] || { size: 50*1024*1024*1024, used: 5*1024*1024*1024, use: 10 };
    res.json({
      cpu: { usage: Math.round(cpu.currentLoad || 0), cores: cpu.cpus?.length || 2 },
      memory: { totalMB: Math.round(mem.total / 1024 / 1024), usedMB: Math.round(mem.active / 1024 / 1024), percent: Math.round((mem.active / mem.total) * 100) },
      disk: { totalGB: (mainDisk.size / 1024 / 1024 / 1024).toFixed(1), usedGB: (mainDisk.used / 1024 / 1024 / 1024).toFixed(1), percent: Math.round(mainDisk.use || 0) },
      network: { rxSecKB: net[0] ? (net[0].rx_sec / 1024).toFixed(1) : '0', txSecKB: net[0] ? (net[0].tx_sec / 1024).toFixed(1) : '0' },
      uptime: Math.floor(time.uptime),
      hostname: osInfo.hostname || 'xivizley-vds',
      os: (() => {
        try {
          if (fs.existsSync('/etc/host-os-release')) {
            const raw = fs.readFileSync('/etc/host-os-release', 'utf8');
            const match = raw.match(/PRETTY_NAME="([^"]+)"/);
            if (match && match[1]) return match[1];
          }
        } catch (e) {}
        return (osInfo.distro || '') + ' ' + (osInfo.release || '');
      })(),
      sponsor: 'XIVIZLEY Güvenli Homelab & VDS Altyapısı ⚡',
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/containers', async (req, res) => {
  try {
    const containers = await docker.listContainers({ all: true });
    const formatted = containers.map((c) => ({
      Id: c.Id,
      id: c.Id,
      shortId: c.Id.slice(0, 12),
      Names: c.Names || [c.Id.slice(0, 12)],
      name: c.Names && c.Names[0] ? c.Names[0].replace(/^\//, '') : c.Id.slice(0, 12),
      Image: c.Image,
      image: c.Image,
      State: c.State,
      state: c.State,
      Status: c.Status,
      status: c.Status,
      isRunning: c.State === 'running',
      Ports: (c.Ports || []).map((p) => ({
        PublicPort: p.PublicPort,
        PrivatePort: p.PrivatePort,
        Type: p.Type,
        public: p.PublicPort,
        private: p.PrivatePort,
        type: p.Type,
      })),
      ports: (c.Ports || []).map((p) => ({ public: p.PublicPort, private: p.PrivatePort, type: p.Type })).filter((p) => p.public),
      created: c.Created,
    }));
    res.json({ containers: formatted });
  } catch (err) { res.status(500).json({ error: err.message, containers: [] }); }
});

app.post('/api/containers/:id/:action', async (req, res) => {
  const { id, action } = req.params;
  try {
    const container = docker.getContainer(id);
    if (action === 'start') await container.start();
    else if (action === 'stop') await container.stop();
    else if (action === 'restart') await container.restart();
    else if (action === 'remove') await container.remove({ force: true });
    res.json({ success: true, action, id });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/containers/:id/logs', async (req, res) => {
  try {
    const container = docker.getContainer(req.params.id);
    const logBuffer = await container.logs({ stdout: true, stderr: true, tail: 100, timestamps: true });
    res.json({ logs: logBuffer.toString('utf8').replace(/[\\x00-\\x08\\x0B-\\x1F\\x7F]/g, '') });
  } catch (err) { res.status(500).json({ error: err.message, logs: '' }); }
});

const APP_STORE_CATALOG = [
  { id: 'plex', name: 'Plex Media Server', category: 'Medya', icon: '🎬', color: '#E5A00D', desc: 'Film ve dizi akış sunucusu.', webPort: 32400, compose: '  plex:\\n    image: linuxserver/plex:latest\\n    container_name: plex\\n    restart: unless-stopped\\n    ports:\\n      - "32400:32400/tcp"\\n    volumes:\\n      - ./plex/config:/config\\n      - /mnt/media:/data\\n' },
  { id: 'jellyfin', name: 'Jellyfin', category: 'Medya', icon: '🍿', color: '#00A4DC', desc: 'Açık kaynak medya platformu.', webPort: 8096, compose: '  jellyfin:\\n    image: jellyfin/jellyfin:latest\\n    container_name: jellyfin\\n    restart: unless-stopped\\n    ports:\\n      - "8096:8096/tcp"\\n' },
  { id: 'nextcloud', name: 'Nextcloud', category: 'Bulut', icon: '☁️', color: '#0082C9', desc: 'Kişisel bulut depolama.', webPort: 8080, compose: '  nextcloud:\\n    image: nextcloud:28-apache\\n    container_name: nextcloud\\n    restart: unless-stopped\\n    ports:\\n      - "8080:80/tcp"\\n    environment:\\n      - NEXTCLOUD_ADMIN_USER=admin\\n      - NEXTCLOUD_ADMIN_PASSWORD=CHANGE_ME_NOW\\n      - APACHE_DISABLE_REWRITE_IP=1\\n      - SQLITE_DATABASE=nextcloud\\n    volumes:\\n      - ./nextcloud/html:/var/www/html\\n' },
  { id: 'vaultwarden', name: 'Vaultwarden', category: 'Güvenlik', icon: '🔐', color: '#175DDC', desc: 'Kişisel şifre kasası.', webPort: 8180, compose: '  vaultwarden:\\n    image: vaultwarden/server:latest\\n    container_name: vaultwarden\\n    restart: unless-stopped\\n    ports:\\n      - "8180:80/tcp"\\n' },
  { id: 'adguard-home', name: 'AdGuard Home', category: 'Ağ & DNS', icon: '🛡️', color: '#67B346', desc: 'Reklam engelleyici DNS.', webPort: 8053, compose: '  adguard-home:\\n    image: adguard/adguardhome:latest\\n    container_name: adguard-home\\n    restart: unless-stopped\\n    ports:\\n      - "53:53/tcp"\\n      - "53:53/udp"\\n      - "8053:80/tcp"\\n' },
  { id: 'uptime-kuma', name: 'Uptime Kuma', category: 'İzleme', icon: '📊', color: '#5CDD8B', desc: '7/24 Sunucu ve site izleme.', webPort: 3001, compose: '  uptime-kuma:\\n    image: louislam/uptime-kuma:latest\\n    container_name: uptime-kuma\\n    restart: unless-stopped\\n    ports:\\n      - "3001:3001/tcp"\\n' },
  { id: 'n8n', name: 'n8n Otomasyon', category: 'DevOps', icon: '🤖', color: '#EF4444', desc: 'İş akışı otomasyonu.', webPort: 5678, compose: '  n8n:\\n    image: n8nio/n8n:latest\\n    container_name: n8n\\n    restart: unless-stopped\\n    ports:\\n      - "5678:5678/tcp"\\n' },
  { id: 'qbittorrent', name: 'qBittorrent', category: 'İndirme', icon: '📥', color: '#4285F4', desc: 'Torrent indirici.', webPort: 8080, compose: '  qbittorrent:\\n    image: linuxserver/qbittorrent:latest\\n    container_name: qbittorrent\\n    restart: unless-stopped\\n    ports:\\n      - "8080:8080/tcp"\\n' }
];

app.get('/api/apps', (req, res) => res.json({ apps: APP_STORE_CATALOG }));

app.post('/api/apps/install', async (req, res) => {
  const appDef = APP_STORE_CATALOG.find((a) => a.id === req.body.appId);
  if (!appDef) return res.status(404).json({ error: 'Uygulama bulunamadı' });
  const appDir = path.join(DEPLOY_DIR, 'apps', appDef.id);
  fs.mkdirSync(appDir, { recursive: true });
  let composeContent = appDef.compose;
  let autoSecret = null;
  if (composeContent.includes('CHANGE_ME_NOW')) {
    autoSecret = crypto.randomBytes(16).toString('hex');
    composeContent = composeContent.replace('CHANGE_ME_NOW', autoSecret);
  }

  fs.writeFileSync(path.join(appDir, 'docker-compose.yml'), `version: '3.8'\\nservices:\\n${composeContent}`, 'utf8');
  exec(`cd "${appDir}" && docker compose up -d`, (err, stdout, stderr) => {
    if (err) return res.status(500).json({ error: stderr || err.message });
    res.json({
      success: true,
      message: `${appDef.name} başarıyla kuruldu!`,
      credentials: autoSecret ? { username: 'admin', password: autoSecret } : null
    });
  });
});

let currentDeployState = {
  isRunning: false,
  status: 'idle',
  logs: '',
  startedAt: null,
  finishedAt: null,
};

app.get('/api/deploy/status', (req, res) => {
  const logFile = path.join(DEPLOY_DIR, 'deploy.log');
  let fileLogs = '';
  try {
    if (fs.existsSync(logFile)) {
      fileLogs = fs.readFileSync(logFile, 'utf8');
    }
  } catch (e) {}

  res.json({
    isRunning: currentDeployState.isRunning,
    status: currentDeployState.status,
    logs: fileLogs || currentDeployState.logs || 'Henüz canlı dağıtım başlatılmadı.',
    startedAt: currentDeployState.startedAt,
    finishedAt: currentDeployState.finishedAt,
  });
});

app.post('/api/cloud-push', async (req, res) => {
  const { composeYaml, title } = req.body;
  if (!composeYaml) return res.status(400).json({ error: 'Compose YAML verisi eksik' });
  try {
    validateComposeYaml(composeYaml);

    fs.mkdirSync(DEPLOY_DIR, { recursive: true });
    const composeFile = path.join(DEPLOY_DIR, 'docker-compose.yml');
    fs.writeFileSync(composeFile, composeYaml, 'utf8');

    const logFile = path.join(DEPLOY_DIR, 'deploy.log');
    const header = [
      '==========================================================',
      '🚀 [XIVIZLEY LIVE DEPLOY] ' + (title || 'Homelab Mimarisi'),
      '📅 Başlangıç: ' + new Date().toLocaleString('tr-TR'),
      '📁 Dizin: ' + DEPLOY_DIR,
      '==========================================================',
      '⚡ [1/3] docker compose pull başlatılıyor...',
      '',
    ].join('\\n');
    fs.writeFileSync(logFile, header, 'utf8');

    currentDeployState = {
      isRunning: true,
      status: 'running',
      logs: header,
      startedAt: new Date().toISOString(),
      finishedAt: null,
    };

    const cmd = 'cd "' + DEPLOY_DIR + '" && docker compose pull >> "' + logFile + '" 2>&1 && echo "\\n⚡ [2/3] docker compose up -d başlatılıyor...\\n" >> "' + logFile + '" && docker compose up -d --remove-orphans >> "' + logFile + '" 2>&1 && echo "\\n🎉 [3/3] Tebrikler! Tüm konteynerler başarıyla ayağa kaldırıldı.\\n" >> "' + logFile + '"';

    exec(cmd, (err, stdout, stderr) => {
      currentDeployState.isRunning = false;
      currentDeployState.finishedAt = new Date().toISOString();
      if (err) {
        currentDeployState.status = 'error';
        try { fs.appendFileSync(logFile, '\\n❌ Dağıtım Hatası: ' + (stderr || err.message) + '\\n'); } catch(e) {}
      } else {
        currentDeployState.status = 'success';
      }
    });

    res.json({
      success: true,
      message: (title || 'Stack') + ' canlı dağıtımı başlatıldı! Canlı terminalden indirme ve başlatma adımlarını takip edebilirsiniz.',
      status: 'started',
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/deploy', (req, res, next) => {
  req.url = '/api/cloud-push';
  app.handle(req, res, next);
});

app.get('/api/files', (req, res) => {
  try {
    const targetPath = getSafePath(req.query.path);
    const items = fs.readdirSync(targetPath, { withFileTypes: true });
    res.json({
      currentPath: path.relative(DEPLOY_DIR, targetPath) || '',
      items: items.map((item) => ({
        name: item.name, isDirectory: item.isDirectory(),
        size: item.isDirectory() ? 0 : (fs.statSync(path.join(targetPath, item.name)).size || 0),
        path: path.relative(DEPLOY_DIR, path.join(targetPath, item.name))
      })).sort((a, b) => b.isDirectory - a.isDirectory || a.name.localeCompare(b.name))
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/files/content', (req, res) => {
  try {
    const filePath = getSafePath(req.query.path);
    res.json({ content: fs.readFileSync(filePath, 'utf8'), path: req.query.path });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/files/save', (req, res) => {
  try {
    const filePath = getSafePath(req.body.path);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, req.body.content, 'utf8');
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/ai/diagnose', async (req, res) => {
  try {
    const containers = await docker.listContainers({ all: true });
    const stopped = containers.filter((c) => c.State !== 'running');
    const running = containers.filter((c) => c.State === 'running');
    const mem = await si.mem();
    const issues = [];
    if (stopped.length > 0) issues.push(`🔴 ${stopped.length} konteyner durdurulmuş durumda.`);
    if (Math.round((mem.active / mem.total) * 100) > 85) issues.push('⚠️ RAM kullanımı yüksek.');
    res.json({
      score: issues.length === 0 ? 100 : 80,
      summary: issues.length === 0 ? 'Tüm sistemler ve konteynerler sağlıklı ve güvenli çalışıyor.' : 'Bazı sistem uyarıları var.',
      issues, runningCount: running.length, stoppedCount: stopped.length
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Dual HTTPS/HTTP Listener with Auto Self-Signed Cert
const certDir = path.join(__dirname, 'certs');
fs.mkdirSync(certDir, { recursive: true });
const keyPath = path.join(certDir, 'key.pem');
const certPath = path.join(certDir, 'cert.pem');

if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
  try {
    execSync('openssl req -x509 -nodes -days 730 -newkey rsa:2048 -keyout "' + keyPath + '" -out "' + certPath + '" -subj "/CN=xivizley-os" 2>/dev/null');
  } catch (e) {}
}

if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
  const sslOpts = {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
  };
  https.createServer(sslOpts, app).listen(PORT, '0.0.0.0', () => {
    console.log(`🔒 XIVIZLEY Agent HTTPS running securely on port ${PORT} with Token Auth.`);
  });
} else {
  http.createServer(app).listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 XIVIZLEY Agent running on port ${PORT} with Token Auth.`);
  });
}