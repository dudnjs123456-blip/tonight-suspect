import { send, useGame } from '../context';
import TopBar from './TopBar';
import { Portrait } from './Avatar';

export default function EndScreen() {
  const { view } = useGame();
  const r = view.result;
  if (!r) return null;
  const byId = Object.fromEntries(r.characters.map((c) => [c.id, c]));
  const culprit = byId[r.culpritCharacterId];
  const accused = r.accusedCharacterId ? byId[r.accusedCharacterId] : null;
  const amCulprit = view.myRole?.isCulprit;
  const iWon = (r.winner === 'culprit') === !!amCulprit;

  return (
    <div className="screen end">
      <TopBar />
      <div className={`banner ${r.winner}`}>
        <div className="eyebrow">{iWon ? '승리' : '패배'}</div>
        <h1>{r.winner === 'detectives' ? '탐정단 승리' : '범인 승리'}</h1>
        <p>
          {accused ? `지목된 사람: ${accused.name}` : '지목이 갈렸다 (최다 득표 동점 또는 무투표)'}
          <br />
          진범: <strong>{culprit.name}</strong>
          {culprit.playedBy ? ` (${culprit.playedBy})` : ''}
        </p>
      </div>

      <h3>진상</h3>
      <p className="intro">{r.truth}</p>

      <h3>범인이 몰래 한 공작</h3>
      {r.actionsTaken.length ? (
        <ul className="plain">
          {r.actionsTaken.map((a) => (
            <li key={a}>🩸 {a}</li>
          ))}
        </ul>
      ) : (
        <p className="muted small">범인은 증거를 조작하지 않았다.</p>
      )}

      <h3>투표 결과</h3>
      <ul className="plain">
        {r.tally.map((t) => (
          <li key={t.characterId}>
            {byId[t.characterId].name}: {t.votes}표 {t.voters.length > 0 && <span className="muted">({t.voters.join(', ')})</span>}
          </li>
        ))}
      </ul>

      <h3>모두의 비밀</h3>
      <ul className="people">
        {r.characters.map((c) => (
          <li key={c.id} className={`card person ${c.isCulprit ? 'culprit' : ''}`}>
            <Portrait avatar={c.avatar} color={c.color} size={44} />
            <div>
              <strong>{c.name}</strong> <span className="muted small">{c.playedBy ? `🎭 ${c.playedBy}` : 'NPC'}</span>
              {c.isCulprit && <span className="badge danger">범인</span>}
              <div className="small">🔒 {c.secret}</div>
              <div className="small muted">알리바이: {c.alibi}</div>
            </div>
          </li>
        ))}
      </ul>

      <h3>모든 증거</h3>
      <ul className="evidence-list">
        {r.evidence.map((e) => (
          <li key={e.id} className={`card evidence ${e.revealed ? 'revealed' : ''}`}>
            <div className="evidence-head">
              <strong>{e.name}</strong>
              <span className="muted small">
                {e.finder ? `${e.finder} 발견${e.revealed ? ' · 공개' : ' · 끝까지 숨김'}` : '아무도 못 찾음'}
              </span>
            </div>
            <p>{e.text}</p>
          </li>
        ))}
      </ul>

      {view.you.isHost ? (
        <button className="btn primary big" onClick={() => send('game:restart')}>
          같은 멤버로 다시 하기
        </button>
      ) : (
        <p className="center muted">방장이 다시 시작하길 기다리는 중…</p>
      )}
    </div>
  );
}
