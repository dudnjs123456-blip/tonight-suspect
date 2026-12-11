import type { Server } from 'socket.io';
import type {
  CulpritActionView,
  EvidenceCard,
  EvidenceMarker,
  GameResult,
  GameView,
  MyRole,
  Phase,
  PublicCharacter,
  Token,
  WitnessEntry,
} from '../../shared/types';
import { canStep, isNear, zoneAt } from '../../shared/map';
import type { CaseCharacter, CaseData, CaseEvidence } from './caseTypes';
import { askWitness } from './witness';

export const MAX_PLAYERS = 4;
const PHASES: Phase[] = ['lobby', 'role', 'search1', 'meeting1', 'search2', 'vote', 'end'];
const MOVE_INTERVAL_MS = 90;

export interface Player {
  id: string;
  nickname: string;
  socketId: string | null;
  characterId: string | null;
  ready: boolean;
  vote: string | null;
  x: number;
  y: number;
  lastMoveAt: number;
  askedRounds: Set<number>;
  witnessBusy: boolean;
}

interface Found {
  finderId: string;
  name: string;
  text: string;
  revealed: boolean;
}

interface WitnessRecord {
  askerId: string;
  asker: string;
  question: string;
  answer: string;
  round: 1 | 2;
  done: boolean;
}

/** 실패하면 사용자에게 보여 줄 메시지, 성공하면 undefined */
type Result = string | undefined;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class Room {
  players: Player[] = [];
  hostId = '';
  phase: Phase = 'lobby';
  phaseEndsAt: number | null = null;
  emptySince: number | null = null;

  private timer: NodeJS.Timeout | null = null;
  private found = new Map<string, Found>();
  private spawned = new Set<string>();
  private replaced = new Set<string>();
  private usedActions = new Map<string, number>(); // actionId → round
  private witnessLog: WitnessRecord[] = [];
  private result: GameResult | null = null;
  /** restart 후에도 진행 중이던 증인 스트림이 새 게임을 건드리지 않게 하는 세대 번호 */
  private generation = 0;

  constructor(
    public readonly code: string,
    private readonly io: Server,
    private readonly data: CaseData,
  ) {}

  // ---------- 조회 도우미 ----------
  get connectedPlayers() {
    return this.players.filter((p) => p.socketId);
  }
  private phaseIndex(ph: Phase = this.phase) {
    return PHASES.indexOf(ph);
  }
  private get round(): 1 | 2 {
    return this.phaseIndex() >= this.phaseIndex('search2') ? 2 : 1;
  }
  private get isSearch() {
    return this.phase === 'search1' || this.phase === 'search2';
  }
  private char(id: string): CaseCharacter {
    return this.data.characters.find((c) => c.id === id)!;
  }
  private evidence(id: string): CaseEvidence | undefined {
    return this.data.evidence.find((e) => e.id === id);
  }
  private isCulprit(p: Player) {
    return !!p.characterId && this.char(p.characterId).isCulprit;
  }
  private evidenceOnMap(e: CaseEvidence): e is CaseEvidence & { pos: [number, number] } {
    return !!e.pos && (!e.hidden || this.spawned.has(e.id));
  }
  player(id: string) {
    return this.players.find((p) => p.id === id);
  }

  // ---------- 접속 ----------
  addPlayer(id: string, nickname: string, socketId: string): Result {
    if (this.phase !== 'lobby') return '이미 게임이 진행 중이에요. 같은 닉네임으로만 다시 들어올 수 있어요.';
    if (this.players.length >= MAX_PLAYERS) return '방이 가득 찼어요 (최대 4명).';
    this.players.push({
      id,
      nickname,
      socketId,
      characterId: null,
      ready: false,
      vote: null,
      x: 0,
      y: 0,
      lastMoveAt: 0,
      askedRounds: new Set(),
      witnessBusy: false,
    });
    if (!this.hostId || !this.player(this.hostId)?.socketId) this.hostId = id;
    this.emptySince = null;
    return undefined;
  }

  attach(p: Player, socketId: string) {
    p.socketId = socketId;
    this.emptySince = null;
    if (!this.player(this.hostId)?.socketId) this.hostId = p.id;
  }

  detach(p: Player) {
    p.socketId = null;
    if (this.phase === 'lobby') this.players = this.players.filter((q) => q.id !== p.id);
    if (this.hostId === p.id || !this.player(this.hostId)) {
      this.hostId = this.connectedPlayers[0]?.id ?? this.players[0]?.id ?? '';
    }
    if (this.connectedPlayers.length === 0) this.emptySince = Date.now();
    this.checkAutoAdvance();
  }

  // ---------- 진행 ----------
  start(by: Player): Result {
    if (by.id !== this.hostId) return '방장만 시작할 수 있어요.';
    if (this.phase !== 'lobby') return '이미 시작했어요.';
    const humans = shuffle(this.players);
    if (humans.length === 0) return '플레이어가 없어요.';
    const culprit = this.data.characters.find((c) => c.isCulprit)!;
    const others = shuffle(this.data.characters.filter((c) => !c.isCulprit));
    // 범인 캐릭터는 반드시 사람에게
    humans.forEach((p, i) => {
      const c = i === 0 ? culprit : others[i - 1];
      p.characterId = c.id;
      [p.x, p.y] = c.start;
      p.ready = false;
      p.vote = null;
      p.askedRounds = new Set();
    });
    this.setPhase('role');
    return undefined;
  }

  ready(p: Player): Result {
    if (this.phase !== 'role') return undefined;
    p.ready = true;
    this.checkAutoAdvance();
    return undefined;
  }

  hostAdvance(by: Player): Result {
    if (by.id !== this.hostId) return '방장만 할 수 있어요.';
    if (this.phase === 'lobby' || this.phase === 'end') return undefined;
    this.advance();
    return undefined;
  }

  restart(by: Player): Result {
    if (by.id !== this.hostId) return '방장만 할 수 있어요.';
    if (this.phase !== 'end') return undefined;
    this.generation++;
    this.players = this.players.filter((p) => p.socketId);
    for (const p of this.players) {
      p.characterId = null;
      p.ready = false;
      p.vote = null;
      p.askedRounds = new Set();
      p.witnessBusy = false;
    }
    this.found.clear();
    this.spawned.clear();
    this.replaced.clear();
    this.usedActions.clear();
    this.witnessLog = [];
    this.result = null;
    this.setPhase('lobby');
    return undefined;
  }

  private advance() {
    const next = PHASES[this.phaseIndex() + 1];
    if (!next) return;
    if (next === 'end') this.finish();
    else this.setPhase(next);
  }

  private setPhase(phase: Phase) {
    this.phase = phase;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const secs =
      phase === 'search1' || phase === 'search2'
        ? this.data.timing.searchSeconds
        : phase === 'meeting1'
          ? this.data.timing.meetingSeconds
          : 0;
    this.phaseEndsAt = secs ? Date.now() + secs * 1000 : null;
    if (secs) {
      this.timer = setTimeout(() => {
        if (this.phase === phase) {
          this.advance();
          this.broadcast();
        }
      }, secs * 1000);
    }
  }

  private checkAutoAdvance() {
    const active = this.connectedPlayers;
    if (active.length === 0) return;
    if (this.phase === 'role' && active.every((p) => p.ready)) this.setPhase('search1');
    if (this.phase === 'vote' && active.every((p) => p.vote)) this.finish();
  }

  // ---------- 수사 ----------
  move(p: Player, dx: number, dy: number): Result {
    if (!this.isSearch) return '지금은 움직일 수 없어요.';
    if (Math.abs(dx) + Math.abs(dy) !== 1) return undefined;
    const now = Date.now();
    if (now - p.lastMoveAt < MOVE_INTERVAL_MS) return undefined;
    const nx = p.x + dx;
    const ny = p.y + dy;
    if (!canStep(this.data.map, p.x, p.y, nx, ny)) return undefined; // 벽: 조용히 무시
    p.x = nx;
    p.y = ny;
    p.lastMoveAt = now;
    return undefined;
  }

  investigate(p: Player, evidenceId: string): { error?: string; card?: EvidenceCard } {
    if (!this.isSearch) return { error: '수사 시간에만 조사할 수 있어요.' };
    const e = this.evidence(evidenceId);
    if (!e || !this.evidenceOnMap(e)) return { error: '그런 단서는 없어요.' };
    if (this.found.has(e.id)) return { error: '누군가 이미 조사해 갔어요.' };
    if (!isNear(this.data.map, p.x, p.y, e.pos[0], e.pos[1])) return { error: '더 가까이 가야 해요.' };
    const swapped = this.replaced.has(e.id);
    const f: Found = {
      finderId: p.id,
      name: swapped ? (e.altName ?? e.name) : e.name,
      text: swapped ? (e.altText ?? e.text) : e.text,
      revealed: false,
    };
    this.found.set(e.id, f);
    return { card: this.card(e.id, f) };
  }

  culpritAction(p: Player, actionId: string): Result {
    const a = this.data.culpritActions.find((x) => x.id === actionId);
    if (!a || !this.isCulprit(p)) return '할 수 없는 행동이에요.';
    if (!this.actionAvailable(p, actionId)) return '지금 여기서는 할 수 없어요.';
    this.usedActions.set(a.id, this.round);
    if (a.type === 'replaceEvidence') this.replaced.add(a.evidenceId);
    else this.spawned.add(a.evidenceId);
    return undefined;
  }

  private actionAvailable(p: Player, actionId: string): boolean {
    const a = this.data.culpritActions.find((x) => x.id === actionId);
    if (!a || !this.isSearch || !this.isCulprit(p) || this.usedActions.has(a.id)) return false;
    if (a.requireZone && zoneAt(this.data.map, p.x, p.y)?.id !== a.requireZone) return false;
    if (a.requireNear) {
      const t = this.evidence(a.requireNear);
      if (!t || !this.evidenceOnMap(t) || !isNear(this.data.map, p.x, p.y, t.pos[0], t.pos[1])) return false;
    }
    if (a.requireUnfound && this.found.has(a.evidenceId)) return false;
    return true;
  }

  private canAskWitness(p: Player): boolean {
    const [wx, wy] = this.data.witness.pos;
    return (
      this.isSearch &&
      !p.askedRounds.has(this.round) &&
      !p.witnessBusy &&
      isNear(this.data.map, p.x, p.y, wx, wy)
    );
  }

  askWitness(p: Player, rawQuestion: string): Result {
    const question = String(rawQuestion ?? '').trim().slice(0, 200);
    if (!question) return '질문을 입력해 주세요.';
    if (!this.isSearch) return '수사 시간에만 질문할 수 있어요.';
    if (p.askedRounds.has(this.round)) return '이번 수사에서는 이미 질문했어요.';
    if (!this.canAskWitness(p)) return '증인 옆으로 가야 해요.';

    const round = this.round;
    const gen = this.generation;
    p.askedRounds.add(round);
    p.witnessBusy = true;
    const rec: WitnessRecord = { askerId: p.id, asker: p.nickname, question, answer: '', round, done: false };
    this.witnessLog.push(rec);

    // 첫 질문자에게 증인 진술 메모
    const rewardId = this.data.witness.rewardEvidence;
    const reward = rewardId ? this.evidence(rewardId) : undefined;
    let rewardCard: EvidenceCard | null = null;
    if (reward && !this.found.has(reward.id)) {
      const f: Found = { finderId: p.id, name: reward.name, text: reward.text, revealed: false };
      this.found.set(reward.id, f);
      rewardCard = this.card(reward.id, f);
    }

    const emitToAsker = (ev: string, payload: unknown) => {
      if (gen === this.generation && p.socketId) this.io.to(p.socketId).emit(ev, payload);
    };

    void askWitness(this.data.witness, question, (delta) => {
      rec.answer += delta;
      emitToAsker('witness:stream', { delta });
    })
      .catch((err) => console.error('[witness] 예외', err))
      .finally(() => {
        rec.done = true;
        p.witnessBusy = false;
        if (rewardCard) emitToAsker('evidence:found', rewardCard);
        emitToAsker('witness:done', {});
        if (gen === this.generation) this.broadcast();
      });
    return undefined;
  }

  // ---------- 회의 ----------
  reveal(p: Player, evidenceId: string): Result {
    if (this.phase !== 'meeting1' && this.phase !== 'vote') return '회의 시간에만 공개할 수 있어요.';
    const f = this.found.get(evidenceId);
    if (!f || f.finderId !== p.id) return '당신이 찾은 증거가 아니에요.';
    f.revealed = true;
    return undefined;
  }

  vote(p: Player, characterId: string): Result {
    if (this.phase !== 'vote') return '지금은 투표 시간이 아니에요.';
    if (!this.data.characters.some((c) => c.id === characterId)) return '잘못된 대상이에요.';
    p.vote = characterId;
    this.checkAutoAdvance();
    return undefined;
  }

  private finish() {
    const counts = new Map<string, string[]>();
    for (const p of this.players) {
      if (!p.vote) continue;
      counts.set(p.vote, [...(counts.get(p.vote) ?? []), p.nickname]);
    }
    const tally = this.data.characters
      .map((c) => ({ characterId: c.id, votes: counts.get(c.id)?.length ?? 0, voters: counts.get(c.id) ?? [] }))
      .sort((a, b) => b.votes - a.votes);
    const top = tally[0];
    const unique = top && top.votes > 0 && tally.filter((t) => t.votes === top.votes).length === 1;
    const accused = unique ? top.characterId : null;
    const culprit = this.data.characters.find((c) => c.isCulprit)!;
    this.result = {
      winner: accused === culprit.id ? 'detectives' : 'culprit',
      culpritCharacterId: culprit.id,
      accusedCharacterId: accused,
      tally,
      truth: this.data.truth,
      actionsTaken: this.data.culpritActions
        .filter((a) => this.usedActions.has(a.id))
        .map((a) => `${a.revealText} (${this.usedActions.get(a.id)}차 수사 중)`),
      characters: this.data.characters.map((c) => ({
        ...this.publicChar(c),
        secret: c.secret,
        alibi: c.alibi,
        isCulprit: c.isCulprit,
      })),
      evidence: this.data.evidence
        .filter((e) => !e.hidden || this.spawned.has(e.id))
        .map((e) => {
          const f = this.found.get(e.id);
          return {
            id: e.id,
            name: f?.name ?? e.name,
            text: f?.text ?? (this.replaced.has(e.id) ? (e.altText ?? e.text) : e.text),
            finder: f ? (this.player(f.finderId)?.nickname ?? '?') : null,
            revealed: !!f?.revealed,
          };
        }),
    };
    this.setPhase('end');
  }

  // ---------- 플레이어별 view ----------
  private publicChar(c: CaseCharacter): PublicCharacter {
    const owner = this.players.find((p) => p.characterId === c.id);
    return {
      id: c.id,
      name: c.name,
      role: c.role,
      avatar: c.avatar,
      look: c.look,
      publicFact: c.publicFact,
      color: c.color,
      playedBy: owner?.nickname ?? null,
    };
  }

  private card(id: string, f: Found): EvidenceCard {
    return {
      id,
      name: f.name,
      text: f.text,
      revealed: f.revealed,
      finder: this.player(f.finderId)?.nickname ?? '?',
      unlocksTime: this.data.rewind.times.find((t) => t.unlockedBy === id)?.time ?? null,
    };
  }

  buildView(p: Player): GameView {
    const d = this.data;
    const inGame = this.phase !== 'lobby';
    const myZone = zoneAt(d.map, p.x, p.y);

    // 시야: 같은 구역의 사람만. NPC 캐릭터는 자기 방에 가만히 서 있으므로 항상 보임.
    const tokens: Token[] = [];
    if (inGame) {
      for (const c of d.characters) {
        const owner = this.players.find((q) => q.characterId === c.id);
        if (!owner) {
          if (this.phase !== 'role') tokens.push({ characterId: c.id, x: c.start[0], y: c.start[1], isNpc: true });
          continue;
        }
        const visible =
          owner.id === p.id ||
          this.phase === 'end' ||
          (this.phase !== 'role' && zoneAt(d.map, owner.x, owner.y)?.id === myZone?.id);
        if (visible) tokens.push({ characterId: c.id, x: owner.x, y: owner.y, isNpc: false });
      }
    }

    const markers: EvidenceMarker[] = [];
    if (inGame && this.phase !== 'role') {
      for (const e of d.evidence) {
        if (!this.evidenceOnMap(e)) continue;
        const f = this.found.get(e.id);
        const status = !f ? 'unknown' : f.revealed ? 'revealed' : f.finderId === p.id ? 'mine' : 'taken';
        const showName = status === 'mine' || status === 'revealed' || this.phase === 'end';
        markers.push({ id: e.id, x: e.pos[0], y: e.pos[1], status, name: showName ? (f?.name ?? e.name) : null });
      }
    }

    const myEvidence: EvidenceCard[] = [];
    const revealedEvidence: EvidenceCard[] = [];
    for (const [id, f] of this.found) {
      if (f.finderId === p.id) myEvidence.push(this.card(id, f));
      if (f.revealed) revealedEvidence.push(this.card(id, f));
    }

    let myRole: MyRole | null = null;
    if (p.characterId) {
      const c = this.char(p.characterId);
      const actions: CulpritActionView[] = c.isCulprit
        ? d.culpritActions.map((a) => ({
            id: a.id,
            label: a.label,
            description: a.description,
            used: this.usedActions.has(a.id),
            available: this.actionAvailable(p, a.id),
          }))
        : [];
      myRole = {
        characterId: c.id,
        name: c.name,
        role: c.role,
        look: c.look,
        publicFact: c.publicFact,
        secret: c.secret,
        alibi: c.alibi,
        color: c.color,
        avatar: c.avatar,
        isCulprit: c.isCulprit,
        culpritBrief: c.isCulprit ? (c.culpritBrief ?? null) : null,
        culpritActions: actions,
      };
    }

    // 증인 기록: 내 것은 항상, 남의 1차 기록은 회의부터, 2차 기록은 투표부터 공개
    const pi = this.phaseIndex();
    const log: WitnessEntry[] = this.witnessLog
      .filter(
        (r) =>
          r.askerId === p.id ||
          (r.done && r.round === 1 && pi >= this.phaseIndex('meeting1')) ||
          (r.done && r.round === 2 && pi >= this.phaseIndex('vote')),
      )
      .map((r) => ({
        asker: r.asker,
        question: r.question,
        answer: r.answer,
        round: r.round,
        done: r.done,
        mine: r.askerId === p.id,
      }));

    const voters = this.connectedPlayers.filter((q) => q.characterId);

    return {
      code: this.code,
      phase: this.phase,
      phaseEndsAt: this.phaseEndsAt,
      serverNow: Date.now(),
      you: { id: p.id, nickname: p.nickname, isHost: p.id === this.hostId, x: p.x, y: p.y, zoneId: myZone?.id ?? null },
      players: this.players.map((q) => ({
        id: q.id,
        nickname: q.nickname,
        connected: !!q.socketId,
        isHost: q.id === this.hostId,
        characterId: q.characterId,
        ready: q.ready,
        voted: !!q.vote,
      })),
      caseInfo: { title: d.title, subtitle: d.subtitle, intro: d.intro, map: d.map },
      characters: inGame ? d.characters.map((c) => this.publicChar(c)) : [],
      myRole,
      tokens,
      evidence: markers,
      myEvidence,
      revealedEvidence,
      rewind: {
        label: d.rewind.label,
        description: d.rewind.description,
        times: d.rewind.times.map((t) => {
          const unlocked = !!this.found.get(t.unlockedBy)?.revealed || this.phase === 'end';
          return {
            time: t.time,
            unlocked,
            hint: t.hint,
            traces: unlocked ? t.traces.map((tr) => ({ x: tr.pos[0], y: tr.pos[1], label: tr.label })) : [],
          };
        }),
      },
      witness: {
        name: d.witness.name,
        avatar: d.witness.avatar,
        x: d.witness.pos[0],
        y: d.witness.pos[1],
        canAsk: this.canAskWitness(p),
        askedThisRound: p.askedRounds.has(this.round),
        busy: p.witnessBusy,
        log,
      },
      vote: {
        myVote: p.vote,
        votedCount: voters.filter((q) => q.vote).length,
        voterCount: voters.length,
      },
      result: this.phase === 'end' ? this.result : null,
    };
  }

  broadcast() {
    for (const p of this.players) {
      if (p.socketId) this.io.to(p.socketId).emit('view', this.buildView(p));
    }
  }

  dispose() {
    if (this.timer) clearTimeout(this.timer);
    this.generation++;
  }
}
