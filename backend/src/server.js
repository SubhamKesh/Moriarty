import 'dotenv/config';
import http from 'node:http';
import { closePool, pingDb } from './core/db.js';
import { sendError, sendOk } from './core/http.js';
import { applyCors } from './core/middleware.js';
import { verifySmtp, sendMail } from './core/emailService.js';
import { createRouter } from './router.js';
import { registerModules } from './modules/index.js';

const PORT = Number(process.env.PORT) || 4000;
const HOST = process.env.HOST || '0.0.0.0';
const REQUEST_TIMEOUT_MS = 15_000;

export function buildServer() {
  const router = createRouter();

  // Prevent indexing of the backend API subdomain (api.moriarty.gcettb.in)
  router.get('/robots.txt', (_req, res) => {
    const body = 'User-agent: *\nDisallow: /\n';
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Content-Length', Buffer.byteLength(body));
    res.end(body);
  });

  // Health check endpoint
  router.get('/api/v1/health', async (_req, res) => {
    try {
      await pingDb();
      sendOk(res, {
        status: 'ok',
        db: 'connected',
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      console.error('[health] Database ping failed:', err?.message || err);
      sendError(res, 'DB_UNAVAILABLE', 'Database connection check failed.', 503, {
        db: 'disconnected',
      });
    }
  });

  // Register feature modules (Sourat + Subham)
  registerModules(router);

  const server = http.createServer(async (req, res) => {
    // Per-request 15-second timeout safeguard
    req.setTimeout(REQUEST_TIMEOUT_MS, () => {
      if (!res.writableEnded) {
        sendError(res, 'REQUEST_TIMEOUT', 'Request timed out.', 408);
      }
      req.destroy();
    });

    try {
      if (applyCors(req, res)) {
        return;
      }
      await router.handle(req, res);
    } catch (err) {
      console.error('[server] Unexpected top-level error:', err);
      if (!res.writableEnded) {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error.', 500);
      }
    }
  });

  server.requestTimeout = REQUEST_TIMEOUT_MS;
  server.headersTimeout = 10_000;
  server.keepAliveTimeout = 5_000;

  return server;
}

// Start server unless running in test mode
if (process.env.NODE_ENV !== 'test') {
  const server = buildServer();

  server.listen(PORT, HOST, () => {
    console.log(
      `[moriarty-backend] Listening on http://${HOST}:${PORT} (${process.env.NODE_ENV || 'development'})`
    );

    // Run non-blocking startup checks so Hostinger's 3s listen() check never times out
    (async () => {
      let dbStatus = 'disconnected';
      let smtpStatus = 'disconnected';

      try {
        await pingDb();
        dbStatus = 'connected';
        console.log('[moriarty-backend] Database connected successfully.');
      } catch (err) {
        console.error('[moriarty-backend] Database connection failed:', err?.message || err);
      }

      try {
        await verifySmtp();
        smtpStatus = 'connected';
        console.log('[moriarty-backend] SMTP connected successfully.');
      } catch (err) {
        console.error('[moriarty-backend] SMTP connection failed:', err?.message || err);
      }

      // Send deployment notification email only in production
      const notifyEmail = process.env.DEPLOY_NOTIFY_EMAIL || process.env.SMTP_USER;
      if (process.env.NODE_ENV === 'production' && smtpStatus === 'connected' && notifyEmail) {
        const result = await sendMail({
          to: notifyEmail,
          subject: `[Moriarty Backend] Server Deployed (${process.env.NODE_ENV})`,
          text: `Server is live on port ${PORT}.\nDatabase: ${dbStatus}\nSMTP: ${smtpStatus}\nTimestamp: ${new Date().toISOString()}`,
        });

        if (result.sent) {
          console.log(`[moriarty-backend] Deployment notification sent to ${notifyEmail}.`);
        } else {
          console.error(
            `[moriarty-backend] Failed to send deployment notification:`,
            result.error || 'Unknown error'
          );
        }
      }
    })();
  });

  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[moriarty-backend] Received ${signal}. Shutting down gracefully...`);

    const forceTimer = setTimeout(() => {
      console.error('[moriarty-backend] Forced exit after graceful shutdown timeout.');
      process.exit(1);
    }, 10_000);
    forceTimer.unref();

    server.close(async (closeErr) => {
      if (closeErr) {
        console.error('[moriarty-backend] Error closing HTTP server:', closeErr);
      }
      try {
        await closePool();
        console.log('[moriarty-backend] MySQL pool closed cleanly.');
      } catch (dbErr) {
        console.error('[moriarty-backend] Error closing MySQL pool:', dbErr);
      }
      process.exit(closeErr ? 1 : 0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}