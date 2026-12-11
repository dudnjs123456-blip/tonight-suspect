import { send, useGame } from '../context';
import { CaseFile } from './MeetingScreen';
import { HostButton, RewindMap } from './Panels';
import TopBar from './TopBar';
import { Portrait } from './Avatar';

export default function VoteScreen() {
  const { view } = useGame();
  const { myVote, votedCount, voterCount } = view.vote;

  return (
    <div className="screen">
      <TopBar />
      <h3>범인은 누구인가</h3>
      <p className="muted small">
        한 사람당 한 표. 마감 전까지 바꿀 수 있어요. 가장 많은 표를 받은 사람이 범인이면 탐정단 승리, 아니면(동점 포함)
        범인 승리.
      </p>
      <ul className="vote-list">
        {view.characters.map((c) => (
          <li key={c.id}>
            <button
              className={`card vote-card ${myVote === c.id ? 'selected' : ''}`}
              onClick={() => send('vote', { characterId: c.id })}
            >
              <Portrait avatar={c.avatar} color={c.color} size={56} />
              <span>
                <strong>{c.name}</strong>
                <span className="muted small"> · {c.role}</span>
                <span className="small muted block">{c.playedBy ? `🎭 ${c.playedBy}` : 'NPC'}</span>
              </span>
              {myVote === c.id && <span className="badge">내 지목</span>}
            </button>
          </li>
        ))}
      </ul>
      <p className="center">
        투표 {votedCount}/{voterCount}명 완료
      </p>
      <HostButton label="투표 마감하고 진상 공개" confirmText="투표를 마감할까요?" />
      <RewindMap view={view} />
      <CaseFile />
    </div>
  );
}
