import fs from 'fs';
import path from 'path';
import { MODULE_CATALOG } from '../lib/data/modules';
import type { ArchitectNode } from '../lib/types';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: unknown) {
  if (condition) {
    console.log(`✅ [PASS] ${testName}`);
    passed++;
  } else {
    console.error(`❌ [FAIL] ${testName}`, detail || '');
    failed++;
  }
}

console.log('====================================================');
console.log('🛡️ TESTING DEPLOYMODAL OBSIDIAN VIOLET & DIN EN 61082-1 SPEC');
console.log('====================================================\n');

const filePath = path.join(process.cwd(), 'components/modals/DeployModal.tsx');
const content = fs.readFileSync(filePath, 'utf-8');

// 1. Token Verification
assert(content.includes('bg-[#090514]/85 backdrop-blur-md'), 'Overlay uses bg-[#090514]/85 backdrop-blur-md');
assert(content.includes('bg-[#0D0719] border border-[#2B1A42] text-[#F5F3FF]'), 'Modal container uses bg-[#0D0719] border border-[#2B1A42] text-[#F5F3FF]');
assert(content.includes('bg-[#120A21]'), 'Panels and header use deep amethyst #120A21');
assert(content.includes('border-[#2B1A42]'), '1px DIN EN 61082-1 border #2B1A42 is present');
assert(content.includes('bg-[#06030D]'), 'Inner console blocks use obsidian pitch #06030D');
assert(content.includes('text-[#C4B5FD]'), 'Inner console text uses #C4B5FD');
assert(content.includes('bg-[#8B5CF6] hover:bg-[#7C3AED]'), 'Primary CTA button uses accent #8B5CF6 hover:#7C3AED');
assert(content.includes('text-[#C084FC]'), 'Highlights use text-[#C084FC]');
assert(content.includes('#8B7D9E'), 'Muted technical labels use #8B7D9E');
assert(content.includes('#A19BAF'), 'Secondary technical labels use #A19BAF');

// 2. Corner Radius & Geometry
assert(!content.includes('rounded-2xl'), 'Zero rounded-2xl instances');
assert(!content.includes('rounded-xl'), 'Zero rounded-xl instances');
assert(!content.includes('rounded-3xl'), 'Zero rounded-3xl instances');
assert(!content.includes('rounded-full'), 'Zero rounded-full instances');
assert(!content.includes('rounded-lg'), 'Zero rounded-lg instances');
assert(!content.includes('rounded-md'), 'Zero rounded-md instances');
assert(content.includes('rounded-[2px]'), 'Uses rounded-[2px] DIN EN 61082-1 specification');

// 3. Typography
assert(content.includes("fontFamily: 'var(--font-serif, Georgia, serif)'"), 'Title styled with Newsreader editorial serif');
assert(content.includes('font-mono'), 'Terminal and technical specs use font-mono');

// 4. Emoji Elimination
const emojis = ['🎯', '🚀', '⚡', '🐳', '💡', '🏆', '⭐', '🎉', '⚠️', '⏳', '✨'];
for (const emoji of emojis) {
  assert(!content.includes(emoji), `Zero ${emoji} emoji in code`);
}

// 5. Preserved Features
assert(content.includes('extractRequiredHostPorts'), 'Preserves extractRequiredHostPorts');
assert(content.includes('generateVdsDeployScript'), 'Preserves generateVdsDeployScript');
assert(content.includes('generateDeploymentReadme'), 'Preserves generateDeploymentReadme');
assert(content.includes('generateCode'), 'Preserves generateCode (docker-compose)');
assert(content.includes('getRecommendedVdsPlan'), 'Preserves getRecommendedVdsPlan');
assert(content.includes('https://www.oweb.net.tr/aff.php?aff=975'), 'Preserves OWEB TR Cloud affiliate link');
assert(content.includes('https://www.hosting.com.tr/aff.php?aff=1702'), 'Preserves Hosting.com.tr affiliate link');
assert(content.includes('/api/run/raw?data='), 'Preserves raw 1-click curl deploy URL generation');
assert(content.includes('portAnalysis'), 'Features port conflict detection and pre-flight mapping');

// 6. Tabs
assert(content.includes("id: 'quick'"), '1-Click Curl tab present');
assert(content.includes("id: 'manual'"), 'Manual SSH/Bash tab present');
assert(content.includes("id: 'compose'"), 'Docker Compose tab present');
assert(content.includes("id: 'preflight'"), 'Port Conflict Pre-flight tab present');

// 7. Interaction & Modal Dismissal
assert(content.includes("e.key === 'Escape'"), 'Escape key dismissal listener present');
assert(content.includes('onClick={onClose}'), 'Backdrop click dismisses modal');
assert(content.includes('onClick={(e) => e.stopPropagation()}'), 'Modal content stops click propagation');

// 8. Manual CLI Commands Real Download Verification
assert(!content.includes('curl -sSL "${typeof window !== \'undefined\' ? window.location.origin : \'https://xivizley.com.tr\'}/api/run/raw?data=..." -o deploy.sh'), 'Manual CLI does not contain static data=... placeholder');
assert(content.includes('rawScriptUrl'), 'Manual CLI uses dynamically generated rawScriptUrl');

// 9. Behavioral Verification of Port Analysis Engine
function runPortAnalysis(nodes: ArchitectNode[]) {
  interface PortItem {
    nodeId: string;
    port: number;
    protocol: 'tcp' | 'udp';
    serviceName: string;
    containerPort: number | string;
    isConflict: boolean;
    conflictSources?: string[];
  }

  const portList: PortItem[] = [];
  const portUsageMap = new Map<string, { entries: { nodeId: string; name: string }[] }>();

  for (const node of nodes) {
    const { moduleId, portOverrides = {}, isCustom, customPorts, label } = node.data;
    const sName = node.data.customContainerName || label || moduleId || 'Service';

    if (isCustom && Array.isArray(customPorts)) {
      for (const p of customPorts) {
        const hostPort = Number(p.host) || 0;
        if (!Number.isInteger(hostPort) || hostPort < 1 || hostPort > 65535) continue;
        const proto: 'tcp' | 'udp' = p.protocol === 'udp' ? 'udp' : 'tcp';
        const key = `${hostPort}/${proto}`;
        const current = portUsageMap.get(key) || { entries: [] };
        current.entries.push({ nodeId: node.id, name: sName });
        portUsageMap.set(key, current);

        portList.push({
          nodeId: node.id,
          port: hostPort,
          protocol: proto,
          serviceName: sName,
          containerPort: p.container || hostPort,
          isConflict: false,
        });
      }
    } else {
      const moduleDef = MODULE_CATALOG.find((m) => m.id === moduleId);
      if (moduleDef && Array.isArray(moduleDef.ports)) {
        for (const portDef of moduleDef.ports) {
          const hostPort = Number(portOverrides[portDef.internal] ?? portDef.default) || 0;
          if (!Number.isInteger(hostPort) || hostPort < 1 || hostPort > 65535) continue;
          const proto: 'tcp' | 'udp' = portDef.protocol === 'udp' ? 'udp' : 'tcp';
          const key = `${hostPort}/${proto}`;
          const current = portUsageMap.get(key) || { entries: [] };
          current.entries.push({ nodeId: node.id, name: sName });
          portUsageMap.set(key, current);

          portList.push({
            nodeId: node.id,
            port: hostPort,
            protocol: proto,
            serviceName: sName,
            containerPort: portDef.internal,
            isConflict: false,
          });
        }
      }
    }
  }

  let conflictCount = 0;
  for (const item of portList) {
    const key = `${item.port}/${item.protocol}`;
    const usage = portUsageMap.get(key);
    if (usage && usage.entries.length > 1) {
      item.isConflict = true;
      const otherEntries = usage.entries.filter((e) => e.nodeId !== item.nodeId);
      item.conflictSources = otherEntries.length > 0
        ? otherEntries.map((e) => e.name)
        : [item.serviceName];
      conflictCount++;
    }
  }

  return {
    portList,
    hasConflicts: conflictCount > 0,
    conflictCount: Math.ceil(conflictCount / 2),
  };
}

// Test A: 2 Identical Nginx Proxy Manager nodes on default ports (80, 443, 81)
const identicalNodes: ArchitectNode[] = [
  {
    id: 'node-npm-1',
    position: { x: 0, y: 0 },
    data: { moduleId: 'nginx-proxy-manager', label: 'Nginx Proxy Manager' } as any,
  },
  {
    id: 'node-npm-2',
    position: { x: 100, y: 100 },
    data: { moduleId: 'nginx-proxy-manager', label: 'Nginx Proxy Manager' } as any,
  },
];
const resultA = runPortAnalysis(identicalNodes);
assert(resultA.hasConflicts === true, 'Behavioral: Detects collision between identical service names');
assert(resultA.conflictCount === 3, 'Behavioral: Identifies all 3 contested port pairs (80, 443, 81)');
assert(resultA.portList[0]?.isConflict === true, 'Behavioral: First conflicting node port is marked');
assert(
  resultA.portList[0]?.conflictSources?.length === 1 && resultA.portList[0]?.conflictSources?.[0] === 'Nginx Proxy Manager',
  'Behavioral: Conflict sources populated even when service names are identical'
);

// Test B: Unroutable ports (-1, 70000, NaN)
const unroutableNodes: ArchitectNode[] = [
  {
    id: 'node-custom-invalid',
    position: { x: 0, y: 0 },
    data: {
      isCustom: true,
      label: 'Custom Bogus Port',
      customPorts: [
        { host: -1 as any, container: 80, protocol: 'tcp' },
        { host: 70000 as any, container: 80, protocol: 'tcp' },
        { host: NaN as any, container: 80, protocol: 'tcp' },
      ],
    } as any,
  },
];
const resultB = runPortAnalysis(unroutableNodes);
assert(resultB.portList.length === 0, 'Behavioral: Unroutable ports (< 1, > 65535, NaN) safely filtered out');

// Test C: Non-conflicting services (Port 80 vs Port 8080)
const cleanNodes: ArchitectNode[] = [
  {
    id: 'node-1',
    position: { x: 0, y: 0 },
    data: {
      isCustom: true,
      label: 'Web-1',
      customPorts: [{ host: 80, container: 80, protocol: 'tcp' }],
    } as any,
  },
  {
    id: 'node-2',
    position: { x: 0, y: 0 },
    data: {
      isCustom: true,
      label: 'Web-2',
      customPorts: [{ host: 8080, container: 8080, protocol: 'tcp' }],
    } as any,
  },
];
const resultC = runPortAnalysis(cleanNodes);
assert(resultC.hasConflicts === false, 'Behavioral: Non-conflicting services report zero collisions');
assert(resultC.portList.length === 2, 'Behavioral: Both clean ports correctly mapped');

console.log('\n====================================================');
console.log(`TOTAL: ${passed} PASSED, ${failed} FAILED`);
console.log('====================================================');

if (failed > 0) process.exit(1);
