import { io } from 'socket.io-client';

// 개발 중엔 Vite 프록시가 /socket.io 를 서버(3001)로 넘겨준다. 빌드 후엔 같은 서버가 서빙.
export const socket = io({ transports: ['websocket', 'polling'] });

const KEY = 'tonight-suspect:session';

export interface Session {
  code: string;
  nickname: string;
}

export function saveSession(s: Session | null) {
  if (s) localStorage.setItem(KEY, JSON.stringify(s));
  else localStorage.removeItem(KEY);
}

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function lastNickname(): string {
  return loadSession()?.nickname ?? localStorage.getItem(KEY + ':nick') ?? '';
}

export function rememberNickname(n: string) {
  localStorage.setItem(KEY + ':nick', n);
}
