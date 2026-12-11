import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AvatarSpec, MapData } from '../../shared/types';
import { zoneAt } from '../../shared/map';

// server/cases/*.json 의 형식. 나중에 AI가 이 형식으로 새 사건을 만든다.

type Pos = [number, number];

export interface CaseCharacter {
  id: string;
  name: string;
  role: string;
  look: string;
  publicFact: string;
  secret: string;
  alibi: string;
  color: string;
  avatar?: AvatarSpec;
  start: Pos;
  isCulprit: boolean;
  culpritBrief?: string;
}

export interface CaseEvidence {
  id: string;
  name: string;
  /** 지도 위 위치. 증인 보상처럼 위치가 없는 증거는 생략 */
  pos?: Pos;
  text: string;
  /** 범인 행동(replaceEvidence)으로 바뀐 뒤 보이는 이름/내용 */
  altName?: string;
  altText?: string;
  /** 처음엔 지도에 없고 범인 행동(spawnEvidence)으로 생기는 증거 */
  hidden?: boolean;
  /** 증인에게 처음 질문한 사람이 얻는 증거 */
  fromWitness?: boolean;
}

export interface CaseCulpritAction {
  id: string;
  label: string;
  description: string;
  type: 'replaceEvidence' | 'spawnEvidence';
  evidenceId: string;
  requireNear?: string;
  requireZone?: string;
  requireUnfound?: boolean;
  revealText: string;
}

export interface CaseWitness {
  name: string;
  avatar?: AvatarSpec;
  pos: Pos;
  personality: string;
  knows: string[];
  rewardEvidence?: string;
  fallback: { keywords: string[]; answer: string }[];
  fallbackDefault: string;
}

export interface CaseRewindTime {
  time: string;
  unlockedBy: string;
  hint: string;
  traces: { pos: Pos; label: string }[];
}

export interface CaseData {
  id: string;
  title: string;
  subtitle: string;
  intro: string;
  timing: { searchSeconds: number; meetingSeconds: number };
  map: MapData;
  characters: CaseCharacter[];
  evidence: CaseEvidence[];
  culpritActions: CaseCulpritAction[];
  witness: CaseWitness;
  rewind: { label: string; description: string; times: CaseRewindTime[] };
  truth: string;
}

const casesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../cases');

/** 사건 JSON을 읽고, AI가 만든 사건이 들어와도 게임이 깨지지 않도록 기본 검증을 한다 */
export function loadCase(id: string): CaseData {
  const data = JSON.parse(fs.readFileSync(path.join(casesDir, `${id}.json`), 'utf8')) as CaseData;
  const problems: string[] = [];
  const evIds = new Set(data.evidence.map((e) => e.id));
  const onMap = (p: Pos, what: string) => {
    if (!zoneAt(data.map, p[0], p[1])) problems.push(`${what} 위치 ${p} 가 어느 구역에도 속하지 않음`);
  };
  if (data.characters.filter((c) => c.isCulprit).length !== 1) problems.push('범인 캐릭터는 정확히 1명이어야 함');
  data.characters.forEach((c) => onMap(c.start, `캐릭터 ${c.id}`));
  data.evidence.forEach((e) => {
    if (e.pos) onMap(e.pos, `증거 ${e.id}`);
    else if (!e.fromWitness) problems.push(`증거 ${e.id} 에 pos가 없음`);
  });
  data.culpritActions.forEach((a) => {
    if (!evIds.has(a.evidenceId)) problems.push(`범인 행동 ${a.id} 의 evidenceId ${a.evidenceId} 없음`);
  });
  data.rewind.times.forEach((t) => {
    if (!evIds.has(t.unlockedBy)) problems.push(`되감기 ${t.time} 의 unlockedBy ${t.unlockedBy} 없음`);
    t.traces.forEach((tr) => onMap(tr.pos, `되감기 ${t.time} 흔적`));
  });
  onMap(data.witness.pos, '증인');
  if (data.witness.rewardEvidence && !evIds.has(data.witness.rewardEvidence)) problems.push('증인 보상 증거 없음');
  if (problems.length) throw new Error(`사건 ${id} 데이터 오류:\n- ${problems.join('\n- ')}`);
  return data;
}
