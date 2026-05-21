import type { RoomConfig, CheatEvent, Role } from '../types/events';
import { LANGUAGE_META } from '../types/events';

interface RoomState {
    id: string;
    config: RoomConfig;
    code: string;
    version: number;
    cheatLogs: Array<CheatEvent & { role: Role }>;
}

const MAX_ROOMS = 100;
const MAX_CHEAT_LOGS_PER_ROOM = 200;
const ROOM_TTL_MS = 4 * 60 * 60 * 1000; // 4 heures

const rooms = new Map<string, RoomState>();


function generateRoomId(): string {
    return Math.random().toString(36).substring(2, 10);
}

function cleanupOldRooms(): void {
    const now = Date.now();
    let deleted = 0;

    for (const [id, room] of rooms.entries()) {
        if (now - room.config.createdAt > ROOM_TTL_MS) {
            rooms.delete(id);
            deleted++;
        }
    }

    if (deleted > 0) {
        console.log(`🧹 Cleaned up ${deleted} expired room(s). Active: ${rooms.size}`);
    }
}

export function createRoom(config: Omit<RoomConfig, 'createdAt'>): RoomState {
    if (rooms.size >= MAX_ROOMS) {
        cleanupOldRooms();

        if (rooms.size >= MAX_ROOMS) {
            throw new Error('Max room capacity reached. Please try again later.');
        }
    }

    let id = generateRoomId();
    let attempts = 0;
    while (rooms.has(id) && attempts < 5) {
        id = generateRoomId();
        attempts++;
    }

    const fullConfig: RoomConfig = { ...config, createdAt: Date.now() };

    const room: RoomState = {
        id,
        config: fullConfig,
        code: LANGUAGE_META[config.language].defaultCode,
        version: 0,
        cheatLogs: [],
    };

    rooms.set(id, room);
    console.log(`✨ Room created: #${id} (${config.language}). Active: ${rooms.size}`);

    return room;
}

export function getRoom(roomId: string): RoomState | null {
    return rooms.get(roomId) ?? null;
}


export function addCheatLog(room: RoomState, log: CheatEvent & { role: Role }): void {
    room.cheatLogs.push(log);

    if (room.cheatLogs.length > MAX_CHEAT_LOGS_PER_ROOM) {
        room.cheatLogs = room.cheatLogs.slice(-MAX_CHEAT_LOGS_PER_ROOM);
    }
}

setInterval(cleanupOldRooms, 30 * 60 * 1000);