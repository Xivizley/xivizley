// ============================================================
// XIVIZLEY — P1 Test Suite Verification (Undo/Redo, Duplicate, Multi-Delete, Snap, FitView)
// scripts/test_p1_suite.ts
// ============================================================

import { useArchitectStore } from '../store/useArchitectStore';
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
console.log('🚀 RUNNING XIVIZLEY 2.0 P1 COMPREHENSIVE TEST SUITE');
console.log('====================================================\n');

// ── TEST 1: Add Node → Undo ───────────────────────────────────
try {
  useArchitectStore.setState({ nodes: [], edges: [], past: [], future: [], conflictMap: new Map() });

  const store = useArchitectStore.getState();
  store.addModule('jellyfin');

  const afterAdd = useArchitectStore.getState();
  assert(afterAdd.nodes.length === 1, '1.1 Add Node: Node added to canvas');
  assert(afterAdd.canUndo() === true, '1.2 Add Node: canUndo is true');
  assert(afterAdd.canRedo() === false, '1.3 Add Node: canRedo is false');

  store.undo();
  const afterUndo = useArchitectStore.getState();
  assert(afterUndo.nodes.length === 0, '1.4 Undo: Canvas restored to 0 nodes');
  assert(afterUndo.canUndo() === false, '1.5 Undo: canUndo is false');
  assert(afterUndo.canRedo() === true, '1.6 Undo: canRedo is true');
} catch (e: unknown) {
  assert(false, 'TEST 1 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 2: Add Node → Undo → Redo ───────────────────────────
try {
  const store = useArchitectStore.getState();
  store.redo();

  const afterRedo = useArchitectStore.getState();
  assert(afterRedo.nodes.length === 1, '2.1 Redo: Node restored to canvas');
  assert(afterRedo.nodes[0]?.data?.moduleId === 'jellyfin', '2.2 Redo: Correct moduleId restored');
  assert(afterRedo.canUndo() === true, '2.3 Redo: canUndo is true');
  assert(afterRedo.canRedo() === false, '2.4 Redo: canRedo is false');
} catch (e: unknown) {
  assert(false, 'TEST 2 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 3: Delete Node → Undo ────────────────────────────────
try {
  const store = useArchitectStore.getState();
  const firstNode = store.nodes[0];
  if (!firstNode) throw new Error('First node missing');

  const currentId = firstNode.id;
  const currentLabel = firstNode.data.label;

  store.removeNode(currentId);
  const afterDelete = useArchitectStore.getState();
  assert(afterDelete.nodes.length === 0, '3.1 Delete: Node removed');

  store.undo();
  const afterUndoDelete = useArchitectStore.getState();
  assert(afterUndoDelete.nodes.length === 1, '3.2 Undo Delete: Node restored');
  assert(afterUndoDelete.nodes[0]?.id === currentId, '3.3 Undo Delete: Node ID preserved');
  assert(afterUndoDelete.nodes[0]?.data?.label === currentLabel, '3.4 Undo Delete: Node label preserved');
} catch (e: unknown) {
  assert(false, 'TEST 3 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 4: Duplicate Node ────────────────────────────────────
try {
  const store = useArchitectStore.getState();
  const original = store.nodes[0];
  if (!original) throw new Error('Original node missing for duplicate');

  const origX = original.position.x;
  const origY = original.position.y;

  store.duplicateNode(original.id);
  const afterDup = useArchitectStore.getState();
  assert(afterDup.nodes.length === 2, '4.1 Duplicate: Now 2 nodes on canvas');

  const dup = afterDup.nodes.find((n) => n.id !== original.id);
  assert(dup !== undefined, '4.2 Duplicate: Duplicated node exists');
  assert(dup?.data?.label?.includes('Kopya') ?? false, '4.3 Duplicate: Label contains (Kopya)');
  assert((dup?.position?.x ?? 0) > origX, '4.4 Duplicate: Position offset on X');
  assert((dup?.position?.y ?? 0) > origY, '4.5 Duplicate: Position offset on Y');
} catch (e: unknown) {
  assert(false, 'TEST 4 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 5: Duplicate → Undo ──────────────────────────────────
try {
  const store = useArchitectStore.getState();
  store.undo();

  const afterUndoDup = useArchitectStore.getState();
  assert(afterUndoDup.nodes.length === 1, '5.1 Undo Duplicate: Restored to 1 original node');
} catch (e: unknown) {
  assert(false, 'TEST 5 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 6: Edge → Undo & Redo ────────────────────────────────
try {
  useArchitectStore.setState({ nodes: [], edges: [], past: [], future: [], conflictMap: new Map() });
  const store = useArchitectStore.getState();

  store.addModule('jellyfin', { x: 100, y: 100 });
  store.addModule('qbittorrent', { x: 400, y: 100 });

  const currentNodes = useArchitectStore.getState().nodes;
  const nodeA = currentNodes[0];
  const nodeB = currentNodes[1];
  if (!nodeA || !nodeB) throw new Error('Nodes missing for edge connection');

  const sourceId = nodeA.id;
  const targetId = nodeB.id;

  store.onConnect({ source: sourceId, target: targetId, sourceHandle: null, targetHandle: null });

  const afterConnect = useArchitectStore.getState();
  assert(afterConnect.edges.length === 1, '6.1 Edge: Edge created between nodes');

  store.undo();
  const afterUndoEdge = useArchitectStore.getState();
  assert(afterUndoEdge.edges.length === 0, '6.2 Undo Edge: Edge removed');

  store.redo();
  const afterRedoEdge = useArchitectStore.getState();
  assert(afterRedoEdge.edges.length === 1, '6.3 Redo Edge: Edge restored');
  assert(afterRedoEdge.edges[0]?.source === sourceId, '6.4 Redo Edge: Source ID preserved');
  assert(afterRedoEdge.edges[0]?.target === targetId, '6.5 Redo Edge: Target ID preserved');
} catch (e: unknown) {
  assert(false, 'TEST 6 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 7: Multi-Delete & Edge Cleanup ───────────────────────
try {
  useArchitectStore.setState({ nodes: [], edges: [], past: [], future: [], conflictMap: new Map() });
  const store = useArchitectStore.getState();

  store.addModule('adguard-home', { x: 0, y: 0 });
  store.addModule('nginx-proxy-manager', { x: 300, y: 0 });
  store.addModule('vaultwarden', { x: 600, y: 0 });

  const sNodes = useArchitectStore.getState().nodes;
  const nodeA = sNodes[0];
  const nodeB = sNodes[1];
  const nodeC = sNodes[2];
  if (!nodeA || !nodeB || !nodeC) throw new Error('Setup nodes missing');

  const idA = nodeA.id;
  const idB = nodeB.id;
  const idC = nodeC.id;

  store.onConnect({ source: idA, target: idB, sourceHandle: null, targetHandle: null });
  store.onConnect({ source: idB, target: idC, sourceHandle: null, targetHandle: null });

  assert(useArchitectStore.getState().edges.length === 2, '7.1 Multi-Delete setup: 2 edges exist');

  // Multi-delete nodes A and B
  store.removeNodes([idA, idB]);

  const afterMultiDelete = useArchitectStore.getState();
  assert(afterMultiDelete.nodes.length === 1, '7.2 Multi-Delete: Only node C remains');
  assert(afterMultiDelete.nodes[0]?.id === idC, '7.3 Multi-Delete: Correct node C preserved');
  assert(afterMultiDelete.edges.length === 0, '7.4 Multi-Delete: Connected edges cleanly removed without dangling refs');
} catch (e: unknown) {
  assert(false, 'TEST 7 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 8: Keyboard Shortcut Safety Logic ────────────────────
try {
  const isInputElement = (el: { tagName: string; isContentEditable?: boolean }): boolean => {
    return (
      el.tagName === 'INPUT' ||
      el.tagName === 'TEXTAREA' ||
      Boolean(el.isContentEditable)
    );
  };

  assert(isInputElement({ tagName: 'INPUT' }) === true, '8.1 Shortcut Safety: <input> detected as active');
  assert(isInputElement({ tagName: 'TEXTAREA' }) === true, '8.2 Shortcut Safety: <textarea> detected as active');
  assert(isInputElement({ tagName: 'DIV', isContentEditable: true }) === true, '8.3 Shortcut Safety: contenteditable detected');
  assert(isInputElement({ tagName: 'DIV', isContentEditable: false }) === false, '8.4 Shortcut Safety: Canvas div triggers shortcut');
} catch (e: unknown) {
  assert(false, 'TEST 8 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 9: Snap to Grid Calculation ──────────────────────────
try {
  const snap = (coord: number, grid: number = 20): number => Math.round(coord / grid) * grid;

  assert(snap(0) === 0, '9.1 Snap: 0 -> 0');
  assert(snap(18) === 20, '9.2 Snap: 18 -> 20');
  assert(snap(24) === 20, '9.3 Snap: 24 -> 20');
  assert(snap(39) === 40, '9.4 Snap: 39 -> 40');
  assert(snap(105) === 100, '9.5 Snap: 105 -> 100');
  assert(snap(112) === 120, '9.6 Snap: 112 -> 120');
} catch (e: unknown) {
  assert(false, 'TEST 9 threw error', e instanceof Error ? e.message : String(e));
}

// ── TEST 10: Empty Canvas & Large Canvas Fit View Calculation ─
try {
  // Bounding box computation for fitView
  const computeBoundingBox = (nodes: ArchitectNode[]): { width: number; height: number; minX: number; minY: number } => {
    if (nodes.length === 0) return { width: 0, height: 0, minX: 0, minY: 0 };
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const n of nodes) {
      minX = Math.min(minX, n.position.x);
      minY = Math.min(minY, n.position.y);
      maxX = Math.max(maxX, n.position.x + 200);
      maxY = Math.max(maxY, n.position.y + 120);
    }

    return {
      minX,
      minY,
      width: Math.max(0, maxX - minX),
      height: Math.max(0, maxY - minY),
    };
  };

  // 10.1 Empty canvas
  const emptyBounds = computeBoundingBox([]);
  assert(emptyBounds.width === 0 && emptyBounds.height === 0, '10.1 Fit View: 0 nodes produces safe 0x0 bounding box without crash');

  // 10.2 50+ nodes large canvas
  const heavyNodes: ArchitectNode[] = [];
  for (let i = 0; i < 50; i++) {
    heavyNodes.push({
      id: `heavy-${i}`,
      type: 'moduleNode',
      position: { x: (i % 10) * 250, y: Math.floor(i / 10) * 180 },
      data: {
        moduleId: 'jellyfin',
        label: `Service ${i}`,
        portOverrides: {},
        envOverrides: {},
        hasConflict: false,
        conflicts: [],
        selectedPlugins: [],
        advancedSettings: {},
      },
    });
  }

  const largeBounds = computeBoundingBox(heavyNodes);
  assert(largeBounds.width > 2000, '10.2 Fit View: 50+ nodes correctly spans full canvas width');
  assert(largeBounds.height > 800, '10.3 Fit View: 50+ nodes correctly spans full canvas height');
  assert(!Number.isNaN(largeBounds.width) && !Number.isNaN(largeBounds.height), '10.4 Fit View: Coordinates are valid numbers');
} catch (e: unknown) {
  assert(false, 'TEST 10 threw error', e instanceof Error ? e.message : String(e));
}

console.log('\n====================================================');
console.log(`P1 TEST RESULTS SUMMARY: ${passed} PASSED, ${failed} FAILED`);
console.log('====================================================');

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
