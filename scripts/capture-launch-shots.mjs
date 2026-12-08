// ============================================================
// XIVIZLEY — Reproducible Launch Screenshot Pipeline with Preflight Asserts
// scripts/capture-launch-shots.mjs
// ============================================================

import pkg from '/Users/alperencelal/.gemini/antigravity/scratch/xivizley-suite/node_modules/.pnpm/@playwright+test@1.63.0/node_modules/@playwright/test/index.js';
const { chromium } = pkg;
import path from 'path';
import fs from 'fs';
import os from 'os';

const outDir = path.join(os.homedir(), 'Desktop/XIVIZLEY-Reddit-Launch');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

const baseUrl = 'http://localhost:3100';

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ PREFLIGHT ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`  ✓ [ASSERT OK] ${message}`);
}

async function main() {
  console.log('🚀 Starting XIVIZLEY Launch Screenshot Pipeline...');
  console.log(`   Target Server: ${baseUrl}`);
  console.log(`   Output Directory: ${outDir}\n`);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2, // 2880x1800 Retina
  });

  const page = await context.newPage();

  // Set localStorage: dismiss tour and set English locale for Reddit
  await page.addInitScript(() => {
    window.localStorage.setItem('xivizley_tour_done', '1');
    window.localStorage.setItem('xivizley_tour_seen', 'true');
    window.localStorage.setItem('xivizley-lang', JSON.stringify({ state: { lang: 'en' }, version: 0 }));
  });

  // Inject CSS to ensure Turnstile widget or tour overlays never obstruct hero shots
  await page.addStyleTag({
    content: `
      .cf-turnstile, #cf-turnstile, [data-turnstile],
      iframe[src*="cloudflare"], iframe[src*="challenges.cloudflare.com"],
      iframe[title*="Cloudflare" i] {
        display: none !important;
        visibility: hidden !important;
      }
    `
  });

  // ── Step 1: Open Templates & Load Reference Stack ──
  console.log('--- Step 1: Loading Reference Stack from Templates ---');
  await page.goto(`${baseUrl}/templates`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // Search for Ollama or Local AI template
  const searchInput = page.locator('input[type="text"]').first();
  if (await searchInput.count() > 0) {
    await searchInput.fill('Ollama');
    await page.waitForTimeout(500);
  }

  const openBtn = page.locator('button:has-text("Open in Canvas"), button:has-text("Tuvalde Aç")').first();
  if (await openBtn.count() > 0) {
    await openBtn.click();
    console.log('   Clicked Open in Canvas on Ollama template.');
  } else {
    console.log('   Fallback to /architect...');
    await page.goto(`${baseUrl}/architect`, { waitUntil: 'networkidle' });
  }

  await page.waitForURL('**/architect**', { timeout: 10000 });
  await page.waitForTimeout(2000);

  // Dismiss any remaining tour popups if present
  try {
    const skipBtn = page.locator('button:has-text("Skip"), button:has-text("Atla")');
    if (await skipBtn.count() > 0 && await skipBtn.isVisible()) {
      await skipBtn.click();
      await page.waitForTimeout(500);
    }
  } catch (e) {}

  // Deterministic panel framing: bring the generated YAML into view so the hero
  // shot does not depend on whether the lazily-loaded email card has mounted.
  try {
    const scrolled = await page.evaluate(() => {
      const pre = Array.from(document.querySelectorAll('pre')).find((p) => p.textContent?.includes('services:'));
      if (!pre) return false;
      let el = pre.parentElement;
      while (el && el !== document.body) {
        const style = getComputedStyle(el);
        if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
          const delta = pre.getBoundingClientRect().top - el.getBoundingClientRect().top - 12;
          el.scrollTop = el.scrollTop + delta;
          return true;
        }
        el = el.parentElement;
      }
      return false;
    });
    if (scrolled) await page.waitForTimeout(400);
  } catch (e) {}

  // The hero shot must not show the "Email My Architecture" lead card: it
  // renders a Cloudflare Turnstile box ("Verify you are human") which reads as
  // a warning banner in a launch screenshot. The panel cannot scroll far enough
  // (only ~110px of room), so hide the card node itself for the capture only.
  try {
    await page.evaluate(() => {
      const input = document.querySelector('input[placeholder="you@domain.com"]');
      const card = input?.closest('form')?.parentElement;
      if (card) card.style.display = 'none';
    });
    await page.waitForTimeout(400);
  } catch (e) {}

  const leadCardVisible = await page.evaluate(() => {
    const input = document.querySelector('input[placeholder="you@domain.com"]');
    if (!input) return false;
    const r = input.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  assert(leadCardVisible === false, 'Lead-magnet card is hidden in the hero shot');

  // Assert no Turnstile blocking overlay
  const turnstileVisible = await page.locator('.cf-turnstile:visible, iframe[src*="cloudflare"]:visible').count();
  assert(turnstileVisible === 0, 'No visible Cloudflare Turnstile blocking the view');

  // Shot 1: Visual Canvas Nodes & Obsidian Violet Architecture
  console.log('\n--- Step 2: Capturing Shot 1 (Visual Canvas Nodes) ---');
  const shot1Path = path.join(outDir, '1_Visual_Canvas_Nodes.png');
  await page.screenshot({ path: shot1Path });
  console.log(`   Saved: ${shot1Path}`);

  // ── Shot 4: DIN EN 61082-1 Blueprint Modal ──
  console.log('\n--- Step 3: Inspecting & Capturing Shot 4 (DIN EN 61082-1 Blueprint) ---');
  const blueprintBtn = page.locator('button:has-text("BLUEPRINT"), button:has-text("DIN")').first();
  assert(await blueprintBtn.count() > 0, 'Blueprint trigger button exists in toolbar');
  await blueprintBtn.click();
  await page.waitForTimeout(1200);

  const blueprintContent = await page.content();
  assert(blueprintContent.includes('DIN EN 61082-1'), 'Blueprint modal header references DIN EN 61082-1');
  assert(blueprintContent.includes('None (Host Runtime)'), 'Docker Engine is rendered as None (Host Runtime)');
  assert(!blueprintContent.includes('image: :'), 'No empty image references exist in Blueprint modal');
  assert(blueprintContent.includes('3.8 GB') || blueprintContent.includes('~3.8 GB'), 'Blueprint modal allocates ~3.8 GB RAM');
  assert(blueprintContent.includes('5 vCPU'), 'Blueprint modal allocates 5 vCPU');

  const shot4Path = path.join(outDir, '4_DIN_EN_61082-1_Blueprint.png');
  await page.screenshot({ path: shot4Path });
  console.log(`   Saved: ${shot4Path}`);

  // Close blueprint modal.
  // NOT `button:has-text("Close")` alone: the output panel has a "Collapse
  // output panel" button behind the overlay, Playwright matched it first and
  // the click was intercepted by the modal for 30s. Escape first, then only
  // buttons INSIDE the dialog.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  const blueprintDialog = page.locator('[role="dialog"]').first();
  if (await blueprintDialog.count() > 0 && await blueprintDialog.isVisible()) {
    const innerClose = blueprintDialog
      .locator('button[aria-label*="close" i], button[aria-label*="kapat" i]')
      .first();
    if (await innerClose.count() > 0) {
      await innerClose.click({ force: true });
    }
  }
  await page.waitForTimeout(800);

  // ── Shot 3: Backup & Disaster Recovery Studio ──
  console.log('\n--- Step 4: Inspecting & Capturing Shot 3 (Backup & DR Studio) ---');
  const backupTab = page.locator('button:has-text("Backup & DR"), button:has-text("Yedek")').first();
  assert(await backupTab.count() > 0, 'Backup & DR tab exists in OutputPanel');
  await backupTab.click({ force: true });
  await page.waitForTimeout(1000);

  // Toggle encryption to ensure passphrase field is active
  const encSwitch = page.locator('button[role="switch"], input[type="checkbox"]').first();
  if (await encSwitch.count() > 0) {
    const isChecked = await encSwitch.getAttribute('aria-checked');
    if (isChecked !== 'true') {
      await encSwitch.click({ force: true });
      await page.waitForTimeout(600);
    }
  }

  // Preflight check: Passphrase input MUST be type="password" (masked)
  const passwordInput = page.locator('input[type="password"]');
  assert(await passwordInput.count() > 0, 'Passphrase input is properly masked with type="password"');
  
  // Verify no plaintext passphrase string is leaked in the visible DOM
  const rawDom = await page.content();
  assert(!rawDom.includes('xiv-108d13b7c9c5c7b095e8412f'), 'Burnt plaintext passphrase is not present');

  const shot3Path = path.join(outDir, '3_Backup_Disaster_Recovery.png');
  await page.screenshot({ path: shot3Path });
  console.log(`   Saved: ${shot3Path}`);

  // ── Shot 2: Deploy Modal / VDS Hardware Radar ──
  console.log('\n--- Step 5: Inspecting & Capturing Shot 2 (Deploy Modal & Hardware Radar) ---');
  const deployBtn = page.locator('button:has-text("Ready to Deploy"), button:has-text("Deploy"), button:has-text("Dağıtıma Hazırla")').first();
  assert(await deployBtn.count() > 0, 'Deploy modal trigger button exists');
  await deployBtn.click({ force: true });
  await page.waitForTimeout(1500);

  // Click on "Hardware & VDS Radar" tab inside modal if needed
  const radarTab = page.locator('button:has-text("Hardware & VDS Radar"), button:has-text("Donanım & VDS Radarı")').first();
  if (await radarTab.count() > 0 && await radarTab.isVisible()) {
    await radarTab.click();
    await page.waitForTimeout(600);
  }

  const deployContent = await page.content();
  assert(deployContent.includes('3.8') || deployContent.includes('~3.8'), 'DeployModal sizing analysis reports ~3.8 GB RAM');
  assert(deployContent.includes('5 Core') || deployContent.includes('5 vCPU') || deployContent.includes('5 Çekirdek'), 'DeployModal sizing analysis reports 5 vCPU / Core');
  assert(deployContent.includes('DIN EN 61082-1'), 'DeployModal references DIN EN 61082-1');
  assert(!deployContent.includes('DIN 40719'), 'DeployModal no longer references the withdrawn DIN 40719 standard');

  const shot2Path = path.join(outDir, '2_Deploy_Port_Radar.png');
  await page.screenshot({ path: shot2Path });
  console.log(`   Saved: ${shot2Path}`);

  await browser.close();
  console.log('\n======================================================');
  console.log('🎉 SUCCESS: All 4 launch screenshots verified & captured!');
  console.log('======================================================\n');
}

main().catch((err) => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
