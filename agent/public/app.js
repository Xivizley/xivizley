// ============================================================
// XIVIZLEY Agent — Web Desktop & Docker Controller Logic
// agent/public/app.js
// ============================================================

let appsCatalog = [];
let activeAppCategory = 'Tümü';
let currentDirectory = '';
let currentEditingFile = null;

// App Icon Map
const APP_ICONS = {
  plex: { icon: '🎬', color: '#E5A00D' },
  jellyfin: { icon: '🍿', color: '#00A4DC' },
  nextcloud: { icon: '☁️', color: '#0082C9' },
  vaultwarden: { icon: '🔐', color: '#175DDC' },
  'adguard-home': { icon: '🛡️', color: '#67B346' },
  'nginx-proxy-manager': { icon: '🔀', color: '#F59E0B' },
  'uptime-kuma': { icon: '📊', color: '#5CDD8B' },
  n8n: { icon: '🤖', color: '#EF4444' },
  wireguard: { icon: '🛡️', color: '#88171A' },
  qbittorrent: { icon: '📥', color: '#4285F4' },
  minecraft: { icon: '⛏️', color: '#4CAF50' },
  filebrowser: { icon: '📂', color: '#2196F3' },
  portainer: { icon: '🐳', color: '#13BEF9' },
};

// ─── 1. Initialize ───
document.addEventListener('DOMContentLoaded', () => {
  if (window.lucide) lucide.createIcons();
  fetchStats();
  fetchContainers();
  fetchAppStore();
  setInterval(fetchStats, 2500);
  setInterval(fetchContainers, 4000);
  setInterval(updateClock, 1000);
});

function updateClock() {
  const now = new Date();
  document.getElementById('clock-display').innerText = now.toLocaleTimeString('tr-TR');
}

// ─── 2. Fetch System Stats ───
async function fetchStats() {
  try {
    const res = await fetch('/api/stats');
    if (!res.ok) return;
    const data = await res.json();

    // CPU
    document.getElementById('cpu-val').innerText = `%${data.cpu.usage}`;
    document.getElementById('cpu-sub').innerText = `${data.cpu.cores} Çekirdek`;
    document.getElementById('cpu-ring').innerText = `${data.cpu.usage}%`;

    // RAM
    document.getElementById('ram-val').innerText = `${data.memory.usedMB} MB`;
    document.getElementById('ram-sub').innerText = `/ ${data.memory.totalMB} MB (%${data.memory.percent})`;
    document.getElementById('ram-ring').innerText = `${data.memory.percent}%`;

    // Disk
    document.getElementById('disk-val').innerText = `${data.disk.usedGB} GB`;
    document.getElementById('disk-sub').innerText = `/ ${data.disk.totalGB} GB (%${data.disk.percent})`;
    document.getElementById('disk-ring').innerText = `${data.disk.percent}%`;

    // Network
    document.getElementById('net-rx').innerText = `${data.network.rxSecKB} KB/s`;
    document.getElementById('net-tx').innerText = `${data.network.txSecKB} KB/s`;

    // Uptime & Hostname
    document.getElementById('hostname-display').innerText = `Sunucu: ${data.hostname} (${data.os})`;
    const hours = Math.floor(data.uptime / 3600);
    const mins = Math.floor((data.uptime % 3600) / 60);
    document.getElementById('uptime-display').innerText = `Uptime: ${hours}sa ${mins}dk`;

    // Sponsor
    document.getElementById('sponsor-badge').innerText = data.sponsor;
  } catch (e) {
    console.error('Stats error:', e);
  }
}

// ─── 3. Fetch & Render Containers (Desktop Grid) ───
async function fetchContainers() {
  try {
    const res = await fetch('/api/containers');
    if (!res.ok) return;
    const { containers } = await res.json();

    document.getElementById('container-count').innerText = containers.length;
    renderDesktopApps(containers);
    renderContainersTable(containers);
  } catch (e) {
    console.error('Containers error:', e);
  }
}

function renderDesktopApps(containers) {
  const grid = document.getElementById('apps-grid');
  if (!grid) return;

  if (containers.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full py-12 text-center text-slate-500 glass-card rounded-2xl border border-slate-800 p-8">
        <p class="text-3xl mb-2">🐳</p>
        <p class="text-sm font-semibold text-slate-300">Henüz çalışan bir uygulama yok</p>
        <p class="text-xs text-slate-500 mt-1">Aşağıdaki dock'tan <strong>App Store</strong>'u açarak tek tıkla servis kurabilirsiniz.</p>
        <button onclick="openModal('app-store-modal')" class="mt-4 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-bold text-white transition-all shadow-lg shadow-cyan-500/20">
          App Store'u Aç
        </button>
      </div>
    `;
    return;
  }

  grid.innerHTML = containers
    .map((c) => {
      const isRunning = c.isRunning;
      const webPort = c.ports[0]?.public;
      const matchedApp = Object.keys(APP_ICONS).find((k) => c.name.toLowerCase().includes(k) || c.image.toLowerCase().includes(k));
      const iconData = matchedApp ? APP_ICONS[matchedApp] : { icon: '📦', color: '#06B6D4' };
      const hostIp = window.location.hostname;
      const launchUrl = webPort ? `http://${hostIp}:${webPort}` : null;

      return `
        <div class="glass-card group relative p-4 rounded-2xl border border-slate-800/80 bg-slate-900/70 backdrop-blur-md shadow-xl flex flex-col items-center text-center transition-all hover:-translate-y-1">
          <!-- Status Indicator -->
          <div class="absolute top-3 right-3 flex h-2.5 w-2.5">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full ${isRunning ? 'bg-emerald-400' : 'bg-red-400'} opacity-75"></span>
            <span class="relative inline-flex rounded-full h-2.5 w-2.5 ${isRunning ? 'bg-emerald-500' : 'bg-red-500'}"></span>
          </div>

          <!-- App Icon -->
          <div class="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl shadow-lg mb-3" style="background: ${iconData.color}22; border: 1px solid ${iconData.color}55;">
            ${iconData.icon}
          </div>

          <!-- App Name -->
          <h3 class="text-xs font-bold text-slate-100 truncate w-full mb-0.5" title="${c.name}">
            ${c.name}
          </h3>

          <p class="text-[10px] font-mono text-slate-500 truncate w-full mb-3">
            ${webPort ? `Port: ${webPort}` : c.status}
          </p>

          <!-- Actions -->
          <div class="w-full flex items-center gap-1.5 mt-auto">
            ${
              launchUrl && isRunning
                ? `<a href="${launchUrl}" target="_blank" class="flex-1 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500 text-cyan-300 hover:text-black text-[10px] font-bold transition-all">Aç ↗</a>`
                : `<button disabled class="flex-1 py-1.5 rounded-lg bg-slate-800 text-slate-600 text-[10px] font-medium">Açık Değil</button>`
            }
            <button onclick="containerAction('${c.id}', '${isRunning ? 'stop' : 'start'}')" class="p-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:text-white" title="${isRunning ? 'Durdur' : 'Başlat'}">
              ${isRunning ? '⏸' : '▶'}
            </button>
            <button onclick="viewContainerLogs('${c.id}', '${c.name}')" class="p-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:text-white" title="Logları Gör">
              📋
            </button>
          </div>
        </div>
      `;
    })
    .join('');
}

// ─── 4. Containers Table (Modal) ───
function renderContainersTable(containers) {
  const containerTable = document.getElementById('containers-table');
  if (!containerTable) return;

  containerTable.innerHTML = containers
    .map((c) => {
      const isRunning = c.isRunning;
      return `
      <div class="flex items-center justify-between p-3.5 rounded-xl border border-slate-800 bg-slate-900/60 hover:border-slate-700 transition-all">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-3 h-3 rounded-full ${isRunning ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]' : 'bg-red-400'}"></div>
          <div class="min-w-0">
            <p class="text-xs font-bold text-white truncate">${c.name}</p>
            <p class="text-[10px] font-mono text-slate-500 truncate">${c.image} • ${c.status}</p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button onclick="containerAction('${c.id}', 'restart')" class="px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-800 text-[11px] font-semibold text-slate-300 hover:text-white">Yeniden Başlat</button>
          <button onclick="containerAction('${c.id}', '${isRunning ? 'stop' : 'start'}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold ${isRunning ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'}">${isRunning ? 'Durdur' : 'Başlat'}</button>
          <button onclick="viewContainerLogs('${c.id}', '${c.name}')" class="px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-800 text-[11px] font-semibold text-cyan-400">Log</button>
          <button onclick="containerAction('${c.id}', 'remove')" class="px-2 py-1 rounded-lg bg-red-950/40 border border-red-500/30 text-red-400 hover:bg-red-900/60 text-[11px]">Sil</button>
        </div>
      </div>
    `;
    })
    .join('');
}

async function containerAction(id, action) {
  try {
    const res = await fetch(`/api/containers/${id}/${action}`, { method: 'POST' });
    if (res.ok) {
      fetchContainers();
    } else {
      const err = await res.json();
      alert('İşlem hatası: ' + (err.error || 'Bilinmeyen hata'));
    }
  } catch (e) {
    alert('Hata: ' + e.message);
  }
}

async function viewContainerLogs(id, name) {
  document.getElementById('logs-title').innerText = `📋 ${name} — Konteyner Canlı Logları`;
  document.getElementById('logs-content').innerText = 'Loglar yükleniyor...';
  openModal('logs-modal');

  try {
    const res = await fetch(`/api/containers/${id}/logs?tail=150`);
    const data = await res.json();
    document.getElementById('logs-content').innerText = data.logs || 'Henüz log kaydı yok.';
  } catch (e) {
    document.getElementById('logs-content').innerText = 'Log okuma hatası: ' + e.message;
  }
}

// ─── 5. App Store ───
async function fetchAppStore() {
  try {
    const res = await fetch('/api/apps');
    const data = await res.json();
    appsCatalog = data.apps || [];
    renderAppCategories();
    renderAppStoreGrid();
  } catch (e) {
    console.error('App store fetch error:', e);
  }
}

function renderAppCategories() {
  const cats = ['Tümü', ...new Set(appsCatalog.map((a) => a.category))];
  const container = document.getElementById('app-categories');
  if (!container) return;

  container.innerHTML = cats
    .map(
      (cat) => `
    <button onclick="selectCategory('${cat}')" class="px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
        activeAppCategory === cat ? 'bg-cyan-500 text-black shadow-sm' : 'bg-slate-800/80 text-slate-400 hover:text-white'
      }">
      ${cat}
    </button>
  `
    )
    .join('');
}

function selectCategory(cat) {
  activeAppCategory = cat;
  renderAppCategories();
  renderAppStoreGrid();
}

function filterApps() {
  renderAppStoreGrid();
}

function renderAppStoreGrid() {
  const grid = document.getElementById('store-grid');
  const search = (document.getElementById('app-search')?.value || '').toLowerCase();
  if (!grid) return;

  const filtered = appsCatalog.filter((a) => {
    const matchCat = activeAppCategory === 'Tümü' || a.category === activeAppCategory;
    const matchSearch = a.name.toLowerCase().includes(search) || a.desc.toLowerCase().includes(search);
    return matchCat && matchSearch;
  });

  grid.innerHTML = filtered
    .map(
      (a) => `
    <div class="glass-card p-4 rounded-2xl border border-slate-800 bg-slate-900/60 flex flex-col justify-between">
      <div>
        <div class="flex items-center gap-3 mb-2.5">
          <div class="w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-md" style="background: ${a.color}22; border: 1px solid ${a.color}55;">
            ${a.icon}
          </div>
          <div>
            <h4 class="text-xs font-bold text-white">${a.name}</h4>
            <span class="text-[9px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">${a.category}</span>
          </div>
        </div>
        <p class="text-[11px] text-slate-400 leading-relaxed mb-3">${a.desc}</p>
      </div>

      <div class="pt-3 border-t border-slate-800/80 flex items-center justify-between">
        <span class="text-[10px] font-mono text-cyan-400">Port: ${a.webPort}</span>
        <button onclick="installApp('${a.id}')" id="install-btn-${a.id}" class="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-xs font-bold text-black shadow-md shadow-cyan-500/20 active:scale-95 transition-all">
          1-Tıkla Kur ⚡
        </button>
      </div>
    </div>
  `
    )
    .join('');
}

async function installApp(appId) {
  const btn = document.getElementById(`install-btn-${appId}`);
  if (btn) {
    btn.disabled = true;
    btn.innerText = 'Kuruluyor... ⏳';
  }

  try {
    const res = await fetch('/api/apps/install', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appId }),
    });

    const data = await res.json();
    if (res.ok) {
      alert(`🎉 ${data.message}`);
      closeModal('app-store-modal');
      fetchContainers();
    } else {
      alert(`Hata: ${data.error}`);
    }
  } catch (e) {
    alert('Kurulum hatası: ' + e.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerText = '1-Tıkla Kur ⚡';
    }
  }
}

// ─── 6. File Manager & Code Editor ───
async function loadFiles(relPath = '') {
  currentDirectory = relPath;
  document.getElementById('current-file-path').innerText = `/root/${relPath}`;
  const listEl = document.getElementById('file-list');
  listEl.innerHTML = '<p class="text-xs text-slate-500 p-2">Yükleniyor...</p>';

  try {
    const res = await fetch(`/api/files?path=${encodeURIComponent(relPath)}`);
    const data = await res.json();

    let html = '';
    if (relPath) {
      const parent = relPath.split('/').slice(0, -1).join('/');
      html += `
        <div onclick="loadFiles('${parent}')" class="flex items-center gap-2 p-2 rounded-lg hover:bg-slate-800 cursor-pointer text-xs text-cyan-400 font-semibold">
          <span>📁</span> <span>.. (Üst Klasör)</span>
        </div>
      `;
    }

    html += data.items
      .map((item) => {
        if (item.isDirectory) {
          return `
          <div onclick="loadFiles('${item.path}')" class="flex items-center gap-2 p-2 rounded-lg hover:bg-slate-800/80 cursor-pointer text-xs text-slate-200">
            <span>📁</span> <span class="truncate font-semibold">${item.name}</span>
          </div>
        `;
        } else {
          return `
          <div onclick="loadFileContent('${item.path}', '${item.name}')" class="flex items-center gap-2 p-2 rounded-lg hover:bg-slate-800 cursor-pointer text-xs text-slate-400 hover:text-white">
            <span>📄</span> <span class="truncate font-mono">${item.name}</span>
          </div>
        `;
        }
      })
      .join('');

    listEl.innerHTML = html || '<p class="text-xs text-slate-500 p-2">Klasör boş</p>';
  } catch (e) {
    listEl.innerHTML = `<p class="text-xs text-red-400 p-2">Hata: ${e.message}</p>`;
  }
}

async function loadFileContent(filePath, fileName) {
  currentEditingFile = filePath;
  document.getElementById('editing-filename').innerText = `Düzenleniyor: ${fileName}`;
  document.getElementById('save-file-btn').classList.remove('hidden');

  try {
    const res = await fetch(`/api/files/content?path=${encodeURIComponent(filePath)}`);
    const data = await res.json();
    document.getElementById('file-editor').value = data.content || '';
  } catch (e) {
    document.getElementById('file-editor').value = 'Dosya okunamadı: ' + e.message;
  }
}

async function saveFileContent() {
  if (!currentEditingFile) return;
  const content = document.getElementById('file-editor').value;

  try {
    const res = await fetch('/api/files/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: currentEditingFile, content }),
    });
    if (res.ok) {
      alert('✓ Dosya başarıyla kaydedildi!');
    } else {
      alert('Kayıt başarısız oldu.');
    }
  } catch (e) {
    alert('Hata: ' + e.message);
  }
}

// ─── 7. AI Diagnostic ───
async function runAIDiagnostic() {
  const container = document.getElementById('ai-doctor-content');
  container.innerHTML = '<p class="text-xs text-slate-400 py-4 text-center">AI sunucu ve konteynerleri denetliyor... 🔍</p>';

  try {
    const res = await fetch('/api/ai/diagnose', { method: 'POST' });
    const data = await res.json();

    container.innerHTML = `
      <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 text-center">
        <div class="inline-flex h-16 w-16 items-center justify-center rounded-2xl border ${
          data.score >= 80 ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400' : 'border-amber-500/40 bg-amber-500/10 text-amber-400'
        } text-2xl font-black mb-2">
          ${data.score}%
        </div>
        <h4 class="text-sm font-bold text-white">${data.summary}</h4>
        <p class="text-xs text-slate-400 mt-1">${data.runningCount} aktif, ${data.stoppedCount} durdurulmuş servis</p>
      </div>

      <div class="space-y-2 pt-2">
        ${
          data.issues.length === 0
            ? '<p class="text-xs text-emerald-400 font-semibold text-center">✓ Hiçbir kritik güvenlik veya performans riski bulunamadı.</p>'
            : data.issues.map((iss) => `<div class="p-3 rounded-xl border border-slate-800 bg-slate-900 text-xs text-slate-300 leading-relaxed">${iss}</div>`).join('')
        }
      </div>

      <button onclick="runAIDiagnostic()" class="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 mt-3 transition-all">
        Tekrar Tara
      </button>
    `;
  } catch (e) {
    container.innerHTML = `<p class="text-xs text-red-400">Hata: ${e.message}</p>`;
  }
}

// ─── Modal Helpers ───
function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.remove('hidden');
    if (id === 'file-manager-modal') loadFiles();
  }
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.add('hidden');
}
