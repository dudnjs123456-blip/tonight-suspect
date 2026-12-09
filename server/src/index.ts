import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server, type Socket } from 'socket.io';
import type { Ack } from '../../shared/types';
import { loadCase } from './caseTypes';
import { type Player, Room } from './game';
import { witnessMode } from './witness';

const PORT = Number(process.env.PORT ?? 3001);
const CASE_ID = process.env.CASE_ID ?? 'cheongun';
const caseData = loadCase(CASE_ID);

const app = express();
const http = createServer(app);
const io = new Server(http, { cors: { origin: true } });

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, case: caseData.id, witness: witnessMode(), rooms: rooms.size });
});

// npm run build 후에는 서버 하나로 클라이언트까지 서빙 (npm start)
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/socket\.io|\/api).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

const rooms = new Map<string, Room>();

function newRoomCode(): string {
  for (;;) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!rooms.has(code)) return code;
  }
}

function cleanNickname(raw: unknown): string | null {
  const n = String(raw ?? '').trim().replace(/\s+/g, ' ');
  return n.length >= 1 && n.length <= 10 ? n : null;
}

interface SocketData {
  code?: string;
  playerId?: string;
}

function bind(socket: Socket, room: Room, player: Player) {
  // 같은 닉네임으로 다른 기기/탭에서 들어오면 이전 연결을 끊고 자리를 넘겨준다
  if (player.socketId && player.socketId !== socket.id) {
    const old = io.sockets.sockets.get(player.socketId);
    if (old) {
      (old.data as SocketData).code = undefined;
      old.emit('session:replaced');
    }
  }
  room.attach(player, socket.id);
  (socket.data as SocketData).code = room.code;
  (socket.data as SocketData).playerId = player.id;
}

io.on('connection', (socket) => {
  const sd = socket.data as SocketData;

  const current = (): { room: Room; player: Player } | null => {
    const room = sd.code ? rooms.get(sd.code) : undefined;
    const player = room && sd.playerId ? room.player(sd.playerId) : undefined;
    if (!room || !player || player.socketId !== socket.id) return null;
    return { room, player };
  };

  const leaveCurrent = () => {
    const cur = current();
    if (cur) {
      cur.room.detach(cur.player);
      if (cur.room.players.length === 0) {
        cur.room.dispose();
        rooms.delete(cur.room.code);
      } else cur.room.broadcast();
    }
    sd.code = undefined;
    sd.playerId = undefined;
  };

  socket.on('room:create', (payload: { nickname?: string }, ack: (a: Ack) => void) => {
    const nickname = cleanNickname(payload?.nickname);
    if (!nickname) return ack?.({ ok: false, error: '닉네임은 1~10자로 입력해 주세요.' });
    leaveCurrent();
    const room = new Room(newRoomCode(), io, caseData);
    rooms.set(room.code, room);
    const id = crypto.randomUUID();
    room.addPlayer(id, nickname, socket.id);
    sd.code = room.code;
    sd.playerId = id;
    ack?.({ ok: true, code: room.code });
    room.broadcast();
  });

  socket.on('room:join', (payload: { code?: string; nickname?: string }, ack: (a: Ack) => void) => {
    const nickname = cleanNickname(payload?.nickname);
    const code = String(payload?.code ?? '').trim();
    if (!nickname) return ack?.({ ok: false, error: '닉네임은 1~10자로 입력해 주세요.' });
    const room = rooms.get(code);
    if (!room) return ack?.({ ok: false, error: '그 코드의 방이 없어요.' });
    const cur = current();
    if (cur && cur.room === room && cur.player.nickname === nickname) {
      ack?.({ ok: true, code });
      return room.broadcast();
    }
    leaveCurrent();
    const existing = room.players.find((p) => p.nickname === nickname);
    if (existing) {
      bind(socket, room, existing); // 재접속: 같은 방 코드 + 같은 닉네임이면 자리 복구
    } else {
      const id = crypto.randomUUID();
      const err = room.addPlayer(id, nickname, socket.id);
      if (err) return ack?.({ ok: false, error: err });
      sd.code = room.code;
      sd.playerId = id;
    }
    ack?.({ ok: true, code });
    room.broadcast();
  });

  socket.on('room:leave', () => leaveCurrent());

  /** 방 안에서의 행동: 결과 메시지가 있으면 그 사람에게만 토스트, 상태는 모두에게 다시 보낸다 */
  const action = <T>(event: string, fn: (room: Room, player: Player, payload: T) => string | undefined) => {
    socket.on(event, (payload: T) => {
      const cur = current();
      if (!cur) return socket.emit('toast', { message: '방에 연결되어 있지 않아요. 다시 입장해 주세요.' });
      const err = fn(cur.room, cur.player, payload);
      if (err) socket.emit('toast', { message: err });
      cur.room.broadcast();
    });
  };

  action('game:start', (room, p) => room.start(p));
  action('role:ready', (room, p) => room.ready(p));
  action('host:advance', (room, p) => room.hostAdvance(p));
  action('game:restart', (room, p) => room.restart(p));
  action<{ dx: number; dy: number }>('move', (room, p, m) => room.move(p, Number(m?.dx), Number(m?.dy)));
  action<{ evidenceId: string }>('investigate', (room, p, m) => {
    const r = room.investigate(p, String(m?.evidenceId));
    if (r.card) socket.emit('evidence:found', r.card);
    return r.error;
  });
  action<{ actionId: string }>('culprit:action', (room, p, m) => {
    const err = room.culpritAction(p, String(m?.actionId));
    if (!err) socket.emit('toast', { message: '아무도 못 봤기를…' });
    return err;
  });
  action<{ question: string }>('witness:ask', (room, p, m) => room.askWitness(p, m?.question));
  action<{ evidenceId: string }>('evidence:reveal', (room, p, m) => room.reveal(p, String(m?.evidenceId)));
  action<{ characterId: string }>('vote', (room, p, m) => room.vote(p, String(m?.characterId)));

  socket.on('disconnect', () => {
    const cur = current();
    if (!cur) return;
    cur.room.detach(cur.player);
    if (cur.room.players.length === 0) {
      cur.room.dispose();
      rooms.delete(cur.room.code);
    } else cur.room.broadcast();
  });
});

// 아무도 접속하지 않은 채 30분 지난 방 정리
setInterval(() => {
  const cutoff = Date.now() - 30 * 60 * 1000;
  for (const [code, room] of rooms) {
    if (room.emptySince && room.emptySince < cutoff) {
      room.dispose();
      rooms.delete(code);
    }
  }
}, 60 * 1000);

http.listen(PORT, '0.0.0.0', () => {
  console.log(`[server] http://localhost:${PORT}  사건: ${caseData.title} (${caseData.id})`);
  console.log(
    `[server] AI 증인: ${witnessMode() === 'ai' ? 'Anthropic API (claude-haiku-5-5)' : '키 없음 → 미리 써 둔 답변 사용'}`,
  );
});
