import express from 'express';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

function isValidPort(val: number): boolean {
  return Number.isInteger(val) && val > 0 && val <= 65535;
}

function resolvePort(): number {
  const eqArg = process.argv.find((arg) => arg.startsWith('--port='));
  if (eqArg) {
    const val = Number(eqArg.slice('--port='.length));
    if (isValidPort(val)) return val;
  }
  const idx = process.argv.indexOf('--port');
  if (idx !== -1 && idx + 1 < process.argv.length) {
    const val = Number(process.argv[idx + 1]);
    if (isValidPort(val)) return val;
  }
  if (process.env.NODE_ENV !== 'production') {
    const devPort = Number(process.env.DEV_PORT || process.env.DEFAULT_APP_PORT);
    return isValidPort(devPort) ? devPort : 3000;
  }
  const envPort = Number(process.env.PORT);
  return isValidPort(envPort) ? envPort : 3000;
}

const PORT = resolvePort();
const app = express();
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Lightweight in-memory rate limiter for /api/ endpoints (120 req/min per IP)
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 120;
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

const rateLimitCleanup = setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of rateLimitStore.entries()) {
    if (now >= entry.resetAt) rateLimitStore.delete(ip);
  }
}, RATE_LIMIT_WINDOW_MS);
rateLimitCleanup.unref();

app.use('/api/', (req, res, next) => {
  if (req.path === '/health') return next();
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const existing = rateLimitStore.get(ip);
  if (!existing || now >= existing.resetAt) {
    if (rateLimitStore.size > 5000) rateLimitStore.clear();
    rateLimitStore.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return next();
  }
  existing.count += 1;
  if (existing.count > RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    return res.status(429).json({ error: 'Demasiadas peticiones. Inténtalo de nuevo en unos segundos.' });
  }
  return next();
});

// Fast health endpoint available immediately upon listen
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

let apiRouter: express.Router | null = null;
let apiInitPromise: Promise<express.Router> | null = null;

function ensureApiRouter(): Promise<express.Router> {
  if (!apiInitPromise) {
    apiInitPromise = import('./serverRoutes').then(({ registerApiRoutes }) => {
      const router = express.Router();
      registerApiRoutes(router);
      apiRouter = router;
      return router;
    });
    apiInitPromise.catch((err) => {
      console.error('Failed to initialize API routes:', err);
      apiInitPromise = null;
    });
  }
  return apiInitPromise;
}

app.use(async (req, res, next) => {
  if (!req.path.startsWith('/api/')) {
    return next();
  }
  try {
    const router = apiRouter ?? (await ensureApiRouter());
    return router(req, res, (err?: any) => {
      if (err) return next(err);
      if (!res.headersSent) {
        return res.status(404).json({ error: `Ruta API no encontrada: ${req.method} ${req.path}` });
      }
    });
  } catch (err: any) {
    console.error('API router error:', err);
    if (!res.headersSent) {
      return res.status(500).json({ error: 'Error interno del servidor API' });
    }
    next(err);
  }
});

app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (!req.path.startsWith('/api/') && !err?.type) {
    return next(err);
  }
  if (res.headersSent) {
    return next(err);
  }
  if (err?.type === 'entity.too.large' || err?.status === 413 || err?.name === 'PayloadTooLargeError') {
    return res.status(413).json({ error: 'El tamaño de la petición supera el límite permitido por el servidor.' });
  }
  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && 'body' in err)) {
    return res.status(400).json({ error: 'JSON inválido en el cuerpo de la petición.' });
  }
  const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status >= 500) {
    console.error('Unhandled API error:', err);
  }
  return res.status(status).json({
    error: status >= 500 ? 'Error interno del servidor' : (err?.message || 'Error en la petición'),
  });
});

let viteMiddlewares: express.RequestHandler | null = null;
let viteServerRef: { close: () => Promise<void> } | null = null;
let viteInitPromise: Promise<void> | null = null;
let httpServerRef: ReturnType<typeof app.listen> | null = null;

function ensureVite(): Promise<void> {
  if (!viteInitPromise) {
    viteInitPromise = (async () => {
      const { createServer: createViteServer } = await import('vite');
      const disableHmr = process.env.DISABLE_HMR === 'true';
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          hmr: disableHmr ? false : httpServerRef ? { server: httpServerRef } : undefined,
          ws: disableHmr ? false : undefined,
          watch: disableHmr ? null : undefined,
        },
        appType: 'spa',
      });
      viteServerRef = vite;
      viteMiddlewares = vite.middlewares;
    })();
    viteInitPromise.catch((err) => {
      console.error('Failed to initialize Vite dev server:', err);
      viteInitPromise = null;
    });
  }
  return viteInitPromise;
}

if (process.env.NODE_ENV !== 'production') {
  app.use(async (req, res, next) => {
    try {
      if (!viteMiddlewares) {
        await ensureVite();
      }
      if (viteMiddlewares) {
        return viteMiddlewares(req, res, next);
      }
      next();
    } catch (err) {
      next(err);
    }
  });
} else {
  const distPath = path.join(process.cwd(), 'dist');
  app.use(
    express.static(distPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-store');
        }
      },
    })
  );
  app.get('*', (req, res) => {
    if (req.path.startsWith('/assets/')) {
      return res.status(404).type('text/plain').send('Asset not found');
    }
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on port ${PORT}`);
  setImmediate(() => {
    if (process.env.NODE_ENV !== 'production') {
      ensureVite()
        .catch(() => {})
        .finally(() => {
          ensureApiRouter().catch(() => {});
        });
    } else {
      ensureApiRouter().catch(() => {});
    }
  });
});
httpServerRef = server;

server.on('error', (err: any) => {
  console.error('Server listen error:', err);
  process.exit(1);
});

const shutdown = async () => {
  try {
    if (viteServerRef) {
      await viteServerRef.close();
    }
  } catch {
    // Ignore Vite close errors on shutdown
  }
  server.close(() => {
    process.exit(0);
  });
  server.closeAllConnections?.();
  setTimeout(() => process.exit(0), 2000).unref();
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
