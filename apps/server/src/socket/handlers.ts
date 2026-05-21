import { Server, Socket } from 'socket.io';
import { createRoom, getRoom, addCheatLog } from './rooms';
import { runCode } from '../executor/runner';
import type { Role } from '../types/events';

const MAX_CODE_SIZE = 100_000;
const MAX_ROOM_ID_LENGTH = 32;
const MAX_PREVIEW_LENGTH = 100;
const MIN_RUN_INTERVAL_MS = 2000;
const MIN_CODE_CHANGE_INTERVAL_MS = 30;

const VALID_LANGUAGES = [
    'javascript', 'typescript', 'python', 'go', 'java',
    'cpp', 'rust', 'ruby', 'php',
];
const VALID_CHEAT_TYPES = ['blur', 'focus', 'copy', 'paste'];
const VALID_ROLES: Role[] = ['candidate', 'recruiter'];

function isValidRoomId(id: any): id is string {
    return (
        typeof id === 'string' &&
        id.length > 0 &&
        id.length <= MAX_ROOM_ID_LENGTH &&
        /^[a-z0-9]+$/.test(id)
    );
}

function isValidRole(role: any): role is Role {
    return VALID_ROLES.includes(role);
}

function isValidCode(code: any): code is string {
    return (
        typeof code === 'string' &&
        code.length <= MAX_CODE_SIZE
    );
}

function isValidLanguage(lang: any): boolean {
    return typeof lang === 'string' && VALID_LANGUAGES.includes(lang);
}

function isValidRules(rules: any): boolean {
    if (!rules || typeof rules !== 'object') return false;
    if (typeof rules.durationMinutes !== 'number') return false;
    if (rules.durationMinutes < 0 || rules.durationMinutes > 480) return false;
    if (typeof rules.disableCopyPaste !== 'boolean') return false;
    if (typeof rules.trackTabSwitches !== 'boolean') return false;
    return true;
}

const lastRunBySocket = new Map<string, number>();
const lastCodeChangeBySocket = new Map<string, number>();

export function registerSocketHandlers(io: Server) {
    io.on('connection', (socket: Socket) => {
        let currentRoom: string | null = null;
        let currentRole: Role | null = null;

        socket.on('room:create', ({ config }, callback) => {
            if (typeof callback !== 'function') return;

            if (!config || typeof config !== 'object') {
                return callback({ roomId: '' });
            }
            if (!isValidLanguage(config.language)) {
                return callback({ roomId: '' });
            }
            if (!isValidRules(config.rules)) {
                return callback({ roomId: '' });
            }

            try {
                const room = createRoom({
                    language: config.language,
                    rules: {
                        durationMinutes: config.rules.durationMinutes,
                        disableCopyPaste: config.rules.disableCopyPaste,
                        trackTabSwitches: config.rules.trackTabSwitches,
                    },
                });
                callback({ roomId: room.id });
            } catch (err: any) {
                console.error('Room creation failed:', err.message);
                callback({ roomId: '' });
            }
        });

        socket.on('room:join', ({ roomId, role }, callback) => {
            if (typeof callback !== 'function') return;

            if (!isValidRoomId(roomId) || !isValidRole(role)) {
                return callback({ config: null });
            }

            const room = getRoom(roomId);
            if (!room) {
                return callback({ config: null });
            }

            currentRoom = roomId;
            currentRole = role;
            socket.join(roomId);

            callback({ config: room.config });
            socket.emit('code:sync', { code: room.code, version: room.version });

            if (role === 'recruiter') {
                room.cheatLogs.forEach((log) => socket.emit('cheat:log', log));
            }

            socket.to(roomId).emit('room:peer-joined', { role });
        });

        socket.on('code:change', ({ roomId, code, version }) => {
            // Validation
            if (!isValidRoomId(roomId)) return;
            if (!isValidCode(code)) return;
            if (typeof version !== 'number' || version < 0 || !Number.isFinite(version)) return;

            const now = Date.now();
            const lastChange = lastCodeChangeBySocket.get(socket.id) || 0;
            if (now - lastChange < MIN_CODE_CHANGE_INTERVAL_MS) return;
            lastCodeChangeBySocket.set(socket.id, now);

            const room = getRoom(roomId);
            if (!room || version < room.version) return;

            room.code = code;
            room.version = version;
            socket.to(roomId).emit('code:sync', { code, version });
        });

        socket.on('code:run', async ({ roomId, code }) => {
            if (!isValidRoomId(roomId)) return;
            if (!isValidCode(code)) return;

            const now = Date.now();
            const lastRun = lastRunBySocket.get(socket.id) || 0;
            if (now - lastRun < MIN_RUN_INTERVAL_MS) {
                socket.emit('execution:result', {
                    stdout: '',
                    stderr: 'Please wait a moment before running again.',
                    exitCode: -1,
                    durationMs: 0,
                });
                return;
            }
            lastRunBySocket.set(socket.id, now);

            const room = getRoom(roomId);
            if (!room) return;

            try {
                const result = await runCode(code, room.config.language);
                io.to(roomId).emit('execution:result', result);
            } catch (err: any) {
                console.error('Execution error:', err.message);
                io.to(roomId).emit('execution:result', {
                    stdout: '',
                    stderr: `Execution error: ${err.message}`,
                    exitCode: 1,
                    durationMs: 0,
                });
            }
        });

        socket.on('cheat:event', ({ roomId, event }) => {
            if (currentRole !== 'candidate') return;

            if (!isValidRoomId(roomId)) return;
            if (!event || typeof event !== 'object') return;
            if (!VALID_CHEAT_TYPES.includes(event.type)) return;
            if (typeof event.timestamp !== 'number' || !Number.isFinite(event.timestamp)) return;

            const room = getRoom(roomId);
            if (!room) return;

            const sanitizedEvent = {
                type: event.type,
                timestamp: event.timestamp,
                payload: event.payload?.contentPreview
                    ? {
                        contentPreview: String(event.payload.contentPreview).slice(0, MAX_PREVIEW_LENGTH),
                    }
                    : undefined,
            };

            const enrichedLog = { ...sanitizedEvent, role: currentRole };

            addCheatLog(room, enrichedLog);
            socket.to(roomId).emit('cheat:log', enrichedLog);
        });

        socket.on('disconnect', () => {
            lastRunBySocket.delete(socket.id);
            lastCodeChangeBySocket.delete(socket.id);

            if (currentRoom && currentRole) {
                socket.to(currentRoom).emit('room:peer-joined', { role: currentRole });
            }
        });
    });
}