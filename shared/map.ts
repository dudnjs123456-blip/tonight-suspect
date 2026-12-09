import type { MapData, Zone } from './types';

export function zoneAt(map: MapData, x: number, y: number): Zone | null {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return null;
  return map.zones.find((z) => x >= z.x1 && x <= z.x2 && y >= z.y1 && y <= z.y2) ?? null;
}

export function isDoor(map: MapData, ax: number, ay: number, bx: number, by: number): boolean {
  return map.doors.some(
    ([x1, y1, x2, y2]) =>
      (x1 === ax && y1 === ay && x2 === bx && y2 === by) || (x1 === bx && y1 === by && x2 === ax && y2 === ay),
  );
}

/** 상하좌우 한 칸 이동이 가능한가: 같은 구역이거나, 문으로 이어진 칸 */
export function canStep(map: MapData, ax: number, ay: number, bx: number, by: number): boolean {
  if (Math.abs(ax - bx) + Math.abs(ay - by) !== 1) return false;
  const za = zoneAt(map, ax, ay);
  const zb = zoneAt(map, bx, by);
  if (!za || !zb) return false;
  if (za.id === zb.id) return true;
  return isDoor(map, ax, ay, bx, by);
}

/** 같은 구역 안에서 8방향 인접(또는 같은 칸) */
export function isNear(map: MapData, ax: number, ay: number, bx: number, by: number): boolean {
  const za = zoneAt(map, ax, ay);
  const zb = zoneAt(map, bx, by);
  if (!za || !zb || za.id !== zb.id) return false;
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by)) <= 1;
}

/** 시작 칸 다음부터 목표 칸까지의 경로 (없으면 빈 배열) */
export function findPath(map: MapData, from: [number, number], to: [number, number]): [number, number][] {
  const key = (x: number, y: number) => y * map.width + x;
  const prev = new Map<number, number>();
  const start = key(...from);
  const goal = key(...to);
  if (start === goal || !zoneAt(map, ...to)) return [];
  const queue: [number, number][] = [from];
  prev.set(start, -1);
  while (queue.length) {
    const [x, y] = queue.shift()!;
    if (key(x, y) === goal) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      const k = key(nx, ny);
      if (prev.has(k) || !canStep(map, x, y, nx, ny)) continue;
      prev.set(k, key(x, y));
      queue.push([nx, ny]);
    }
  }
  if (!prev.has(goal)) return [];
  const path: [number, number][] = [];
  for (let k = goal; k !== start; k = prev.get(k)!) path.unshift([k % map.width, Math.floor(k / map.width)]);
  return path;
}
