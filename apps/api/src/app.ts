import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import compress from '@fastify/compress';
import cors from '@fastify/cors';
import etag from '@fastify/etag';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import Fastify from 'fastify';
import { serializerCompiler, validatorCompiler, type ZodTypeProvider } from 'fastify-type-provider-zod';
import { sql } from 'kysely';
import { env } from './config/env';
import { db } from './db';
import { authenticate } from './lib/auth';
import { deriveKey } from './lib/crypto';
import { registerErrorHandler } from './lib/error-handler';
import { localStorage } from './lib/storage';
import { adminRoutes } from './modules/admin/admin.routes';
import { appConfigRoutes, deepLinkRoutes } from './modules/app/app.routes';
import { accountSecurityRoutes, authRoutes } from './modules/auth/auth.routes';
import { commentRoutes } from './modules/comments/comments.routes';
import { learnRoutes } from './modules/learn/learn.routes';
import { mediaRoutes } from './modules/media/media.routes';
import { storageRoutes } from './modules/media/storage.routes';
import { notificationRoutes } from './modules/notifications/notifications.routes';
import { postRoutes } from './modules/posts/posts.routes';
import { practiceRoutes } from './modules/practice/practice.routes';
import { reportRoutes } from './modules/reports/reports.routes';
import { researchRoutes } from './modules/research/research.routes';
import { searchRoutes } from './modules/search/search.routes';
import { trailRoutes } from './modules/trails/trails.routes';
import { userRoutes } from './modules/users/users.routes';
import { xpRoutes } from './modules/xp/xp.routes';

/** Signed upload and media URLs carry their token in the path; keep it out of the logs. */
const redactUrl = (url: string) => url.replace(/\/(storage\/raw|media\/s)\/[^/?]+/, '/$1/[token]');

/** Loopback, or an address on a private LAN: a dev machine or a phone on the same wifi. */
const PRIVATE_HOST = /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/;

/**
 * Allowed browser origins. Production uses CORS_ORIGINS verbatim. Development also accepts any
 * http origin on a private address, so switching network does not mean editing CORS_ORIGINS.
 */
function corsOrigin() {
  if (env.NODE_ENV === 'production') return env.CORS_ORIGINS;
  return (origin: string | undefined, callback: (error: Error | null, allow: boolean) => void) => {
    // No Origin header: a native app, curl or a same-origin navigation. Nothing to vet.
    if (!origin) return callback(null, true);
    if (env.CORS_ORIGINS.includes(origin)) return callback(null, true);
    let hostname: string;
    try {
      ({ hostname } = new URL(origin));
    } catch {
      return callback(null, false);
    }
    callback(null, PRIVATE_HOST.test(hostname));
  };
}

export async function buildApp() {
  const fastify = Fastify({
    genReqId: () => randomUUID(),
    requestIdHeader: false, // ids are ours, not the client's
    routerOptions: { maxParamLength: 500 }, // signed upload and media tokens are path segments
    trustProxy: env.NODE_ENV === 'production', // behind Caddy, for the client IP in rate limits and audit
    logger:
      env.NODE_ENV === 'test'
        ? false
        : { serializers: { req: (request) => ({ id: request.id, method: request.method, url: redactUrl(request.url) }) } },
  });
  registerErrorHandler(fastify);

  const app = fastify.withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.addHook('onSend', async (request, reply) => {
    reply.header('x-request-id', request.id);
    reply.header('x-content-type-options', 'nosniff');
    if (env.NODE_ENV === 'production') reply.header('strict-transport-security', 'max-age=31536000; includeSubDomains');
  });

  await app.register(compress);
  await app.register(etag);
  // Browser clients (the admin dashboard, the app's web build) use every verb the API has; the
  // plugin's default allows only GET, HEAD and POST, which blocked saves, toggles and edits.
  // In development the listed origins are joined by any loopback or private-LAN origin, so a new
  // wifi (and so a new dev-machine address) does not have to be added to CORS_ORIGINS by hand.
  // Production stays on the explicit list.
  await app.register(cors, { origin: corsOrigin(), methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'] });
  await app.register(jwt, { secret: deriveKey('jwt'), sign: { expiresIn: env.ACCESS_TOKEN_TTL_SECONDS } });
  if (env.NODE_ENV !== 'test') {
    // Opted into per route (lib/rate-limits.ts). preHandler, so per-user limits know the user.
    await app.register(rateLimit, { global: false, hook: 'preHandler' });
  }

  await mkdir(path.join(localStorage.processedDir, 'public'), { recursive: true });
  await app.register(storageRoutes);
  await app.register(deepLinkRoutes);

  app.get('/health', async () => {
    await sql`select 1`.execute(db);
    return { status: 'ok' };
  });

  // Versioned API: old app versions stay installed for months.
  await app.register(
    async (v1) => {
      await v1.register(appConfigRoutes);
      await v1.register(authRoutes, { prefix: '/auth' });

      // Everything else needs a signed-in user.
      await v1.register(async (api) => {
        api.addHook('onRequest', authenticate);
        await api.register(accountSecurityRoutes);
        await api.register(userRoutes);
        await api.register(mediaRoutes);
        await api.register(postRoutes);
        await api.register(commentRoutes);
        await api.register(learnRoutes);
        await api.register(practiceRoutes);
        await api.register(xpRoutes);
        await api.register(researchRoutes);
        await api.register(trailRoutes);
        await api.register(notificationRoutes);
        await api.register(searchRoutes);
        await api.register(reportRoutes);
        await api.register(adminRoutes, { prefix: '/admin' });
      });
    },
    { prefix: '/v1' },
  );

  return app;
}
