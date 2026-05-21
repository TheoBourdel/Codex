// apps/server/src/index.ts
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import { registerSocketHandlers } from './socket/handlers';

const app = express();

// Origines autorisées : localhost en dev + CLIENT_URL en prod
const allowedOrigins = [
    'http://localhost:3000',
    process.env.CLIENT_URL,
].filter(Boolean) as string[];

// Helmet : headers de sécurité standards (XSS, clickjacking, etc.)
// On désactive CSP car ça poserait problème avec Socket.io
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
}));

// CORS strict : seules les origines connues peuvent appeler l'API
app.use(cors({
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
}));

// Endpoints publics
app.get('/health', (_, res) => res.json({ ok: true }));
app.get('/ping', (_, res) => res.json({ alive: true, time: Date.now() }));

const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: allowedOrigins,
        methods: ['GET', 'POST'],
    },
    // Limites pour éviter les abus côté transport
    maxHttpBufferSize: 1e6,        // 1 MB max par message Socket.io
    pingTimeout: 60000,
    pingInterval: 25000,
});

registerSocketHandlers(io);

const PORT = process.env.PORT || 4000;
httpServer.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`🚀 Codex server running on :${PORT}`);
    console.log(`📡 Allowed origins:`, allowedOrigins);
});

// Gestion propre des arrêts (pour Render/Fly/Docker qui envoient SIGTERM)
process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully...');
    httpServer.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});