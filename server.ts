import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const PUSHBULLET_PUSHES_URL = 'https://api.pushbullet.com/v2/pushes';

// Lightweight sliding-window rate limiter per client IP to protect notification quota
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 6;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ipKey: string): boolean {
  const now = Date.now();
  const recent = (rateBuckets.get(ipKey) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(ipKey, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.set(ipKey, recent);

  // Periodic map pruning so memory remains bounded
  if (rateBuckets.size > 500) {
    for (const [key, timestamps] of rateBuckets.entries()) {
      const alive = timestamps.filter((ts) => now - ts < RATE_WINDOW_MS);
      if (alive.length === 0) rateBuckets.delete(key);
      else rateBuckets.set(key, alive);
    }
  }
  return false;
}

function sanitizeField(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim()
    .slice(0, maxLength);
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  // Health probe
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      pushbulletConfigured: Boolean(process.env.PUSHBULLET_ACCESS_TOKEN?.trim()),
    });
  });

  // Server-side Pushbullet notification proxy (keeps PUSHBULLET_ACCESS_TOKEN strictly off the client)
  app.post('/api/contact/pushbullet', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        ok: false,
        error: 'Too many messages sent recently. Please wait a few minutes and try again.',
      });
      return;
    }

    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ ok: false, error: 'Invalid request payload.' });
      return;
    }

    const cleanName = sanitizeField((body as Record<string, unknown>).name, 120);
    const cleanEmail = sanitizeField((body as Record<string, unknown>).email, 200);
    const cleanMessage = sanitizeField((body as Record<string, unknown>).message, 2000);
    const rawSource = (body as Record<string, unknown>).source;
    const channelLabel = rawSource === 'terminal' ? 'Portfolio Terminal CLI' : 'Portfolio Contact Form';

    if (!cleanName || cleanName.length < 1) {
      res.status(400).json({ ok: false, error: 'Name is required.' });
      return;
    }
    if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
      res.status(400).json({ ok: false, error: 'A valid email address is required.' });
      return;
    }
    if (!cleanMessage || cleanMessage.length < 1) {
      res.status(400).json({ ok: false, error: 'Message is required.' });
      return;
    }

    const accessToken = process.env.PUSHBULLET_ACCESS_TOKEN?.trim();
    if (!accessToken) {
      res.status(503).json({
        ok: false,
        configured: false,
        error: 'Pushbullet notification token is not configured on the server.',
      });
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const pbResponse = await fetch(PUSHBULLET_PUSHES_URL, {
        method: 'POST',
        headers: {
          'Access-Token': accessToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: 'note',
          title: `Portfolio Contact: ${cleanName}`,
          body: [
            `From: ${cleanName}`,
            `Email: ${cleanEmail}`,
            `Channel: ${channelLabel}`,
            `Time: ${new Date().toISOString()}`,
            '',
            'Message:',
            cleanMessage,
          ].join('\n'),
        }),
        signal: controller.signal,
      });

      if (!pbResponse.ok) {
        res.status(502).json({
          ok: false,
          configured: true,
          error: 'Pushbullet rejected the notification request. Please verify the configured token.',
        });
        return;
      }

      res.status(200).json({ ok: true, configured: true });
    } catch {
      res.status(502).json({
        ok: false,
        configured: true,
        error: 'Unable to reach Pushbullet right now.',
      });
    } finally {
      clearTimeout(timeoutId);
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        watch: hmrDisabled ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
