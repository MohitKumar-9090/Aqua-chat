import express from 'express';
import cors from 'cors';

const validEmail = email => typeof email === 'string' && email.length <= 254 &&
  /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email);
const htmlName = value => String(value || 'there').trim().split(/\s+/)[0].slice(0, 60)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function throttle() {
  const requests = new Map();
  const windowMs = 600000;
  return (req, res, next) => {
    const now = Date.now();
    for (const [key, bucket] of requests) if (bucket.until <= now) requests.delete(key);
    const email = req.body?.email;
    const keys = ['ip:' + req.ip];
    if (typeof email === 'string') keys.push('mail:' + email.trim().toLowerCase());
    for (const key of keys) {
      const bucket = requests.get(key) || { until: now + windowMs, count: 0 };
      if (++bucket.count > (key.startsWith('ip:') ? 30 : 5) || requests.size >= 10000) {
        return res.set('Retry-After', '600').status(429).json({ error: 'Too many requests. Try again later.' });
      }
      requests.set(key, bucket);
    }
    next();
  };
}

export function createApi({ getAdmin, emailService, cloudinary, config = process.env }) {
  const app = express();
  app.disable('x-powered-by');
  const website = new URL(config.FRONTEND_URL || config.CLIENT_URL || 'https://aqua-chat-client.vercel.app');
  if (website.protocol !== 'https:' && website.hostname !== 'localhost') throw new Error('HTTPS required');
  if (config.TRUST_PROXY_HOPS === '1') app.set('trust proxy', 1);
  app.use(cors({ origin: website.origin, methods: ['GET','POST'], allowedHeaders: ['Authorization','Content-Type'] }));
  app.use(express.json({ limit: '8kb' }));
  app.get('/', (_, res) => res.send('Aqua Chat backend running'));
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method === 'GET') return next();
    if (!req.is('application/json') || !req.body || Array.isArray(req.body)) return res.status(400).json({ error: 'Expected JSON.' });
    next();
  });
  app.use('/api/auth', throttle());

  async function verify(req, res, next) {
    const token = /^Bearer ([^\s]+)$/.exec(req.headers.authorization || '')?.[1];
    if (token) {
      try {
        req.user = await (await getAdmin()).auth().verifyIdToken(token, true);
        if (req.user.uid) return next();
      } catch { /* Return a consistent failure below. */ }
    }
    return res.status(401).json({ error: 'Sign in again to continue.' });
  }

  app.get('/api/calls/ice', throttle(), verify, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!config.TURN_CREDENTIALS_URL) return unavailable(res);
    try {
      const endpoint = new URL(config.TURN_CREDENTIALS_URL);
      if (endpoint.protocol !== 'https:') return unavailable(res);
      const response = await fetch(endpoint, { redirect: 'error', signal: AbortSignal.timeout(4500) });
      if (!response.ok) return unavailable(res);
      const payload = await response.json();
      const servers = Array.isArray(payload) ? payload : payload.iceServers;
      const iceServers = servers.slice(0, 16).filter(s => {
        const urls = Array.isArray(s.urls) ? s.urls : [s.urls];
        return urls.length && urls.every(url => typeof url === 'string' && /^(stun|turn|turns):/.test(url));
      }).map(({ urls, username, credential }) => ({ urls, username, credential }));
      if (!iceServers.length) return unavailable(res);
      res.json({ iceServers, ttl: Math.min(300, Number(payload.ttl) || 300) });
    } catch { unavailable(res); }
  });


  const settings = { url: website.origin, handleCodeInApp: true };
  const unavailable = res => res.status(503).json({ error: 'The service is unavailable. Please try again later.' });
  app.post('/api/auth/send-verification', verify, async (req, res) => {
    try {
      const auth = (await getAdmin()).auth();
      const user = await auth.getUser(req.user.uid);
      if (!validEmail(user.email) || user.email !== req.user.email || user.emailVerified ||
          user.email.toLowerCase() !== String(req.body.email).trim().toLowerCase()) {
        return res.status(403).json({ error: 'Check your signed-in account.' });
      }
      const link = await auth.generateEmailVerificationLink(user.email, settings);
      await emailService.sendVerificationEmail(user.email, link, htmlName(user.displayName));
      res.json({ success: true, ok: true });
    } catch { unavailable(res); }
  });

  app.post('/api/auth/send-password-reset', async (req, res) => {
    const email = typeof req.body.email === 'string' ? req.body.email.trim() : '';
    if (!validEmail(email)) return res.status(400).json({ error: 'Enter a valid email.', code: 'auth/invalid-email' });
    try {
      const auth = (await getAdmin()).auth();
      const link = await auth.generatePasswordResetLink(email, settings);
      await emailService.sendPasswordResetEmail(email, link, 'there');
    } catch (error) {
      if (error.code !== 'auth/user-not-found') return unavailable(res);
    }
    res.json({ ok: true, message: 'If the account exists, check your inbox.' });
  });

  app.post('/api/cloudinary/delete', verify, async (req, res) => {
    const { publicId, resourceType = 'image' } = req.body;
    const path = typeof publicId === 'string' && publicId.split('/');
    if (path.length !== 4 || path[0] !== 'aquachat' || !['uploads','profiles','statuses'].includes(path[1]) ||
        path[2] !== req.user.uid || !/^[\w-]{1,180}(?:\.[a-zA-Z0-9]{1,10})?$/.test(path[3]) ||
        !['image','video','raw'].includes(resourceType)) {
      return res.status(403).json({ error: 'Cannot delete this asset.' });
    }
    try {
      const result = await cloudinary.uploader.destroy(publicId, { resource_type: resourceType, invalidate: true });
      if (result.result !== 'ok') return res.status(404).json({ error: 'Media unavailable.' });
      res.json({ ok: true, result: 'ok' });
    } catch { unavailable(res); }
  });
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    res.status(error.status === 413 ? 413 : 400).json({ error: 'Invalid request.' });
  });
  return app;
}
