import { send, useGame } from '../context';

export default function Lobby() {
  const { view, leave } = useGame();
  const isHost = view.you.isHost;

  return (
    <div className="screen lobby">
      <div className="title-block">
        <div className="eyebrow">{view.caseInfo.subtitle}</div>
        <h1>{view.caseInfo.title}</h1>
      </div>

      <div className="room-code">
        <span className="muted small">방 코드</span>
        <strong>{view.code}</strong>
        <span className="muted small">친구에게 이 숫자를 알려 주세요</span>
      </div>

      <p className="intro">{view.caseInfo.intro}</p>

      <h3>탐정단 ({view.players.length}/4)</h3>
      <ul className="player-list">
        {view.players.map((p) => (
          <li key={p.id}>
            <span>{p.nickname}</span>
            {p.isHost && <span className="badge">방장</span>}
            {p.id === view.you.id && <span className="badge ghost">나</span>}
          </li>
        ))}
      </ul>

      {isHost ? (
        <button className="btn primary big" onClick={() => send('game:start')}>
          사건 시작 ({view.players.length}명)
        </button>
      ) : (
        <p className="center muted">방장이 시작하길 기다리는 중…</p>
      )}
      <p className="muted small">사람이 4명보다 적으면 남는 인물은 자기 방에 서 있는 NPC가 됩니다. 1명부터 시작할 수 있어요.</p>
      <button className="btn ghost" onClick={leave}>
        나가기
      </button>
    </div>
  );
}
