import { useMemo } from 'react';
import type { GameView, MapData, Trace } from '../../../shared/types';
import { isDoor, zoneAt } from '../../../shared/map';
import { AvatarArt } from './Avatar';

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
  unknown: { fill: 'url(#brass-coin)', legend: '#d9b061', text: '?', color: '#2a1b06', ring: '#f3dca2' },
  taken: { fill: '#4a4038', legend: '#4a4038', text: '✓', color: '#a39584', ring: '#6b5d50' },
  mine: { fill: '#8ec3c8', legend: '#8ec3c8', text: '!', color: '#0d2426', ring: '#d6eef0' },
  revealed: { fill: '#b8392f', legend: '#b8392f', text: '!', color: '#fff1ec', ring: '#f0a097' },
} as const;

/** 구역 성격에 따라 바닥 무늬: 복도=카펫, 계단=디딤판, 린넨실=타일, 나머지=나무 바닥 */
function floorFor(id: string): string {
  if (id === 'hall') return 'url(#carpet)';
  if (id === 'stairs') return 'url(#steps)';
  if (id === 'linen') return 'url(#tile)';
  return 'url(#wood)';
}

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
  const hall = map.zones.find((z) => z.id === 'hall');
  const suite = map.zones.find((z) => z.id === 'suite');

  return (
    <svg className="map" viewBox={`-0.2 -0.2 ${W + 0.4} ${H + 0.4}`} role="img" aria-label="호텔 3층 지도">
      <defs>
        <pattern id="wood" width={3} height={1} patternUnits="userSpaceOnUse">
          <rect width={3} height={1} fill="#4a3221" />
          <rect y={0} width={3} height={0.25} fill="#523826" />
          <rect y={0.5} width={3} height={0.25} fill="#4f3523" />
          {[0.25, 0.5, 0.75].map((y) => (
            <line key={y} x1={0} y1={y} x2={3} y2={y} stroke="#2e1f14" strokeWidth={0.02} />
          ))}
          <line x1={1.1} y1={0} x2={1.1} y2={0.25} stroke="#2e1f14" strokeWidth={0.02} />
          <line x1={2.3} y1={0.25} x2={2.3} y2={0.5} stroke="#2e1f14" strokeWidth={0.02} />
          <line x1={0.6} y1={0.5} x2={0.6} y2={0.75} stroke="#2e1f14" strokeWidth={0.02} />
          <line x1={1.8} y1={0.75} x2={1.8} y2={1} stroke="#2e1f14" strokeWidth={0.02} />
        </pattern>
        <pattern id="carpet" width={1} height={1} patternUnits="userSpaceOnUse">
          <rect width={1} height={1} fill="#5a1a1c" />
          <path d="M0.5 0.18 L0.82 0.5 L0.5 0.82 L0.18 0.5 Z" fill="none" stroke="#7a2a26" strokeWidth={0.05} />
          <circle cx={0.5} cy={0.5} r={0.06} fill="#8f3a2c" />
        </pattern>
        <pattern id="tile" width={0.5} height={0.5} patternUnits="userSpaceOnUse">
          <rect width={0.5} height={0.5} fill="#3e3a33" />
          <rect width={0.5} height={0.5} fill="none" stroke="#2a2722" strokeWidth={0.03} />
        </pattern>
        <pattern id="steps" width={1} height={0.5} patternUnits="userSpaceOnUse">
          <rect width={1} height={0.5} fill="#3a2c22" />
          <rect width={1} height={0.12} y={0.38} fill="#24190f" />
          <line x1={0} y1={0.38} x2={1} y2={0.38} stroke="#8d6a3c" strokeWidth={0.025} />
        </pattern>
        <radialGradient id="brass-coin" cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#fff0c2" />
          <stop offset="0.45" stopColor="#d9b061" />
          <stop offset="1" stopColor="#8a6428" />
        </radialGradient>
        <radialGradient id="lamp" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="rgba(255,214,140,0.16)" />
          <stop offset="1" stopColor="rgba(255,214,140,0)" />
        </radialGradient>
      </defs>

      {map.zones.map((z) => (
        <rect key={z.id} x={z.x1} y={z.y1} width={z.x2 - z.x1 + 1} height={z.y2 - z.y1 + 1} fill={floorFor(z.id)} />
      ))}
      {/* 복도 카펫의 금색 테두리 */}
      {hall && (
        <rect
          x={hall.x1 + 0.12}
          y={hall.y1 + 0.12}
          width={hall.x2 - hall.x1 + 1 - 0.24}
          height={hall.y2 - hall.y1 + 1 - 0.24}
          fill="none"
          stroke="#b8914a"
          strokeWidth={0.05}
          strokeDasharray="0.5 0.12"
        />
      )}
      {/* 특실 러그 */}
      {suite && (
        <g>
          <rect
            x={suite.x1 + 1}
            y={suite.y1 + 1}
            width={suite.x2 - suite.x1 - 1}
            height={suite.y2 - suite.y1 - 1}
            rx={0.15}
            fill="#3c2a4a"
            stroke="#b8914a"
            strokeWidth={0.06}
          />
          <rect
            x={suite.x1 + 1.25}
            y={suite.y1 + 1.25}
            width={suite.x2 - suite.x1 - 1.5}
            height={suite.y2 - suite.y1 - 1.5}
            rx={0.1}
            fill="none"
            stroke="#7d6030"
            strokeWidth={0.035}
          />
        </g>
      )}
      {/* 방마다 은은한 등불 */}
      {map.zones
        .filter((z) => z.id !== 'hall')
        .map((z) => (
          <ellipse
            key={`lamp${z.id}`}
            cx={(z.x1 + z.x2 + 1) / 2}
            cy={(z.y1 + z.y2 + 1) / 2}
            rx={(z.x2 - z.x1 + 1) / 1.6}
            ry={(z.y2 - z.y1 + 1) / 1.6}
            fill="url(#lamp)"
          />
        ))}
      {cells.map(([x, y]) => (
        <rect key={`g${x},${y}`} x={x} y={y} width={1} height={1} fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth={0.02} />
      ))}
      {map.zones.map((z) => (
        <text key={`l${z.id}`} x={z.x1 + 0.18} y={z.y1 + 0.46} className="zone-label">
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
              fill="rgba(8,5,3,0.55)"
            />
          ))}
      {/* 벽: 그림자 + 크림색 몰딩 */}
      {walls.map(([x1, y1, x2, y2], i) => (
        <line key={`ws${i}`} x1={x1} y1={y1 + 0.06} x2={x2} y2={y2 + 0.06} stroke="rgba(0,0,0,0.55)" strokeWidth={0.2} strokeLinecap="round" />
      ))}
      {walls.map(([x1, y1, x2, y2], i) => (
        <line key={`w${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#e4d3ad" strokeWidth={0.13} strokeLinecap="round" />
      ))}
      <rect x={0} y={0} width={W} height={H} fill="none" stroke="#2a1d13" strokeWidth={0.3} />
      <rect x={0} y={0} width={W} height={H} fill="none" stroke="#e4d3ad" strokeWidth={0.14} />
      {/* 문: 열린 나무 문짝 */}
      {doors.map(([x1, y1, x2, y2], i) => (
        <line key={`d${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#9a6a3a" strokeWidth={0.1} strokeLinecap="round" opacity={0.85} />
      ))}

      {view.evidence.map((e) => {
        const m = MARKER[e.status];
        return (
          <g key={e.id} transform={`translate(${e.x + 0.5} ${e.y + 0.5})`} opacity={traces.length ? 0.3 : 1}>
            <ellipse cy={0.26} rx={0.26} ry={0.08} fill="rgba(0,0,0,0.45)" />
            <circle r={0.3} fill={m.fill} stroke={m.ring} strokeWidth={0.05} />
            <circle r={0.22} fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth={0.025} />
            <text className="marker-text" fill={m.color} dy={0.14}>
              {m.text}
            </text>
          </g>
        );
      })}

      {/* 벨보이 증인: 사각 놋쇠 액자 초상화 */}
      <g transform={`translate(${view.witness.x + 0.5} ${view.witness.y + 0.5})`}>
        <ellipse cy={0.4} rx={0.36} ry={0.1} fill="rgba(0,0,0,0.45)" />
        <rect x={-0.44} y={-0.44} width={0.88} height={0.88} rx={0.12} fill="#5a1418" stroke="#d9b061" strokeWidth={0.06} />
        <g transform="scale(0.4)">
          <AvatarArt avatar={view.witness.avatar} backdrop="#5a1418" detail={false} zoom />
        </g>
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
            opacity={t.isNpc ? 0.7 : 1}
          >
            <ellipse cy={0.36} rx={0.34} ry={0.1} fill="rgba(0,0,0,0.5)" />
            {isMe && <circle r={0.5} fill="none" stroke="#ecd08f" strokeWidth={0.04} opacity={0.7} />}
            <g transform="scale(0.4)">
              <AvatarArt avatar={c.avatar} backdrop={c.color} detail={false} zoom />
            </g>
            <circle
              r={0.41}
              fill="none"
              stroke={isMe ? '#fff6dd' : t.isNpc ? '#d8c8a8' : '#1a120c'}
              strokeWidth={isMe ? 0.08 : 0.05}
              strokeDasharray={t.isNpc ? '0.12 0.08' : undefined}
            />
            <g transform="translate(0.3 0.3)">
              <circle r={0.17} fill={c.color} stroke="#1a120c" strokeWidth={0.04} />
              <text className="token-badge" dy={0.075}>
                {c.name[0]}
              </text>
            </g>
          </g>
        );
      })}

      {traces.map((t, i) => (
        <g key={`t${i}`} className="trace">
          <circle cx={t.x + 0.5} cy={t.y + 0.5} r={0.45} fill="rgba(142,195,200,0.14)" stroke="#bfe3e6" strokeWidth={0.06} strokeDasharray="0.14 0.1" />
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
        <i style={{ background: MARKER.unknown.legend }} />
        조사 안 함
      </span>
      <span>
        <i style={{ background: MARKER.taken.legend }} />
        누군가 조사해 감
      </span>
      <span>
        <i style={{ background: MARKER.mine.legend }} />
        내가 찾음
      </span>
      <span>
        <i style={{ background: MARKER.revealed.legend }} />
        공개됨
      </span>
    </div>
  );
}
