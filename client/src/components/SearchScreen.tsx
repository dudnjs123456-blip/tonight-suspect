import { useCallback, useEffect, useRef, useState } from 'react';
import { findPath, isNear } from '../../../shared/map';
import { send, useGame } from '../context';
import MapView, { MapLegend } from './MapView';
import { EvidenceList, HostButton, PeopleList, RoleCard, Tabs, WitnessLog } from './Panels';
import TopBar from './TopBar';
import { Portrait } from './Avatar';

type Tab = 'role' | 'evidence' | 'witness' | 'people';
const STEP_MS = 130;
const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  W: [0, -1],
  S: [0, 1],
  A: [-1, 0],
  D: [1, 0],
};

export default function SearchScreen() {
  const { view, stream } = useGame();
  const map = view.caseInfo.map;
  const { x, y } = view.you;
  const [tab, setTab] = useState<Tab>('evidence');
  const [target, setTarget] = useState<[number, number] | null>(null);
  const [question, setQuestion] = useState('');
  const lastStep = useRef(0);
  const stuck = useRef(0);
  const lastPos = useRef<[number, number]>([x, y]);

  const move = useCallback((dx: number, dy: number) => {
    lastStep.current = Date.now();
    send('move', { dx, dy });
  }, []);

  // 지도 탭: 목표 칸까지 한 칸씩 자동으로 걷기 (매 칸 서버가 검증)
  useEffect(() => {
    if (!target) return;
    if (lastPos.current[0] === x && lastPos.current[1] === y) stuck.current++;
    else stuck.current = 0;
    lastPos.current = [x, y];
    const path = findPath(map, [x, y], target);
    if (path.length === 0 || stuck.current > 6) {
      setTarget(null);
      return;
    }
    const [nx, ny] = path[0];
    const wait = Math.max(0, STEP_MS - (Date.now() - lastStep.current));
    const t = setTimeout(() => move(nx - x, ny - y), wait);
    return () => clearTimeout(t);
  }, [view, target, x, y, map, move]);

  // 키보드: 방향키 / WASD
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const d = KEYS[e.key];
      if (!d) return;
      e.preventDefault();
      setTarget(null);
      move(...d);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move]);

  // D-pad: 누르고 있으면 계속 이동
  const hold = useRef<ReturnType<typeof setInterval> | null>(null);
  const startHold = (dx: number, dy: number) => {
    setTarget(null);
    move(dx, dy);
    if (hold.current) clearInterval(hold.current);
    hold.current = setInterval(() => move(dx, dy), 180);
  };
  const endHold = () => {
    if (hold.current) clearInterval(hold.current);
    hold.current = null;
  };
  useEffect(() => endHold, []);

  const nearby = view.evidence.filter((e) => e.status === 'unknown' && isNear(map, x, y, e.x, e.y));
  const nearWitness = isNear(map, x, y, view.witness.x, view.witness.y);
  const actions = view.myRole?.culpritActions.filter((a) => a.available) ?? [];
  const myPending = view.witness.log.find((e) => e.mine && !e.done);

  const ask = () => {
    const q = question.trim();
    if (!q) return;
    send('witness:ask', { question: q });
    setQuestion('');
    setTab('witness');
  };

  const dpadBtn = (label: string, dx: number, dy: number, cls: string) => (
    <button
      className={`dpad-btn ${cls}`}
      onPointerDown={(e) => {
        e.preventDefault();
        startHold(dx, dy);
      }}
      onPointerUp={endHold}
      onPointerLeave={endHold}
      onPointerCancel={endHold}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={label}
    >
      {label}
    </button>
  );

  return (
    <div className="screen search">
      <TopBar />
      <div className="map-wrap">
        <MapView view={view} fog onCellTap={(tx, ty) => setTarget([tx, ty])} />
      </div>
      <MapLegend />

      <div className="controls">
        <div className="actions">
          {nearby.map((e) => (
            <button key={e.id} className="btn primary" onClick={() => send('investigate', { evidenceId: e.id })}>
              🔍 조사하기{nearby.length > 1 && <span className="dir"> · {direction(e.x - x, e.y - y)}</span>}
            </button>
          ))}
          {actions.map((a) => (
            <button
              key={a.id}
              className="btn danger"
              onClick={() => {
                if (confirm(`${a.label}: ${a.description}\n\n실행할까요? 되돌릴 수 없어요.`)) send('culprit:action', { actionId: a.id });
              }}
            >
              🩸 {a.label}
            </button>
          ))}
          {nearby.length === 0 && actions.length === 0 && !nearWitness && (
            <p className="muted small">노란 ? 옆으로 가면 조사할 수 있어요. 지도를 탭하면 그 칸으로 걸어가요.</p>
          )}
        </div>
        <div className="dpad">
          {dpadBtn('▲', 0, -1, 'up')}
          {dpadBtn('◀', -1, 0, 'left')}
          {dpadBtn('▶', 1, 0, 'right')}
          {dpadBtn('▼', 0, 1, 'down')}
        </div>
      </div>

      {nearWitness && (
        <div className="card witness-box">
          <div className="witness-head">
            <Portrait avatar={view.witness.avatar} color="#5a1418" size={44} />
            <strong>{view.witness.name}</strong>
          </div>
          {myPending ? (
            <p className="a">
              {stream ?? '…'}
              <span className="caret">▍</span>
            </p>
          ) : view.witness.askedThisRound ? (
            <p className="muted small">이번 수사에서는 이미 질문했어요. 답은 '증언' 탭에 있어요.</p>
          ) : (
            <>
              <p className="muted small">이번 수사에서 딱 한 번 물어볼 수 있어요. 답은 회의 때 모두에게 공개돼요.</p>
              <div className="row">
                <input
                  value={question}
                  maxLength={200}
                  placeholder="예: 9시 40분쯤 복도에서 뭘 봤어?"
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && ask()}
                />
                <button className="btn primary" disabled={!view.witness.canAsk || !question.trim()} onClick={ask}>
                  묻기
                </button>
              </div>
            </>
          )}
        </div>
      )}

      <HostButton label="수사 일찍 끝내기" confirmText="수사를 지금 끝낼까요?" />

      <Tabs<Tab>
        tabs={[
          ['evidence', `내 증거 ${view.myEvidence.length}`],
          ['witness', '증언'],
          ['role', '내 역할'],
          ['people', '인물'],
        ]}
        value={tab}
        onChange={setTab}
      />
      <div className="tab-body">
        {tab === 'role' && <RoleCard />}
        {tab === 'evidence' && (
          <EvidenceList cards={view.myEvidence} empty="아직 찾은 증거가 없어요. 먼저 조사한 사람만 내용을 알 수 있어요." />
        )}
        {tab === 'witness' && <WitnessLog />}
        {tab === 'people' && <PeopleList />}
      </div>
    </div>
  );
}

/** 증거가 여럿 붙어 있을 때 버튼을 구분하는 방향 표시 (이름은 조사 전이라 숨김). */
function direction(dx: number, dy: number): string {
  if (dx === 0 && dy === 0) return '발밑';
  const v = dy < 0 ? '위' : dy > 0 ? '아래' : '';
  const h = dx < 0 ? '왼쪽' : dx > 0 ? '오른쪽' : '';
  return v && h ? `${h} ${v}` : v ? (dy < 0 ? '위쪽' : '아래쪽') : h;
}
