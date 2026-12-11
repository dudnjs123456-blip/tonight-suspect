import { useId } from 'react';
import type { AvatarSpec } from '../../../shared/types';

// 1930년대 경성 호텔 인물 초상화. 좌표는 반지름 1 원 안(-1..1)에 그린다.

const INK = '#2a1d14';

const DEFAULT: AvatarSpec = { skin: '#ecc9a8', hair: 'short', hairColor: '#2a1d14', outfit: 'coat', outfitColor: '#3a2e24' };

function HairBack({ a }: { a: AvatarSpec }) {
  if (a.hair === 'bob')
    return <path d="M-0.5 0.12 Q-0.56 -0.66 0 -0.64 Q0.56 -0.66 0.5 0.12 Q0.42 0.2 0.3 0.14 L-0.3 0.14 Q-0.42 0.2 -0.5 0.12 Z" fill={a.hairColor} />;
  if (a.hair === 'wave')
    return (
      <g fill={a.hairColor}>
        <path d="M-0.48 0.02 Q-0.56 -0.66 0 -0.64 Q0.56 -0.66 0.48 0.02 Z" />
        <circle cx={-0.44} cy={0.04} r={0.13} />
        <circle cx={0.44} cy={0.04} r={0.13} />
      </g>
    );
  return null;
}

function HairFront({ a }: { a: AvatarSpec }) {
  const c = a.hairColor;
  switch (a.hair) {
    case 'bob':
      // 일자 앞머리
      return <path d="M-0.4 -0.22 Q-0.42 -0.58 0 -0.58 Q0.42 -0.58 0.4 -0.22 Q0 -0.3 -0.4 -0.22 Z" fill={c} />;
    case 'slick':
      // 포마드 가르마 + 윤기
      return (
        <g>
          <path d="M-0.4 -0.14 Q-0.44 -0.62 0.02 -0.6 Q0.46 -0.6 0.4 -0.16 Q0.3 -0.4 -0.08 -0.42 Q-0.3 -0.36 -0.4 -0.14 Z" fill={c} />
          <path d="M-0.08 -0.42 Q0.02 -0.52 0.26 -0.5" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={0.035} strokeLinecap="round" />
        </g>
      );
    case 'wave':
      // 핑거 웨이브 앞머리
      return (
        <path
          d="M-0.42 -0.12 Q-0.46 -0.6 0 -0.6 Q0.46 -0.6 0.42 -0.12 Q0.34 -0.3 0.2 -0.26 Q0.1 -0.4 -0.04 -0.3 Q-0.16 -0.42 -0.28 -0.3 Q-0.36 -0.34 -0.42 -0.12 Z"
          fill={c}
        />
      );
    default:
      // 짧게 깎은 머리
      return <path d="M-0.39 -0.18 Q-0.42 -0.6 0 -0.59 Q0.42 -0.6 0.39 -0.18 Q0.3 -0.38 0 -0.4 Q-0.3 -0.38 -0.39 -0.18 Z" fill={c} />;
  }
}

function Outfit({ a }: { a: AvatarSpec }) {
  const body = 'M-0.9 1.15 Q-0.86 0.5 -0.3 0.38 L0.3 0.38 Q0.86 0.5 0.9 1.15 Z';
  switch (a.outfit) {
    case 'blouse':
      return (
        <g>
          <path d={body} fill={a.outfitColor} />
          {/* 흰 둥근 깃 */}
          <path d="M-0.3 0.38 Q-0.24 0.6 0 0.52 Q0.24 0.6 0.3 0.38 L0.14 0.36 Q0 0.46 -0.14 0.36 Z" fill="#f4ecdc" />
        </g>
      );
    case 'suit':
      return (
        <g>
          <path d={body} fill={a.outfitColor} />
          <path d="M-0.2 0.38 L0 0.84 L0.2 0.38 Z" fill="#f4ecdc" />
          <path d="M-0.05 0.44 L0.05 0.44 L0.08 0.74 L0 0.84 L-0.08 0.74 Z" fill="#7a1f24" />
          <path d="M-0.3 0.38 L-0.04 0.9 L-0.4 0.62 Z M0.3 0.38 L0.04 0.9 L0.4 0.62 Z" fill="rgba(0,0,0,0.28)" />
        </g>
      );
    case 'coat':
      return (
        <g>
          <path d={body} fill={a.outfitColor} />
          <path d="M-0.18 0.38 L0 0.78 L0.18 0.38 Z" fill="#f4ecdc" />
          {/* 나비넥타이 */}
          <path d="M-0.12 0.44 L0 0.5 L0.12 0.44 L0.12 0.56 L0 0.5 L-0.12 0.56 Z" fill={INK} />
          <path d="M-0.3 0.38 L-0.02 0.86 L-0.42 0.66 Z M0.3 0.38 L0.02 0.86 L0.42 0.66 Z" fill="rgba(255,255,255,0.08)" />
        </g>
      );
    case 'dress':
      return (
        <g>
          <path d="M-0.9 1.15 Q-0.86 0.56 -0.46 0.5 Q0 0.72 0.46 0.5 Q0.86 0.56 0.9 1.15 Z" fill={a.outfitColor} />
          <path d="M-0.46 0.5 Q0 0.72 0.46 0.5" fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth={0.04} />
        </g>
      );
    case 'uniform':
      return (
        <g>
          <path d={body} fill={a.outfitColor} />
          <rect x={-0.16} y={0.36} width={0.32} height={0.12} rx={0.03} fill={a.outfitColor} stroke="#d9b061" strokeWidth={0.03} />
          {[0.6, 0.76, 0.92].map((y) => (
            <circle key={y} cx={0} cy={y} r={0.045} fill="#ecd08f" />
          ))}
        </g>
      );
  }
}

function Face({ a }: { a: AvatarSpec }) {
  const lips = a.outfit === 'dress' ? '#b3262a' : 'rgba(120,60,40,0.55)';
  return (
    <g>
      <rect x={-0.12} y={0.16} width={0.24} height={0.26} fill={a.skin} />
      <path d="M-0.12 0.3 Q0 0.38 0.12 0.3" fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth={0.05} />
      <ellipse cx={0} cy={-0.14} rx={0.37} ry={0.41} fill={a.skin} />
      <circle cx={-0.14} cy={-0.1} r={0.045} fill={INK} />
      <circle cx={0.14} cy={-0.1} r={0.045} fill={INK} />
      <ellipse cx={-0.22} cy={0.04} rx={0.07} ry={0.04} fill="rgba(220,110,90,0.25)" />
      <ellipse cx={0.22} cy={0.04} rx={0.07} ry={0.04} fill="rgba(220,110,90,0.25)" />
      <path d="M-0.07 0.1 Q0 0.15 0.07 0.1" fill="none" stroke={lips} strokeWidth={a.outfit === 'dress' ? 0.05 : 0.03} strokeLinecap="round" />
      {a.glasses && (
        <g fill="rgba(255,255,255,0.15)" stroke="#d9b061" strokeWidth={0.035}>
          <circle cx={-0.15} cy={-0.1} r={0.11} />
          <circle cx={0.15} cy={-0.1} r={0.11} />
          <path d="M-0.04 -0.11 Q0 -0.14 0.04 -0.11" fill="none" />
        </g>
      )}
    </g>
  );
}

function Hat({ a }: { a: AvatarSpec }) {
  if (a.hat !== 'bellboy') return null;
  return (
    <g>
      <path d="M-0.3 -0.42 L-0.26 -0.7 Q0 -0.76 0.26 -0.7 L0.3 -0.42 Q0 -0.48 -0.3 -0.42 Z" fill="#8e1f24" />
      <path d="M-0.3 -0.48 Q0 -0.54 0.3 -0.48" fill="none" stroke="#d9b061" strokeWidth={0.06} />
    </g>
  );
}

function Props({ a }: { a: AvatarSpec }) {
  const props = a.props ?? [];
  return (
    <g>
      {props.includes('pearls') &&
        [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((x) => (
          <circle key={x} cx={x} cy={0.5 + 0.12 * (1 - (x / 0.3) ** 2)} r={0.045} fill="#fbf6ea" stroke="rgba(0,0,0,0.2)" strokeWidth={0.01} />
        ))}
      {props.includes('ledger') && (
        <g transform="translate(0.46 0.78) rotate(-12)">
          <rect x={-0.2} y={-0.26} width={0.4} height={0.5} rx={0.03} fill="#5a3a22" stroke="#d9b061" strokeWidth={0.03} />
          <line x1={-0.1} y1={-0.1} x2={0.12} y2={-0.1} stroke="#d9b061" strokeWidth={0.025} />
        </g>
      )}
      {props.includes('bag') && (
        <g transform="translate(0.5 0.82)">
          <path d="M-0.12 -0.16 Q0 -0.3 0.12 -0.16" fill="none" stroke="#111" strokeWidth={0.05} />
          <rect x={-0.26} y={-0.16} width={0.52} height={0.34} rx={0.06} fill="#151311" stroke="#d9b061" strokeWidth={0.025} />
        </g>
      )}
      {props.includes('ring') && <circle cx={-0.56} cy={0.86} r={0.07} fill="none" stroke="#ecd08f" strokeWidth={0.04} />}
    </g>
  );
}

/** SVG 안에 넣는 초상화(원 안에 잘림). detail=false 면 소품 생략(지도용). */
export function AvatarArt({ avatar, backdrop, detail = true, zoom = false }: { avatar?: AvatarSpec; backdrop: string; detail?: boolean; zoom?: boolean }) {
  const a = avatar ?? DEFAULT;
  const clip = `av${useId().replace(/:/g, '')}`;
  return (
    <g>
      <clipPath id={clip}>
        <circle r={1} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <circle r={1} fill={backdrop} />
        {/* zoom: 지도처럼 작게 그릴 땐 얼굴 위주로 확대 */}
        <g transform={zoom ? 'scale(1.45) translate(0 0.16)' : undefined}>
          <HairBack a={a} />
          <Outfit a={a} />
          <Face a={a} />
          <HairFront a={a} />
          <Hat a={a} />
          {detail && <Props a={a} />}
        </g>
      </g>
    </g>
  );
}

/** HTML 안에서 쓰는 동그란 초상화 */
export function Portrait({
  avatar,
  color,
  size = 40,
  className = '',
}: {
  avatar?: AvatarSpec;
  color: string;
  size?: number;
  className?: string;
}) {
  return (
    <svg className={`portrait ${className}`} width={size} height={size} viewBox="-1.12 -1.12 2.24 2.24" aria-hidden="true">
      <AvatarArt avatar={avatar} backdrop={color} detail={size >= 36} />
      <circle r={1.04} fill="none" stroke="#c9a25a" strokeWidth={0.08} />
    </svg>
  );
}
