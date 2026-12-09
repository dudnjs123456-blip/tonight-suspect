import { useCallback, useEffect, useRef, useState } from 'react';
import type { Ack, EvidenceCard, GameView } from '../../shared/types';
import { loadSession, saveSession, socket } from './socket';
import { GameContext } from './context';
import Entry from './components/Entry';
import Lobby from './components/Lobby';
import RoleScreen from './components/RoleScreen';
import SearchScreen from './components/SearchScreen';
import MeetingScreen from './components/MeetingScreen';
import VoteScreen from './components/VoteScreen';
import EndScreen from './components/EndScreen';

interface Toast {
  id: number;
  message: string;
}

export default function App() {
  const [view, setView] = useState<GameView | null>(null);
  const [connected, setConnected] = useState(socket.connected);
  const [rejoining, setRejoining] = useState(!!loadSession());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [found, setFound] = useState<EvidenceCard | null>(null);
  const [stream, setStream] = useState<string | null>(null);
  const clockOffset = useRef(0);

  const toast = useCallback((message: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);

  useEffect(() => {
    const onConnect = () => {
      setConnected(true);
      const s = loadSession();
      if (!s) return setRejoining(false);
      // 새로고침/재접속: 같은 방 코드 + 닉네임으로 자리 복구
      socket.emit('room:join', s, (a: Ack) => {
        setRejoining(false);
        if (!a.ok) {
          saveSession(null);
          setView(null);
          toast(a.error ?? '다시 들어가지 못했어요.');
        }
      });
    };
    const onDisconnect = () => setConnected(false);
    const onView = (v: GameView) => {
      clockOffset.current = v.serverNow - Date.now();
      setView(v);
    };
    const onToast = ({ message }: { message: string }) => toast(message);
    const onFound = (card: EvidenceCard) => setFound(card);
    const onStream = ({ delta }: { delta: string }) => setStream((s) => (s ?? '') + delta);
    const onStreamDone = () => setStream(null);
    const onReplaced = () => {
      saveSession(null);
      setView(null);
      toast('다른 기기에서 같은 닉네임으로 들어와서 연결이 넘어갔어요.');
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('view', onView);
    socket.on('toast', onToast);
    socket.on('evidence:found', onFound);
    socket.on('witness:stream', onStream);
    socket.on('witness:done', onStreamDone);
    socket.on('session:replaced', onReplaced);
    if (socket.connected) onConnect();
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('view', onView);
      socket.off('toast', onToast);
      socket.off('evidence:found', onFound);
      socket.off('witness:stream', onStream);
      socket.off('witness:done', onStreamDone);
      socket.off('session:replaced', onReplaced);
    };
  }, [toast]);

  const leave = useCallback(() => {
    socket.emit('room:leave');
    saveSession(null);
    setView(null);
  }, []);

  let screen: React.ReactNode;
  if (!view) screen = rejoining ? <div className="center muted">다시 접속하는 중…</div> : <Entry />;
  else
    switch (view.phase) {
      case 'lobby':
        screen = <Lobby />;
        break;
      case 'role':
        screen = <RoleScreen />;
        break;
      case 'search1':
      case 'search2':
        screen = <SearchScreen />;
        break;
      case 'meeting1':
        screen = <MeetingScreen />;
        break;
      case 'vote':
        screen = <VoteScreen />;
        break;
      case 'end':
        screen = <EndScreen />;
        break;
    }

  return (
    <GameContext.Provider value={{ view: view!, clockOffset, stream, toast, leave }}>
      <div className="app">
        {!connected && <div className="offline">서버와 연결이 끊겼어요. 다시 연결하는 중…</div>}
        {screen}
        {found && (
          <div className="modal-backdrop" onClick={() => setFound(null)}>
            <div className="modal evidence-modal" onClick={(e) => e.stopPropagation()}>
              <div className="eyebrow">증거 발견</div>
              <h2>{found.name}</h2>
              <p>{found.text}</p>
              {found.unlocksTime && (
                <p className="hint">⏪ 회의에 공개하면 {found.unlocksTime} 장면을 되감아 볼 수 있어요.</p>
              )}
              <p className="muted small">이 내용은 당신만 알아요. 회의에서 공개할지 직접 고르세요.</p>
              <button className="btn primary" onClick={() => setFound(null)}>
                수첩에 적기
              </button>
            </div>
          </div>
        )}
        <div className="toasts">
          {toasts.map((t) => (
            <div key={t.id} className="toast">
              {t.message}
            </div>
          ))}
        </div>
      </div>
    </GameContext.Provider>
  );
}
