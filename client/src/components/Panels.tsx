import { useState } from 'react';
import type { EvidenceCard, GameView } from '../../../shared/types';
import { send, useGame } from '../context';
import MapView from './MapView';
import { Portrait } from './Avatar';

export function RoleCard({ full = true }: { full?: boolean }) {
  const { view } = useGame();
  const r = view.myRole;
  if (!r) return null;
  return (
    <div className="card role-card" style={{ borderColor: r.color }}>
      <div className="role-head">
        <Portrait avatar={r.avatar} color={r.color} size={64} />
        <div>
          <h2>{r.name}</h2>
          <div className="muted">{r.role}</div>
        </div>
      </div>
      <dl>
        <dt>생김새</dt>
        <dd>{r.look}</dd>
        <dt>모두가 아는 사실</dt>
        <dd>{r.publicFact}</dd>
        {full && (
          <>
            <dt>🔒 나만 아는 비밀</dt>
            <dd className="secret">{r.secret}</dd>
            <dt>내가 주장하는 알리바이</dt>
            <dd>{r.alibi}</dd>
          </>
        )}
      </dl>
      {r.isCulprit && r.culpritBrief && <div className="culprit-brief">🩸 {r.culpritBrief}</div>}
      {r.isCulprit && full && (
        <ul className="culprit-actions">
          {r.culpritActions.map((a) => (
            <li key={a.id} className={a.used ? 'used' : ''}>
              <strong>{a.label}</strong> {a.used ? '(사용함)' : ''}
              <div className="muted small">{a.description}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PeopleList() {
  const { view } = useGame();
  return (
    <ul className="people">
      {view.characters.map((c) => {
        const player = view.players.find((p) => p.characterId === c.id);
        return (
          <li key={c.id} className="card person">
            <Portrait avatar={c.avatar} color={c.color} size={44} />
            <div>
              <div>
                <strong>{c.name}</strong> <span className="muted">· {c.role}</span>
              </div>
              <div className="small">{c.look}</div>
              <div className="small muted">{c.publicFact}</div>
              <div className="small">
                {c.playedBy ? (
                  <>
                    🎭 {c.playedBy}
                    {player && !player.connected && <span className="muted"> (연결 끊김)</span>}
                  </>
                ) : (
                  <span className="muted">NPC: 자기 방에 서 있음</span>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function EvidenceList({ cards, canReveal = false, empty }: { cards: EvidenceCard[]; canReveal?: boolean; empty: string }) {
  if (cards.length === 0) return <p className="muted small">{empty}</p>;
  return (
    <ul className="evidence-list">
      {cards.map((c) => (
        <li key={c.id} className={`card evidence ${c.revealed ? 'revealed' : ''}`}>
          <div className="evidence-head">
            <strong>{c.name}</strong>
            <span className="muted small">발견: {c.finder}</span>
          </div>
          <p>{c.text}</p>
          {c.unlocksTime && <div className="hint small">⏪ {c.unlocksTime} 장면 열쇠</div>}
          {canReveal &&
            (c.revealed ? (
              <span className="badge">회의에 공개됨</span>
            ) : (
              <button className="btn small" onClick={() => send('evidence:reveal', { evidenceId: c.id })}>
                회의에 공개
              </button>
            ))}
        </li>
      ))}
    </ul>
  );
}

export function WitnessLog() {
  const { view, stream } = useGame();
  const log = view.witness.log;
  if (log.length === 0) return <p className="muted small">아직 공개된 증인 진술이 없어요.</p>;
  return (
    <ul className="witness-log">
      {log.map((e, i) => (
        <li key={i} className="card">
          <div className="small muted">
            {e.round}차 수사 · {e.mine ? '내 질문' : e.asker}
          </div>
          <div className="q">Q. {e.question}</div>
          <div className="a">
            {view.witness.name}: {e.done ? e.answer : (stream ?? e.answer)}
            {!e.done && <span className="caret">▍</span>}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** 시간 되감기: 열린 시각을 고르면 지도에 그 시각의 흔적이 표시된다 */
export function RewindMap({ view }: { view: GameView }) {
  const [time, setTime] = useState<string | null>(null);
  const selected = view.rewind.times.find((t) => t.time === time && t.unlocked);
  return (
    <section className="rewind">
      <h3>⏪ {view.rewind.label}</h3>
      <div className="rewind-buttons">
        <button className={`btn small ${!selected ? 'active' : ''}`} onClick={() => setTime(null)}>
          지금
        </button>
        {view.rewind.times.map((t) => (
          <button
            key={t.time}
            className={`btn small ${selected?.time === t.time ? 'active' : ''}`}
            disabled={!t.unlocked}
            onClick={() => setTime(t.time)}
            title={t.unlocked ? '' : t.hint}
          >
            {t.unlocked ? t.time : `🔒 ${t.time}`}
          </button>
        ))}
      </div>
      <MapView view={view} traces={selected?.traces ?? []} />
      <p className="muted small">
        {selected
          ? `밤 ${selected.time}의 얼굴 없는 흔적들. 누구였을지는 여러분이 추리하세요.`
          : view.rewind.times.some((t) => !t.unlocked)
            ? `잠긴 시각: ${view.rewind.times
                .filter((t) => !t.unlocked)
                .map((t) => `${t.time} (${t.hint})`)
                .join(' · ')}`
            : view.rewind.description}
      </p>
    </section>
  );
}

export function HostButton({ label, confirmText }: { label: string; confirmText?: string }) {
  const { view } = useGame();
  if (!view.you.isHost) return null;
  return (
    <button
      className="btn host"
      onClick={() => {
        if (!confirmText || confirm(confirmText)) send('host:advance');
      }}
    >
      👑 {label}
    </button>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: [T, string][]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="tabs">
      {tabs.map(([id, label]) => (
        <button key={id} className={value === id ? 'active' : ''} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}
