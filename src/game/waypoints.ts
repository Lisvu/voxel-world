import { z } from 'zod';

export const limit = 24;
export const spawnPoint = { name: '出生点', x: 0, z: 12 };
const point = z.object({
  name: z.string().trim().min(1).max(16),
  x: z.number().int().min(-32768).max(32768),
  z: z.number().int().min(-32768).max(32768),
  y: z.number().int().min(-10).max(100),
});
const journal = z.object({
  pins: z.array(point).max(limit),
  death: point.optional(),
  target: z.string().nullable(),
});
export type Journal = z.infer<typeof journal>;
export type Position = { x: number; y: number; z: number };
export type Destination = Omit<Position, 'y'> & { name: string; y?: number };

export function destinations(book: Journal): Destination[] {
  return [spawnPoint, ...(book.death ? [book.death] : []), ...book.pins];
}

export function readJournal(raw: string | null): Journal {
  try {
    const book = journal.parse(JSON.parse(raw ?? 'null'));
    if (!destinations(book).some(p => p.name === book.target)) book.target = null;
    return book;
  } catch {
    return { pins: [], target: null };
  }
}

export function mark(name: string, p: Position) {
  return { name, x: Math.round(p.x), y: Math.round(p.y), z: Math.round(p.z) };
}

export function guidance(p: Position, goal: Destination, yaw: number) {
  const dx = goal.x - p.x, dz = goal.z - p.z;
  const distance = Math.round(Math.hypot(dx, dz));
  const elevation = goal.y === undefined ? 0 : goal.y - Math.round(p.y);
  // North is -Z. Camera yaw increases to the left, CSS rotation to the right.
  const rotation = Math.atan2(dx, -dz) + yaw;
  const near = distance <= 2;
  const label = near && Math.abs(elevation) <= 2 ? '已到达'
    : [near ? '' : distance + ' 格', elevation ? (elevation > 0 ? '高 ' : '低 ') + Math.abs(elevation) : ''].filter(Boolean).join(' · ');
  return { distance, rotation, near, label };
}
