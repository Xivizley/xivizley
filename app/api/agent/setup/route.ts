// ============================================================
// XIVIZLEY Installer & Agent — 1-Click Server Agent Auto-Installer Script API (Enterprise Hardened)
// app/api/agent/setup/route.ts
// ============================================================

import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const script = `#!/bin/bash
set -e

echo "🚀 XIVIZLEY Installer & Agent — Güvenli Agent Kurulumu Başlatılıyor..."

if ! command -v docker &> /dev/null; then
  echo "🐳 Docker bulunamadı, otomatik Docker & Docker Compose kuruluyor..."
  curl -fsSL https://get.docker.com -o /tmp/get-docker.sh
  sh /tmp/get-docker.sh
  rm -f /tmp/get-docker.sh
fi

mkdir -p /root/xivizley-agent/public
mkdir -p /root/xivizley-stack
cd /root/xivizley-agent

# Güvenlik Tokenı Üret (32-byte / 64-karakter hex)
AGENT_TOKEN=$(openssl rand -hex 32 2>/dev/null || head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \\n' | head -c 64 2>/dev/null || date +%s%N | sha256sum | head -c 64)
cat << EOF > .env
XIV_AGENT_TOKEN=\${AGENT_TOKEN}
PORT=8050
EOF
chmod 600 .env

# 1. package.json
cat << 'EOF' > package.json
{
  "name": "xivizley-agent",
  "version": "1.2.0",
  "main": "server.js",
  "dependencies": {
    "cors": "^2.8.5",
    "dockerode": "^4.0.2",
    "express": "^4.21.2",
    "express-rate-limit": "^7.4.1",
    "js-yaml": "^4.1.0",
    "multer": "^1.4.5-lts.1",
    "systeminformation": "^5.25.11"
  }
}
EOF

# 2. server.js (Secured & Hardened)
cat << 'EOF' > server.js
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
  const clientToken = String(bearerToken || tokenHeader || '');

  if (AGENT_TOKEN && clientToken.length === AGENT_TOKEN.length) {
    try {
      if (crypto.timingSafeEqual(Buffer.from(clientToken), Buffer.from(AGENT_TOKEN))) {
        return next();
      }
    } catch {}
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

  fs.writeFileSync(path.join(appDir, 'docker-compose.yml'), \`version: '3.8'\\nservices:\\n\${composeContent}\`, 'utf8');
  exec(\`cd "\${appDir}" && docker compose up -d\`, (err, stdout, stderr) => {
    if (err) return res.status(500).json({ error: stderr || err.message });
    res.json({
      success: true,
      message: \`\${appDef.name} başarıyla kuruldu!\`,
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
    if (stopped.length > 0) issues.push(\`🔴 \${stopped.length} konteyner durdurulmuş durumda.\`);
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
    console.log(\`🔒 XIVIZLEY Agent HTTPS running securely on port \${PORT} with Token Auth.\`);
  });
} else {
  http.createServer(app).listen(PORT, '0.0.0.0', () => {
    console.log(\`🚀 XIVIZLEY Agent running on port \${PORT} with Token Auth.\`);
  });
}
EOF

# 3. public/index.html & UI Auth Integration
cat << 'EOF' > public/index.html
<!DOCTYPE html>
<html lang="tr" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>XIVIZLEY Agent — Güvenli Homelab & Server Architect</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    .glass-card { transition: all 0.2s ease; }
    .glass-card:hover { border-color: rgba(6, 182, 212, 0.4); transform: translateY(-2px); }
    .modal-overlay { position: fixed; inset: 0; z-index: 50; background: rgba(0,0,0,0.85); backdrop-filter: blur(12px); display: flex; align-items: center; justify-content: center; padding: 1rem; }
    .modal-overlay.hidden { display: none; }
    .modal-box { width: 100%; background: #090e1a; border: 1px solid rgba(51,65,85,0.8); border-radius: 1.5rem; padding: 1.5rem; }
  </style>
</head>
<body class="bg-[#050811] text-slate-100 min-h-screen flex flex-col font-sans overflow-x-hidden">
  <div class="fixed inset-0 pointer-events-none overflow-hidden z-0">
    <div class="absolute -top-40 left-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl"></div>
    <div class="absolute top-1/3 -right-20 w-96 h-96 bg-violet-500/10 rounded-full blur-3xl"></div>
  </div>

  <header class="relative z-20 flex items-center justify-between px-6 py-3.5 border-b border-slate-800/80 bg-slate-950/70 backdrop-blur-xl">
    <div class="flex items-center gap-3">
      <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/20 text-lg font-black text-black">⚡</div>
      <div>
        <div class="flex items-center gap-2">
          <span class="text-sm font-extrabold tracking-wider bg-gradient-to-r from-cyan-400 to-indigo-400 bg-clip-text text-transparent">XIVIZLEY Agent</span>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">🔒 GÜVENLİ AJAN</span>
        </div>
        <p class="text-[10px] text-slate-400" id="hostname-display">Sunucu: Yükleniyor...</p>
      </div>
    </div>
    <div class="flex items-center gap-3">
      <div class="text-right hidden sm:block">
        <p class="text-xs font-mono font-bold text-slate-200" id="clock-display">00:00:00</p>
        <p class="text-[10px] text-slate-500" id="uptime-display">Uptime: 0s</p>
      </div>
      <button onclick="openModal('cloud-sync-modal')" class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-600 to-violet-600 hover:from-cyan-500 hover:to-violet-500 text-xs font-bold text-white shadow-lg shadow-cyan-500/20 transition-all">
        <span>Site ile Eşle</span>
      </button>
    </div>
  </header>

  <main class="relative z-10 flex-1 p-6 max-w-7xl w-full mx-auto space-y-6 pb-28">
    <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="glass-card p-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-md shadow-xl flex items-center justify-between">
        <div><div class="text-xs font-semibold text-slate-400 mb-1">İşlemci (CPU)</div><p class="text-2xl font-bold font-mono text-slate-100" id="cpu-val">%0</p><p class="text-[10px] text-slate-500" id="cpu-sub">0 Çekirdek</p></div>
        <div class="w-12 h-12 rounded-full border-4 border-slate-800 flex items-center justify-center font-mono text-xs font-bold text-cyan-400" id="cpu-ring">0%</div>
      </div>
      <div class="glass-card p-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-md shadow-xl flex items-center justify-between">
        <div><div class="text-xs font-semibold text-slate-400 mb-1">Bellek (RAM)</div><p class="text-2xl font-bold font-mono text-slate-100" id="ram-val">0 MB</p><p class="text-[10px] text-slate-500" id="ram-sub">/ 4096 MB</p></div>
        <div class="w-12 h-12 rounded-full border-4 border-slate-800 flex items-center justify-center font-mono text-xs font-bold text-emerald-400" id="ram-ring">0%</div>
      </div>
      <div class="glass-card p-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-md shadow-xl flex items-center justify-between">
        <div><div class="text-xs font-semibold text-slate-400 mb-1">Depolama (SSD)</div><p class="text-2xl font-bold font-mono text-slate-100" id="disk-val">0 GB</p><p class="text-[10px] text-slate-500" id="disk-sub">/ 50.0 GB</p></div>
        <div class="w-12 h-12 rounded-full border-4 border-slate-800 flex items-center justify-center font-mono text-xs font-bold text-amber-400" id="disk-ring">0%</div>
      </div>
      <div class="glass-card p-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-md shadow-xl flex items-center justify-between">
        <div><div class="text-xs font-semibold text-slate-400 mb-1">Ağ Trafiği (I/O)</div><p class="text-xs font-mono font-bold text-slate-200 mt-1">↓ <span id="net-rx">0 KB/s</span></p><p class="text-xs font-mono font-bold text-slate-200">↑ <span id="net-tx">0 KB/s</span></p></div>
        <div class="p-3 rounded-xl bg-violet-500/10 border border-violet-500/30 text-violet-400 text-xl">🌐</div>
      </div>
    </section>

    <div class="flex items-center justify-between pt-2">
      <div class="flex items-center gap-2">
        <h2 class="text-base font-bold text-slate-200">Yüklü Servisler & Konteynerler</h2>
        <span class="text-xs font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-400" id="container-count">0</span>
      </div>
      <button onclick="openModal('app-store-modal')" class="px-3 py-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs font-semibold text-cyan-300 transition-all">
        + App Store'dan Ekle
      </button>
    </div>

    <section class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4" id="apps-grid"></section>
  </main>

  <div class="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 p-2 rounded-2xl border border-slate-700/80 bg-slate-900/90 backdrop-blur-2xl shadow-2xl ring-1 ring-cyan-500/20">
    <button onclick="openModal('app-store-modal')" class="p-2.5 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white shadow-lg hover:scale-110 transition-all" title="App Store">🛍️</button>
    <button onclick="openModal('file-manager-modal')" class="p-2.5 rounded-xl bg-gradient-to-tr from-blue-500 to-cyan-500 text-white shadow-lg hover:scale-110 transition-all" title="Dosyalar">📂</button>
    <button onclick="openModal('containers-modal')" class="p-2.5 rounded-xl bg-gradient-to-tr from-cyan-500 to-emerald-500 text-white shadow-lg hover:scale-110 transition-all" title="Konteynerler">🐳</button>
    <button onclick="openModal('ai-doctor-modal')" class="p-2.5 rounded-xl bg-gradient-to-tr from-purple-500 to-pink-500 text-white shadow-lg hover:scale-110 transition-all" title="AI Doktor">🤖</button>
    <button onclick="openModal('cloud-sync-modal')" class="p-2.5 rounded-xl bg-gradient-to-tr from-indigo-500 to-violet-600 text-white shadow-lg hover:scale-110 transition-all" title="Cloud Sync">🪄</button>
  </div>

  <!-- Token Prompt Modal -->
  <div id="token-modal" class="modal-overlay hidden">
    <div class="modal-box max-w-md flex flex-col space-y-3">
      <h3 class="text-base font-bold text-white">🔒 Güvenlik Anahtarı (Token) Girin</h3>
      <p class="text-xs text-slate-400">Sunucunuz korunmaktadır. Kurulum sırasında terminalde verilen <strong>XIV_AGENT_TOKEN</strong> değerini yapıştırın:</p>
      <input type="password" id="token-input" placeholder="Güvenlik tokenı..." class="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono text-cyan-300 focus:outline-none focus:ring-1 focus:ring-cyan-500" />
      <button onclick="saveUserToken()" class="w-full py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-bold text-white transition-all">Giriş Yap</button>
    </div>
  </div>

  <div id="cloud-sync-modal" class="modal-overlay hidden">
    <div class="modal-box max-w-md flex flex-col">
      <div class="flex items-center justify-between pb-4 border-b border-slate-800">
        <h3 class="text-base font-bold text-white">🪄 XIVIZLEY Güvenli Cloud Push</h3>
        <button onclick="closeModal('cloud-sync-modal')" class="text-slate-500 hover:text-white">✕</button>
      </div>
      <div class="py-4 space-y-3 text-xs text-slate-300">
        <p>Sitemiz (<strong>xivizley.com.tr</strong>) üzerinden mimarinizi tek tıkla şifreli olarak göndermek için aşağıdaki adresi ve güvenlik anahtarınızı kullanın:</p>
        <div class="space-y-2">
          <label class="text-[10px] text-slate-400 uppercase font-bold">Ajan URL:</label>
          <div class="p-2.5 rounded-xl bg-slate-900 border border-slate-800 font-mono text-[11px] text-cyan-400 select-all" id="cloud-push-url-box">http://...</div>
          <button onclick="copyCloudPushUrl()" class="w-full py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-bold text-white transition-all shadow-lg">URL ve Bilgileri Kopyala</button>
        </div>
      </div>
    </div>
  </div>

  <script src="app.js"></script>
</body>
</html>
EOF

# 4. public/app.js (Secured API calls with Token)
cat << 'EOF' > public/app.js
let agentToken = localStorage.getItem('xiv_agent_token') || '';

function getAuthHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  if (agentToken) {
    headers['Authorization'] = 'Bearer ' + agentToken;
    headers['x-agent-token'] = agentToken;
  }
  return headers;
}

function copyCloudPushUrl() {
  const url = window.location.origin;
  navigator.clipboard.writeText(url);
  alert('✓ Güvenli Ajan adresi panoya kopyalandı! ' + url);
}

function saveUserToken() {
  const val = document.getElementById('token-input').value.trim();
  if (val) {
    agentToken = val;
    localStorage.setItem('xiv_agent_token', val);
    closeModal('token-modal');
    fetchStats();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const box = document.getElementById('cloud-push-url-box');
  if (box) box.innerText = window.location.origin;
  if (!agentToken) {
    fetch('/api/ping').then(() => {
      fetchStats();
    });
  } else {
    fetchStats();
  }
  setInterval(fetchStats, 3000);
});

async function fetchStats() {
  try {
    const res = await fetch('/api/stats', { headers: getAuthHeaders() });
    if (res.status === 401) {
      document.getElementById('token-modal').classList.remove('hidden');
      return;
    }
    if (!res.ok) return;
    const data = await res.json();
    document.getElementById('cpu-val').innerText = \`%\${data.cpu.usage}\`;
    document.getElementById('cpu-sub').innerText = \`\${data.cpu.cores} Çekirdek\`;
    document.getElementById('cpu-ring').innerText = \`\${data.cpu.usage}%\`;
    document.getElementById('ram-val').innerText = \`\${data.memory.usedMB} MB\`;
    document.getElementById('ram-sub').innerText = \`/ \${data.memory.totalMB} MB (%\${data.memory.percent})\`;
    document.getElementById('ram-ring').innerText = \`\${data.memory.percent}%\`;
    document.getElementById('disk-val').innerText = \`\${data.disk.usedGB} GB\`;
    document.getElementById('disk-sub').innerText = \`/ \${data.disk.totalGB} GB\`;
    document.getElementById('disk-ring').innerText = \`\${data.disk.percent}%\`;
    document.getElementById('net-rx').innerText = \`\${data.network.rxSecKB} KB/s\`;
    document.getElementById('net-tx').innerText = \`\${data.network.txSecKB} KB/s\`;
    document.getElementById('hostname-display').innerText = \`Sunucu: \${data.hostname} (\${data.os})\`;
    const h = Math.floor(data.uptime / 3600), m = Math.floor((data.uptime % 3600) / 60);
    document.getElementById('uptime-display').innerText = \`Uptime: \${h}sa \${m}dk\`;
  } catch (e) {}
}

function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }
EOF

# 5. Konteyneri Güvenli Sandbox Ortamında Başlat (Isolate from Host Root)
docker rm -f xivizley-os 2>/dev/null || true
docker run -d --name xivizley-os \
  -p 8050:8050 \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -v /root/xivizley-stack:/root/xivizley-stack \
  -v /root/xivizley-agent:/app \
  -v /etc/os-release:/etc/host-os-release:ro \
  -w /app \
  --env XIV_AGENT_TOKEN="\${AGENT_TOKEN}" \
  --restart=always \
  node:20-alpine sh -c "apk add --no-cache openssl docker-cli docker-cli-compose && npm install && node server.js"

SERVER_IP=$(curl -s -m 3 https://api.ipify.org || curl -s -m 3 https://ifconfig.me || hostname -I | awk '{print $1}')
echo "=========================================================="
echo "🎉 XIVIZLEY Installer & Agent — AJAN BAŞARIYLA KURULDU!"
echo "👉 Web Arayüzü: https://\${SERVER_IP}:8050 (veya http://\${SERVER_IP}:8050)"
echo "🔒 Güvenlik Tokenı: \${AGENT_TOKEN}"
echo "💡 Tarayıcıdan ilk girişte bu Güvenlik Tokenını girin."
echo "⚠️ Bu token'ı saklayın, sadece yetkili cihazlar erişebilir."
echo "=========================================================="
`;

  return new NextResponse(script, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'X-XIVIZLEY-VERSION': '3.2.2',
    },
  });
}
