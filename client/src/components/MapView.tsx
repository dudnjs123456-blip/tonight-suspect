import { useMemo } from 'react';
import type { GameView, MapData, Trace } from '../../../shared/types';
import { isDoor, zoneAt } from '../../../shared/map';

interface Props {
  view: GameView;
  traces?: Trace[];
  onCellTap?: (x: number, y: number) => void;
  /** 수사 중엔 내가 있는 구역 밖을 어둡게 */
  fog?: boolean;
}

type Seg = [number, number, number, number];

function computeWalls(map: MapData): Seg[] {
  const segs: Seg[] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const z = zoneAt(map, x, y)?.id;
      if (x + 1 < map.width && zoneAt(map, x + 1, y)?.id !== z && !isDoor(map, x, y, x + 1, y))
        segs.push([x + 1, y, x + 1, y + 1]);
      if (y + 1 < map.height && zoneAt(map, x, y + 1)?.id !== z && !isDoor(map, x, y, x, y + 1))
        segs.push([x, y + 1, x + 1, y + 1]);
    }
  }
  return segs;
}

function doorSegs(map: MapData): Seg[] {
  return map.doors.map(([x1, y1, x2, y2]) =>
    x1 === x2 ? [x1 + 0.2, Math.max(y1, y2), x1 + 0.8, Math.max(y1, y2)] : [Math.max(x1, x2), y1 + 0.2, Math.max(x1, x2), y1 + 0.8],
  );
}

const MARKER = {
  unknown: { fill: '#f3d36b', text: '?', color: '#2a2000' },
  taken: { fill: '#4a4452', text: '✓', color: '#9a93a3' },
  mine: { fill: '#6fb3e8', text: '!', color: '#0b2235' },
  revealed: { fill: '#e8806f', text: '!', color: '#2b0d08' },
} as const;

export default function MapView({ view, traces = [], onCellTap, fog = false }: Props) {
  const map = view.caseInfo.map;
  const walls = useMemo(() => computeWalls(map), [map]);
  const doors = useMemo(() => doorSegs(map), [map]);
  const chars = useMemo(() => Object.fromEntries(view.characters.map((c) => [c.id, c])), [view.characters]);
  const myCharId = view.myRole?.characterId;
  const W = map.width;
  const H = map.height;

  const cells: [number, number][] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) cells.push([x, y]);

  const anchor = (x: number) => (x <= 2 ? 'start' : x >= W - 3 ? 'end' : 'middle');
  const labelX = (x: number) => (x <= 2 ? x + 0.05 : x >= W - 3 ? x + 0.95 : x + 0.5);

  return (
    <svg className="map" viewBox={`-0.2 -0.2 ${W + 0.4} ${H + 0.4}`} role="img" aria-label="호텔 3층 지도">
      {map.zones.map((z) => (
        <rect
          key={z.id}
          x={z.x1}
          y={z.y1}
          width={z.x2 - z.x1 + 1}
          height={z.y2 - z.y1 + 1}
          fill={z.id === 'hall' ? '#221e29' : '#2e2737'}
        />
      ))}
      {cells.map(([x, y]) => (
        <rect key={`g${x},${y}`} x={x} y={y} width={1} height={1} fill="none" stroke="rgba(255,255,255,0.045)" strokeWidth={0.03} />
      ))}
      {map.zones.map((z) => (
        <text key={`l${z.id}`} x={z.x1 + 0.15} y={z.y1 + 0.42} className="zone-label">
          {z.name}
        </text>
      ))}
      {fog &&
        map.zones
          .filter((z) => z.id !== view.you.zoneId)
          .map((z) => (
            <rect
              key={`f${z.id}`}
              x={z.x1}
              y={z.y1}
              width={z.x2 - z.x1 + 1}
              height={z.y2 - z.y1 + 1}
              fill="rgba(5,3,8,0.45)"
            />
          ))}
      {walls.map(([x1, y1, x2, y2], i) => (
        <line key={`w${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#bfae86" strokeWidth={0.13} strokeLinecap="round" />
      ))}
      <rect x={0} y={0} width={W} height={H} fill="none" stroke="#bfae86" strokeWidth={0.16} />
      {doors.map(([x1, y1, x2, y2], i) => (
        <line key={`d${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#7d5a3c" strokeWidth={0.07} strokeDasharray="0.12 0.08" />
      ))}

      {view.evidence.map((e) => {
        const m = MARKER[e.status];
        return (
          <g key={e.id} transform={`translate(${e.x + 0.5} ${e.y + 0.5})`} opacity={traces.length ? 0.3 : 1}>
            <circle r={0.3} fill={m.fill} stroke="rgba(0,0,0,0.4)" strokeWidth={0.04} />
            <text className="marker-text" fill={m.color} dy={0.13}>
              {m.text}
            </text>
          </g>
        );
      })}

      <g transform={`translate(${view.witness.x + 0.5} ${view.witness.y + 0.5})`}>
        <rect x={-0.4} y={-0.4} width={0.8} height={0.8} rx={0.18} fill="#9a74c9" stroke="#e9dcff" strokeWidth={0.05} />
        <text className="token-text" fill="#fff" dy={0.15}>
          벨
        </text>
      </g>

      {view.tokens.map((t, i) => {
        const c = chars[t.characterId];
        if (!c) return null;
        const stacked = view.tokens.filter((o, j) => j < i && o.x === t.x && o.y === t.y).length;
        const isMe = t.characterId === myCharId;
        return (
          <g
            key={t.characterId}
            className="token"
            transform={`translate(${t.x + 0.5 + stacked * 0.18} ${t.y + 0.5 - stacked * 0.12})`}
            opacity={t.isNpc ? 0.65 : 1}
          >
            <circle
              r={0.4}
              fill={c.color}
              stroke={isMe ? '#fff' : t.isNpc ? '#ccc' : 'rgba(0,0,0,0.5)'}
              strokeWidth={isMe ? 0.09 : 0.05}
              strokeDasharray={t.isNpc ? '0.12 0.08' : undefined}
            />
            <text className="token-text" fill="#111" dy={0.15}>
              {c.name[0]}
            </text>
          </g>
        );
      })}

      {traces.map((t, i) => (
        <g key={`t${i}`} className="trace">
          <circle cx={t.x + 0.5} cy={t.y + 0.5} r={0.45} fill="rgba(150,210,255,0.12)" stroke="#9fd4ff" strokeWidth={0.06} strokeDasharray="0.14 0.1" />
          <text x={labelX(t.x)} y={t.y - 0.08 < 0.4 ? t.y + 1.4 : t.y - 0.08} textAnchor={anchor(t.x)} className="trace-label">
            {t.label}
          </text>
        </g>
      ))}

      {onCellTap &&
        cells.map(([x, y]) => (
          <rect
            key={`h${x},${y}`}
            x={x}
            y={y}
            width={1}
            height={1}
            fill="transparent"
            onClick={() => onCellTap(x, y)}
          />
        ))}
    </svg>
  );
}

export function MapLegend() {
  return (
    <div className="legend">
      <span>
        <i style={{ background: MARKER.unknown.fill }} />
        조사 안 함
      </span>
      <span>
        <i style={{ background: MARKER.taken.fill }} />
        누군가 조사해 감
      </span>
      <span>
        <i style={{ background: MARKER.mine.fill }} />
        내가 찾음
      </span>
      <span>
        <i style={{ background: MARKER.revealed.fill }} />
        공개됨
      </span>
    </div>
  );
}
