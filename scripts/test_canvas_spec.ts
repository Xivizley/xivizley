// ============================================================
// XIVIZLEY — NodeCard & CyberEdge Obsidian Violet / DIN EN 61082-1 Spec Test
// scripts/test_canvas_spec.ts
// ============================================================

import fs from 'fs';
import path from 'path';

function runCanvasSpec() {
  console.log('====================================================');
  console.log('🎨 VERIFYING NODECARD & CYBEREDGE OBSIDIAN VIOLET SPEC');
  console.log('====================================================\n');

  let passed = 0;
  let total = 0;

  function assert(desc: string, condition: boolean, detail?: string) {
    total++;
    if (condition) {
      passed++;
      console.log(`✅ [PASS] ${desc}`);
    } else {
      console.error(`❌ [FAIL] ${desc} -> ${detail || 'Failed assertion'}`);
    }
  }

  const nodeCardPath = path.join(process.cwd(), 'components/canvas/NodeCard.tsx');
  const cyberEdgePath = path.join(process.cwd(), 'components/canvas/CyberEdge.tsx');
  const conflictBadgePath = path.join(process.cwd(), 'components/canvas/ConflictBadge.tsx');
  const storePath = path.join(process.cwd(), 'store/useArchitectStore.ts');
  const composeParserPath = path.join(process.cwd(), 'lib/utils/composeParser.ts');

  const nodeCardCode = fs.readFileSync(nodeCardPath, 'utf8');
  const cyberEdgeCode = fs.readFileSync(cyberEdgePath, 'utf8');
  const conflictBadgeCode = fs.readFileSync(conflictBadgePath, 'utf8');
  const storeCode = fs.readFileSync(storePath, 'utf8');
  const composeParserCode = fs.readFileSync(composeParserPath, 'utf8');

  // --- NodeCard Tests ---
  assert('NodeCard: base container uses bg-[#120A21]', nodeCardCode.includes('bg-[#120A21]'));
  assert('NodeCard: base container uses border border-[#2B1A42]', nodeCardCode.includes('border border-[#2B1A42]'));
  assert('NodeCard: base container uses text-[#F5F3FF]', nodeCardCode.includes('text-[#F5F3FF]'));
  assert('NodeCard: base container uses rounded-[2px]', nodeCardCode.includes('rounded-[2px]'));
  assert('NodeCard: zero rounded-2xl instances', !nodeCardCode.includes('rounded-2xl'));
  assert('NodeCard: zero rounded-xl instances', !nodeCardCode.includes('rounded-xl'));
  assert('NodeCard: zero rounded-lg instances', !nodeCardCode.includes('rounded-lg'));

  assert('NodeCard: selected state uses border-[#8B5CF6]', nodeCardCode.includes('border-[#8B5CF6]'));
  assert('NodeCard: selected state uses ring-1 ring-[#8B5CF6]/50', nodeCardCode.includes('ring-1 ring-[#8B5CF6]/50'));
  assert('NodeCard: selected state uses shadow-[0_0_15px_rgba(139,92,246,0.2)]', nodeCardCode.includes('shadow-[0_0_15px_rgba(139,92,246,0.2)]'));
  assert('NodeCard: zero cyan glow instances (shadow-[0_0_32px_rgba(6,182,212', !nodeCardCode.includes('shadow-[0_0_32px_rgba(6,182,212'));

  assert('NodeCard: handle Left has sleek Obsidian Violet classes', nodeCardCode.includes('!w-3 !h-3 !border !border-[#8B5CF6] !bg-[#0D0719] hover:!bg-[#8B5CF6] transition-colors rounded-[1px]'));
  assert('NodeCard: handle Right has sleek Obsidian Violet classes', nodeCardCode.split('!w-3 !h-3 !border !border-[#8B5CF6] !bg-[#0D0719] hover:!bg-[#8B5CF6] transition-colors rounded-[1px]').length >= 3);

  assert('NodeCard: corner DIN brackets with border-[#3F2761]', nodeCardCode.includes('border-[#3F2761]'));
  assert('NodeCard: corner DIN brackets highlight on selected', nodeCardCode.includes('selected ? "border-[#8B5CF6]"'));

  assert('NodeCard: module label text-[#F5F3FF] text-xs font-bold', nodeCardCode.includes('text-xs font-bold text-[#F5F3FF]'));
  assert('NodeCard: image tag font-mono text-[10px] text-[#8B7D9E]', nodeCardCode.includes('font-mono text-[10px] text-[#8B7D9E]') || nodeCardCode.includes('text-[10px] font-mono text-[#8B7D9E]'));

  assert('NodeCard: normal port pill has Obsidian Violet styling', nodeCardCode.includes('border-[#2B1A42] bg-[#090514] text-[#A78BFA]'));
  assert('NodeCard: conflicted port pill has rose styling', nodeCardCode.includes('border-rose-500/60 bg-rose-950/60 text-rose-300 animate-pulse'));
  assert('NodeCard: conflict pulse uses real animate-pulse class', !nodeCardCode.includes('animate-pulse-conflict') && nodeCardCode.includes('animate-pulse'));

  assert('NodeCard: live pulse telemetry pill rounded-[2px] font-mono text-[9px]', nodeCardCode.includes('rounded-[2px] px-1.5 py-0.5 text-[9px] font-mono'));
  assert('NodeCard: action buttons have hover:bg-[#1E1235] hover:text-[#C084FC] hover:border-[#8B5CF6]', nodeCardCode.includes('hover:bg-[#1E1235] hover:text-[#C084FC] hover:border-[#8B5CF6]'));
  assert('NodeCard: resources indicator font-mono text-[9px] text-[#8B7D9E]', nodeCardCode.includes('text-[9px] font-mono text-[#8B7D9E]'));
  assert('NodeCard: custom container fallback color is #8B5CF6 (not #06b6d4)', !nodeCardCode.includes("color: '#06b6d4'") && nodeCardCode.includes("color: '#8B5CF6'"));

  // --- CyberEdge Tests ---
  assert('CyberEdge: gradient contains #7C3AED', cyberEdgeCode.includes('#7C3AED'));
  assert('CyberEdge: gradient contains #8B5CF6', cyberEdgeCode.includes('#8B5CF6'));
  assert('CyberEdge: gradient contains #A78BFA', cyberEdgeCode.includes('#A78BFA'));
  assert('CyberEdge: linearGradient uses userSpaceOnUse for robust geometry', cyberEdgeCode.includes('gradientUnits="userSpaceOnUse"'));
  assert('CyberEdge: selected stroke is #C084FC', cyberEdgeCode.includes('#C084FC'));
  assert('CyberEdge: suppresses legacy cyan stroke from edge style', cyberEdgeCode.includes('isCyanStroke'));
  assert('CyberEdge: uses react-flow__edge-path class', cyberEdgeCode.includes('react-flow__edge-path'));
  assert('CyberEdge: seamless 22px dash cycle (8 14)', cyberEdgeCode.includes('strokeDasharray="8 14"'));
  assert('CyberEdge: guards against NaN coordinates for selected badge', cyberEdgeCode.includes('Number.isFinite(labelX)'));

  // --- ConflictBadge Tests ---
  assert('ConflictBadge: uses rounded-[2px]', conflictBadgeCode.includes('rounded-[2px]'));
  assert('ConflictBadge: uses border-rose-500/60 bg-rose-950/80', conflictBadgeCode.includes('border-rose-500/60 bg-rose-950/80'));

  // --- Store & Parser Edge Creation ---
  assert('useArchitectStore: onConnect uses stroke: #8B5CF6', storeCode.includes("style: { stroke: '#8B5CF6', strokeWidth: 2 }"));
  assert('useArchitectStore: zero #06b6d4 strokes', !storeCode.includes("stroke: '#06b6d4'"));
  assert('composeParser: uses stroke: #8B5CF6', composeParserCode.includes("style: { stroke: '#8B5CF6', strokeWidth: 2 }"));

  console.log('\n====================================================');
  console.log(`TOTAL SPEC RESULTS: ${passed}/${total} PASSED`);
  console.log('====================================================\n');

  if (passed !== total) {
    process.exit(1);
  }
}

runCanvasSpec();
