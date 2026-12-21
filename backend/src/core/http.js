export const MAX_JSON_BODY_BYTES = 64 * 1024; // 64 KB
export const SESSION_COOKIE_NAME = 'moriarty_sid';
export const CSRF_COOKIE_NAME = 'moriarty_csrf';
export const CSRF_COMPAT_COOKIE_NAME = 'csrf_token';

export class AppError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {number} [status=400]
   * @param {unknown} [details=null]
   */
  constructor(code, message, status = 400, details = null) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

/**
 * Read and parse a JSON request body with a strict byte cap (default 64 KB).
 * @param {import('node:http').IncomingMessage} req
 * @param {number} [maxBytes=MAX_JSON_BODY_BYTES]
 * @returns {Promise<Record<string, unknown>>}
 */
export function readJsonBody(req, maxBytes = MAX_JSON_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const contentLengthHeader = req.headers['content-length'];
    if (contentLengthHeader !== undefined) {
      const declaredLength = Number(contentLengthHeader);
      if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
        req.resume();
        reject(
          new AppError(
            'PAYLOAD_TOO_LARGE',
            `Request body exceeds the ${maxBytes} byte limit.`,
            413
          )
        );
        return;
      }
    }

    const chunks = [];
    let totalBytes = 0;
    let exceeded = false;

    req.on('data', (chunk) => {
      if (exceeded) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        exceeded = true;
        chunks.length = 0;
        req.resume();
        reject(
          new AppError(
            'PAYLOAD_TOO_LARGE',
            `Request body exceeds the ${maxBytes} byte limit.`,
            413
          )
        );
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (exceeded) return;
      if (totalBytes === 0) {
        resolve({});
        return;
      }
      const raw = Buffer.concat(chunks, totalBytes).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(
            new AppError('INVALID_JSON', 'Request body must be a JSON object.', 400)
          );
          return;
        }
        resolve(parsed);
      } catch {
        reject(new AppError('INVALID_JSON', 'Malformed JSON request body.', 400));
      }
    });

    req.on('error', (err) => {
      if (!exceeded) {
        reject(new AppError('REQUEST_READ_ERROR', err.message || 'Failed to read request body.', 400));
      }
    });
  });
}

/**
 * Send a standard success JSON envelope: { ok: true, data, error: null, meta }.
 * @param {import('node:http').ServerResponse} res
 * @param {unknown} [data=null]
 * @param {unknown} [meta=null]
 * @param {number} [status=200]
 */
export function sendOk(res, data = null, meta = null, status = 200) {
  if (res.writableEnded) return;
  const payload = JSON.stringify({
    ok: true,
    data,
    error: null,
    meta,
  });
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Content-Length', Buffer.byteLength(payload));
  res.end(payload);
}

/**
 * Send a standard error JSON envelope: { ok: false, data: null, error: { code, message, details? }, meta: null }.
 * @param {import('node:http').ServerResponse} res
 * @param {string} code
 * @param {string} message
 * @param {number} [status=400]
 * @param {unknown} [details=null]
 */
export function sendError(res, code, message, status = 400, details = null) {
  if (res.writableEnded) return;
  const errorObj = { code, message };
  if (details !== null && details !== undefined) {
    errorObj.details = details;
  }
  const payload = JSON.stringify({
    ok: false,
    data: details !== null && details !== undefined ? details : null,
    error: errorObj,
    meta: null,
  });
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Content-Length', Buffer.byteLength(payload));
  res.end(payload);
}

/**
 * Parse Cookie header into a key-value map.
 * @param {import('node:http').IncomingMessage} req
 * @returns {Record<string, string>}
 */
export function parseCookies(req) {
  const header = req.headers.cookie;
  const cookies = {};
  if (!header) return cookies;

  const pairs = header.split(';');
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex === -1) continue;
    const key = pair.slice(0, eqIndex).trim();
    if (!key) continue;
    let val = pair.slice(eqIndex + 1).trim();
    if (val.startsWith('"') && val.endsWith('"')) {
      val = val.slice(1, -1);
    }
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

/**
 * Serialize a Set-Cookie header string.
 * @param {string} name
 * @param {string} value
 * @param {{
 *   httpOnly?: boolean,
 *   secure?: boolean,
 *   sameSite?: 'Lax' | 'Strict' | 'None',
 *   path?: string,
 *   domain?: string,
 *   maxAge?: number,
 *   expires?: Date
 * }} [options]
 */
export function serializeCookie(name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${options.path || '/'}`);

  if (options.domain) {
    parts.push(`Domain=${options.domain}`);
  }
  if (options.maxAge !== undefined) {
    parts.push(`Max-Age=${Math.floor(options.maxAge)}`);
  }
  if (options.expires instanceof Date) {
    parts.push(`Expires=${options.expires.toUTCString()}`);
  }
  if (options.httpOnly) {
    parts.push('HttpOnly');
  }
  if (options.secure) {
    parts.push('Secure');
  }
  if (options.sameSite) {
    parts.push(`SameSite=${options.sameSite}`);
  }

  return parts.join('; ');
}

/**
 * Append a Set-Cookie header without overwriting existing ones.
 * @param {import('node:http').ServerResponse} res
 * @param {string} cookieValue
 */
export function appendSetCookie(res, cookieValue) {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', [cookieValue]);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieValue]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieValue]);
  }
}

function getCookieDefaults() {
  const secure = String(process.env.COOKIE_SECURE || 'false').toLowerCase() === 'true';
  const sameSite = (process.env.COOKIE_SAME_SITE || 'Lax').trim();
  const domain = (process.env.COOKIE_DOMAIN || '').trim() || undefined;
  return { secure, sameSite, path: '/', domain };
}

/**
 * Set HttpOnly session cookie (moriarty_sid) and readable CSRF cookies
 * (moriarty_csrf per backend contract + csrf_token for frontend apiClient compatibility).
 * @param {import('node:http').ServerResponse} res
 * @param {{ sid: string, csrfToken: string, maxAgeSeconds: number }} params
 */
export function setSessionCookies(res, { sid, csrfToken, maxAgeSeconds }) {
  const defaults = getCookieDefaults();
  appendSetCookie(
    res,
    serializeCookie(SESSION_COOKIE_NAME, sid, {
      ...defaults,
      httpOnly: true,
      maxAge: maxAgeSeconds,
    })
  );
  appendSetCookie(
    res,
    serializeCookie(CSRF_COOKIE_NAME, csrfToken, {
      ...defaults,
      httpOnly: false,
      maxAge: maxAgeSeconds,
    })
  );
  appendSetCookie(
    res,
    serializeCookie(CSRF_COMPAT_COOKIE_NAME, csrfToken, {
      ...defaults,
      httpOnly: false,
      maxAge: maxAgeSeconds,
    })
  );
}

/**
 * Clear session and CSRF cookies.
 * @param {import('node:http').ServerResponse} res
 */
export function clearSessionCookies(res) {
  const defaults = getCookieDefaults();
  const epoch = new Date(0);
  appendSetCookie(
    res,
    serializeCookie(SESSION_COOKIE_NAME, '', {
      ...defaults,
      httpOnly: true,
      maxAge: 0,
      expires: epoch,
    })
  );
  appendSetCookie(
    res,
    serializeCookie(CSRF_COOKIE_NAME, '', {
      ...defaults,
      httpOnly: false,
      maxAge: 0,
      expires: epoch,
    })
  );
  appendSetCookie(
    res,
    serializeCookie(CSRF_COMPAT_COOKIE_NAME, '', {
      ...defaults,
      httpOnly: false,
      maxAge: 0,
      expires: epoch,
    })
  );
}

/**
 * Extract client IP address (capped to 45 chars for IPv6 VARCHAR(45) columns).
 * @param {import('node:http').IncomingMessage} req
 * @returns {string}
 */
export function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 45);
  }
  const remote = req.socket?.remoteAddress || 'unknown';
  return String(remote).slice(0, 45);
}