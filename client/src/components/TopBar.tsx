import { PHASE_LABEL } from '../../../shared/types';
import { useCountdown, useGame } from '../context';

export default function TopBar() {
  const { view, clockOffset, leave } = useGame();
  const left = useCountdown(view.phaseEndsAt, clockOffset);
  const mmss = left === null ? '' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;

  return (
    <header className="topbar">
      <div>
        <div className="phase">{PHASE_LABEL[view.phase]}</div>
        <div className="muted small">
          방 {view.code} · {view.myRole ? `${view.myRole.name}(${view.you.nickname})` : view.you.nickname}
        </div>
      </div>
      <div className="topbar-right">
        {mmss && <div className={`timer ${left !== null && left <= 20 ? 'urgent' : ''}`}>{mmss}</div>}
        <button
          className="btn tiny ghost"
          onClick={() => {
            if (confirm('방에서 나갈까요? 같은 코드와 닉네임으로 다시 들어올 수 있어요.')) leave();
          }}
        >
          나가기
        </button>
      </div>
    </header>
  );
}
