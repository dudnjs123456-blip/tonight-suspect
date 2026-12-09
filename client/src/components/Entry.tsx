import { useState } from 'react';
import type { Ack } from '../../../shared/types';
import { useGame } from '../context';
import { lastNickname, rememberNickname, saveSession, socket } from '../socket';

export default function Entry() {
  const { toast } = useGame();
  const [nickname, setNickname] = useState(lastNickname);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const done = (nick: string) => (a: Ack) => {
    setBusy(false);
    if (!a.ok || !a.code) return toast(a.error ?? '실패했어요.');
    rememberNickname(nick);
    saveSession({ code: a.code, nickname: nick });
  };

  const create = () => {
    const nick = nickname.trim();
    if (!nick) return toast('닉네임을 입력해 주세요.');
    setBusy(true);
    socket.emit('room:create', { nickname: nick }, done(nick));
  };

  const join = () => {
    const nick = nickname.trim();
    if (!nick) return toast('닉네임을 입력해 주세요.');
    if (!/^\d{4}$/.test(code)) return toast('방 코드는 숫자 4자리예요.');
    setBusy(true);
    socket.emit('room:join', { code, nickname: nick }, done(nick));
  };

  return (
    <div className="screen entry">
      <div className="title-block">
        <div className="eyebrow">청운호텔 3층 특실 살인 사건</div>
        <h1>오늘 밤의 용의자</h1>
        <p className="muted">말빨이 아니라 증거로 잡는다. 3~4명이 함께하는 실시간 추리 게임.</p>
      </div>

      <label className="field">
        <span>닉네임</span>
        <input
          value={nickname}
          maxLength={10}
          placeholder="예: 셜록"
          onChange={(e) => setNickname(e.target.value)}
          autoComplete="off"
        />
      </label>

      <button className="btn primary big" disabled={busy} onClick={create}>
        방 만들기
      </button>

      <div className="divider">
        <span>또는</span>
      </div>

      <div className="row">
        <input
          className="code-input"
          value={code}
          inputMode="numeric"
          maxLength={4}
          placeholder="방 코드 4자리"
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => e.key === 'Enter' && join()}
        />
        <button className="btn" disabled={busy} onClick={join}>
          코드로 입장
        </button>
      </div>
      <p className="muted small">게임 중에 나갔다면 같은 방 코드와 닉네임으로 들어오면 자리가 복구돼요.</p>
    </div>
  );
}
