// 서버와 클라이언트가 함께 쓰는 타입. 클라이언트에는 "그 플레이어에게 보여도 되는 것"만 담긴 GameView가 간다.

export type Phase = 'lobby' | 'role' | 'search1' | 'meeting1' | 'search2' | 'vote' | 'end';

export const PHASE_LABEL: Record<Phase, string> = {
  lobby: '대기실',
  role: '역할 확인',
  search1: '1차 수사',
  meeting1: '회의',
  search2: '2차 수사',
  vote: '범인 지목',
  end: '진상 공개',
};

export interface Zone {
  id: string;
  name: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface MapData {
  width: number;
  height: number;
  zones: Zone[];
  /** [x1, y1, x2, y2]: 이 두 칸 사이로만 다른 구역끼리 오갈 수 있다 */
  doors: [number, number, number, number][];
}

export interface PlayerInfo {
  id: string;
  nickname: string;
  connected: boolean;
  isHost: boolean;
  characterId: string | null;
  ready: boolean;
  voted: boolean;
}

/** 초상화 생김새. 사건 JSON 에 함께 적는다. */
export interface AvatarSpec {
  skin: string;
  hair: 'bob' | 'slick' | 'short' | 'wave';
  hairColor: string;
  outfit: 'blouse' | 'suit' | 'coat' | 'dress' | 'uniform';
  outfitColor: string;
  glasses?: boolean;
  hat?: 'bellboy';
  /** 큰 초상화에서만 보이는 소품 */
  props?: ('ledger' | 'ring' | 'bag' | 'pearls')[];
}

export interface PublicCharacter {
  id: string;
  name: string;
  role: string;
  look: string;
  publicFact: string;
  color: string;
  avatar?: AvatarSpec;
  /** 이 캐릭터를 맡은 플레이어 닉네임. null이면 NPC */
  playedBy: string | null;
}

export interface CulpritActionView {
  id: string;
  label: string;
  description: string;
  used: boolean;
  /** 지금 이 자리에서 실행할 수 있는가 (서버 계산) */
  available: boolean;
}

export interface MyRole {
  characterId: string;
  name: string;
  role: string;
  look: string;
  publicFact: string;
  secret: string;
  alibi: string;
  color: string;
  avatar?: AvatarSpec;
  isCulprit: boolean;
  culpritBrief: string | null;
  culpritActions: CulpritActionView[];
}

export interface Token {
  characterId: string;
  x: number;
  y: number;
  isNpc: boolean;
}

export type MarkerStatus = 'unknown' | 'taken' | 'mine' | 'revealed';

export interface EvidenceMarker {
  id: string;
  x: number;
  y: number;
  status: MarkerStatus;
  /** 내가 찾았거나 공개된 경우에만 */
  name: string | null;
}

export interface EvidenceCard {
  id: string;
  name: string;
  text: string;
  revealed: boolean;
  finder: string;
  unlocksTime: string | null;
}

export interface Trace {
  x: number;
  y: number;
  label: string;
}

export interface RewindView {
  label: string;
  description: string;
  times: { time: string; unlocked: boolean; hint: string; traces: Trace[] }[];
}

export interface WitnessEntry {
  asker: string;
  question: string;
  answer: string;
  round: 1 | 2;
  done: boolean;
  mine: boolean;
}

export interface WitnessView {
  name: string;
  avatar?: AvatarSpec;
  x: number;
  y: number;
  canAsk: boolean;
  askedThisRound: boolean;
  busy: boolean;
  log: WitnessEntry[];
}

export interface GameResult {
  winner: 'detectives' | 'culprit';
  culpritCharacterId: string;
  accusedCharacterId: string | null;
  tally: { characterId: string; votes: number; voters: string[] }[];
  truth: string;
  actionsTaken: string[];
  characters: (PublicCharacter & { secret: string; alibi: string; isCulprit: boolean })[];
  evidence: { id: string; name: string; text: string; finder: string | null; revealed: boolean }[];
}

export interface CaseInfo {
  title: string;
  subtitle: string;
  intro: string;
  map: MapData;
}

export interface GameView {
  code: string;
  phase: Phase;
  phaseEndsAt: number | null;
  serverNow: number;
  you: { id: string; nickname: string; isHost: boolean; x: number; y: number; zoneId: string | null };
  players: PlayerInfo[];
  caseInfo: CaseInfo;
  characters: PublicCharacter[];
  myRole: MyRole | null;
  tokens: Token[];
  evidence: EvidenceMarker[];
  myEvidence: EvidenceCard[];
  revealedEvidence: EvidenceCard[];
  rewind: RewindView;
  witness: WitnessView;
  vote: { myVote: string | null; votedCount: number; voterCount: number };
  result: GameResult | null;
}

// ---- 소켓 이벤트 페이로드 ----
export interface Ack {
  ok: boolean;
  error?: string;
  code?: string;
}
