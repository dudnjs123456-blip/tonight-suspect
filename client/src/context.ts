import { createContext, useContext, useEffect, useState, type MutableRefObject } from 'react';
import type { GameView } from '../../shared/types';
import { socket } from './socket';

interface Ctx {
  view: GameView;
  clockOffset: MutableRefObject<number>;
  /** 내가 증인에게 물은 질문의 답이 스트리밍되는 중이면 그 텍스트 */
  stream: string | null;
  toast: (m: string) => void;
  leave: () => void;
}

export const GameContext = createContext<Ctx>(null as unknown as Ctx);
export const useGame = () => useContext(GameContext);

export function send(event: string, payload?: unknown) {
  socket.emit(event, payload);
}

/** 서버 시계 기준 남은 초 */
export function useCountdown(endsAt: number | null, offset: MutableRefObject<number>): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [endsAt]);
  if (!endsAt) return null;
  return Math.max(0, Math.ceil((endsAt - (now + offset.current)) / 1000));
}
