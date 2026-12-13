import test from 'node:test';
import assert from 'node:assert/strict';
import { guidance, mark, readJournal, limit } from '../src/game/waypoints.ts';

const player = { x: -10, y: 40, z: 20 };
const north = { ...player, name: '营地', z: 10 };
test('guidance rotates relative to camera, including west and east headings', () => {
  assert.equal(guidance(player, north, 0).rotation, 0);
  assert.equal(guidance(player, north, Math.PI / 2).rotation, Math.PI / 2);
  assert.equal(guidance(player, { ...north, x: 10, z: 20 }, -Math.PI / 2).rotation, 0);
  assert.equal(guidance(player, { ...north, x: -13, z: 24 }, 0).distance, 5);
});
test('nearby caves require matching elevation', () => {
  const cave = mark('洞穴', { x: -10.3, y: 12.2, z: 20 });
  assert.equal(cave.x, -10);
  assert.equal(guidance(player, cave, 0).label, '低 28');
  assert.equal(guidance(cave, cave, 0).label, '已到达');
});
test('missing, corrupt, oversized and stale data are safe to load', () => {
  for (const raw of [null, '{', JSON.stringify({ pins: Array(limit + 1).fill(north), target: null }),
    JSON.stringify({ pins: [{ ...north, x: 32769 }], target: null })]) {
    assert.deepEqual(readJournal(raw), { pins: [], target: null });
  }
  assert.deepEqual(readJournal(JSON.stringify({ pins: [north], target: '无' })), { pins: [north], target: null });
});
