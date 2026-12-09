import { send, useGame } from '../context';
import { HostButton, PeopleList, RoleCard } from './Panels';
import TopBar from './TopBar';

export default function RoleScreen() {
  const { view } = useGame();
  const me = view.players.find((p) => p.id === view.you.id);
  const waiting = view.players.filter((p) => p.connected && !p.ready).map((p) => p.nickname);

  return (
    <div className="screen">
      <TopBar />
      <p className="intro">{view.caseInfo.intro}</p>
      <h3>당신의 역할</h3>
      <RoleCard />
      <p className="muted small">
        비밀과 범인 여부는 당신 화면에만 보입니다. 다른 사람에게 화면을 보여 주지 마세요.
      </p>
      {me?.ready ? (
        <p className="center muted">다른 사람을 기다리는 중… {waiting.length > 0 && `(${waiting.join(', ')})`}</p>
      ) : (
        <button className="btn primary big" onClick={() => send('role:ready')}>
          확인했어요, 수사 시작
        </button>
      )}
      <HostButton label="모두 기다리지 않고 바로 수사 시작" />
      <h3>이 밤의 인물들</h3>
      <PeopleList />
    </div>
  );
}
