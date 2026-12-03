'use strict';

const {createHmac, randomUUID, timingSafeEqual} = require('node:crypto');

const COOKIE = 'b4u_ahihi';
const SESSION_SECONDS = 4 * 60 * 60;
const WINDOW_MS = 10 * 60 * 1000;
const budgets = new Map();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function equal(a, b) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function mac(key, value) {
  return createHmac('sha256', key).update(value).digest('base64url');
}

function permit(bucket, limit) {
  const now = Date.now();
  for (const [key, value] of budgets) {
    if (value.expires <= now) budgets.delete(key);
  }
  const entry = budgets.get(bucket);
  if (entry) return entry.count++ < limit;
  if (budgets.size >= 2000) return false;
  budgets.set(bucket, {count: 1, expires: now + WINDOW_MS});
  return true;
}

function sessionId(cookies, key) {
  const raw = cookies?.match(/(?:^|;\s*)b4u_ahihi=([A-Za-z0-9._-]+)/)?.[1] || '';
  const [id, expires, signature, extra] = raw.split('.');
  return !extra && uuid.test(id) && /^\d{10}$/.test(expires) && Number(expires) > Date.now() / 1000
    && signature && equal(signature, mac(key, 'session:' + id + '.' + expires)) ? id : null;
}

function cookie(value, seconds) {
  return COOKIE + '=' + value + '; Path=/api/ahihi; Max-Age=' + seconds + '; HttpOnly; Secure; SameSite=Strict';
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const send = (status, data) => res.status(status).json(data);
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return send(405, {error: 'method'});
  }
  const cloud = 'https://api.dify.ai/v1';
  const upstream = (process.env.DIFY_API_URL?.trim() || cloud)
    .replace(/\/+$/, '').replace(/\/chat-messages$/, '');
  const apiKey = process.env.DIFY_API_KEY?.trim();
  const accessCode = process.env.COPILOT_ACCESS_CODE || '';
  const publicChat = !accessCode;
  const configuration = [
    !apiKey && 'DIFY_API_KEY is missing',
    upstream !== cloud && 'DIFY_API_URL must point to the Dify Cloud API',
  ].filter(Boolean);
  if (configuration.length) {
    console.warn('Ahihi configuration: %s', configuration.join('; '));
    return send(503, {error: 'unavailable'});
  }
  const key = mac(apiKey, 'ahihi:' + accessCode);
  const id = sessionId(req.headers.cookie, key);
  if (req.method === 'GET') return send(200, {unlocked: Boolean(id), public: publicChat});

  const origin = req.headers.origin;
  if (origin !== 'https://' + req.headers.host || req.headers['sec-fetch-site'] === 'cross-site') {
    return send(403, {error: 'origin'});
  }
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')
      || Number(req.headers['content-length']) > 12000) {
    return send(400, {error: 'invalid'});
  }
  let body = req.body;
  if (typeof body === 'string' && body.length <= 12000) {
    try { body = JSON.parse(body); } catch { return send(400, {error: 'invalid'}); }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return send(400, {error: 'invalid'});
  const ip = String(req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  if (body.action === 'unlock') {
    if (id) return send(200, {unlocked: true});
    if (!permit('unlock:' + ip, publicChat ? 16 : 8)) return send(429, {error: 'limit'});
    if (!publicChat && (typeof body.code !== 'string' || body.code.length > 256
      || !equal(mac(key, body.code), mac(key, accessCode)))) return send(401, {error: 'code'});
    const session = randomUUID() + '.' + (Math.floor(Date.now() / 1000) + SESSION_SECONDS);
    res.setHeader('Set-Cookie', cookie(session + '.' + mac(key, 'session:' + session), SESSION_SECONDS));
    return send(200, {unlocked: true});
  }
  if (body.action === 'lock') {
    res.setHeader('Set-Cookie', cookie('', 0));
    return send(200, {unlocked: false});
  }
  if (body.action !== 'message') return send(400, {error: 'invalid'});
  if (!id) return send(401, {error: 'locked'});
  const query = typeof body.message === 'string' ? body.message.trim() : '';
  const cursor = body.conversation ?? '';
  if (!query || query.length > 1600 || typeof cursor !== 'string' || cursor.length > 100) {
    return send(400, {error: 'invalid'});
  }
  let conversationId = '';
  if (cursor) {
    const [previous, signature, extra] = cursor.split('.');
    if (extra || !uuid.test(previous) || !signature || !equal(signature, mac(key, 'chat:' + id + ':' + previous))) {
      return send(400, {error: 'conversation'});
    }
    conversationId = previous;
  }
  if (!permit('message:' + id, publicChat ? 12 : 20)
      || (publicChat && !permit('public:' + ip, 24))) return send(429, {error: 'limit'});

  const question = /\bplan\s*b\b/i.test(query)
    ? query + '\n\nNgữ cảnh MIS B4UBoard: Plan B là một tuyến xe buýt khác đủ điều kiện, dựa trên cùng bản dữ liệu đã duyệt. Không có Plan B nếu không có tuyến buýt khác đủ điều kiện.'
    : query;
  try {
    const response = await fetch(upstream + '/chat-messages', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(50000),
      headers: {Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json'},
      body: JSON.stringify({
        inputs: {}, query: question, response_mode: 'blocking',
        conversation_id: conversationId, user: 'b4u-' + id,
      }),
    });
    if (!response.ok) {
      if (response.status === 429) return send(429, {error: 'limit'});
      return send(502, {error: 'upstream'});
    }
    const result = await response.json();
    if (typeof result.answer !== 'string' || !result.answer.trim() || !uuid.test(result.conversation_id)) {
      return send(502, {error: 'upstream'});
    }
    return send(200, {
      answer: result.answer.slice(0, 16000),
      conversation: result.conversation_id + '.' + mac(key, 'chat:' + id + ':' + result.conversation_id),
    });
  } catch (error) {
    return error.name === 'TimeoutError' ? send(504, {error: 'timeout'}) : send(502, {error: 'upstream'});
  }
};
