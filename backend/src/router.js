import { AppError, parseCookies, sendError } from './core/http.js';

/**
 * Normalize a route or request pathname (strip trailing slash except root "/").
 * @param {string} pathname
 * @returns {string}
 */
function normalizePath(pathname) {
  if (!pathname || pathname === '/') return '/';
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned || '/';
}

/**
 * Split normalized path into segments.
 * @param {string} pathname
 * @returns {string[]}
 */
function splitSegments(pathname) {
  const norm = normalizePath(pathname);
  if (norm === '/') return [];
  return norm.slice(1).split('/');
}

/**
 * Match request path segments against compiled route segments.
 * Returns extracted params object on match, or null if no match.
 * @param {Array<{ isParam: boolean, value: string }>} patternSegments
 * @param {string[]} pathSegments
 * @returns {Record<string, string> | null}
 */
function matchSegments(patternSegments, pathSegments) {
  if (patternSegments.length !== pathSegments.length) return null;
  const params = {};
  for (let i = 0; i < patternSegments.length; i += 1) {
    const pat = patternSegments[i];
    const seg = pathSegments[i];
    if (pat.isParam) {
      try {
        params[pat.value] = decodeURIComponent(seg);
      } catch {
        params[pat.value] = seg;
      }
    } else if (pat.value !== seg) {
      return null;
    }
  }
  return params;
}

/**
 * Zero-dependency vanilla Node.js HTTP router supporting static paths,
 * :param segments, query parsing, middleware chains, 404, and 405 responses.
 */
export function createRouter() {
  /** @type {Array<{ method: string, path: string, segments: Array<{ isParam: boolean, value: string }>, handlers: Function[] }>} */
  const routes = [];

  function register(method, path, ...handlers) {
    const upperMethod = method.toUpperCase();
    const flatHandlers = handlers.flat().filter((fn) => typeof fn === 'function');
    if (flatHandlers.length === 0) {
      throw new Error(`Route ${upperMethod} ${path} must provide at least one handler.`);
    }

    const segments = splitSegments(path).map((seg) =>
      seg.startsWith(':')
        ? { isParam: true, value: seg.slice(1) }
        : { isParam: false, value: seg }
    );

    routes.push({
      method: upperMethod,
      path: normalizePath(path),
      segments,
      handlers: flatHandlers,
    });
  }

  /**
   * Dispatch an incoming HTTP request through matched route handlers.
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:http').ServerResponse} res
   */
  async function handle(req, res) {
    const method = (req.method || 'GET').toUpperCase();
    const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = normalizePath(parsedUrl.pathname);
    const pathSegments = splitSegments(pathname);

    // Populate request helpers
    req.pathname = pathname;
    req.query = Object.fromEntries(parsedUrl.searchParams.entries());
    req.params = {};
    req.cookies = parseCookies(req);

    let matchedRoute = null;
    let matchedParams = null;
    const allowedMethods = new Set();

    for (const route of routes) {
      const params = matchSegments(route.segments, pathSegments);
      if (params !== null) {
        allowedMethods.add(route.method);
        if (route.method === method && !matchedRoute) {
          matchedRoute = route;
          matchedParams = params;
        }
      }
    }

    if (!matchedRoute) {
      if (allowedMethods.size > 0) {
        const allowHeader = Array.from(allowedMethods).sort().join(', ');
        res.setHeader('Allow', allowHeader);
        sendError(
          res,
          'METHOD_NOT_ALLOWED',
          `Method ${method} is not allowed on ${pathname}.`,
          405,
          { allowedMethods: Array.from(allowedMethods).sort() }
        );
        return;
      }

      sendError(res, 'NOT_FOUND', `Route ${method} ${pathname} not found.`, 404);
      return;
    }

    req.params = matchedParams || {};

    try {
      for (const handler of matchedRoute.handlers) {
        if (res.writableEnded) break;
        await handler(req, res);
      }
    } catch (err) {
      if (res.writableEnded) return;
      if (err instanceof AppError) {
        sendError(res, err.code, err.message, err.status, err.details);
        return;
      }
      if (err?.code === 'ER_DUP_ENTRY') {
        sendError(res, 'DUPLICATE_ENTRY', 'A record with this unique value already exists.', 409);
        return;
      }
      if (err?.code === 'ER_ROW_IS_REFERENCED_2') {
        sendError(
          res,
          'RESOURCE_IN_USE',
          'Cannot delete this record because it is referenced by existing data.',
          409
        );
        return;
      }
      if (err?.code === 'ER_NO_REFERENCED_ROW_2') {
        sendError(res, 'INVALID_REFERENCE', 'Referenced record does not exist.', 400);
        return;
      }
      if (err?.code === 'ER_LOCK_DEADLOCK' || err?.code === 'ER_LOCK_WAIT_TIMEOUT') {
        sendError(res, 'DB_BUSY', 'Database was busy processing a concurrent request. Please retry.', 503);
        return;
      }
      console.error(`[router] Unhandled error on ${method} ${pathname}:`, err);
      const isProd = process.env.NODE_ENV === 'production';
      sendError(
        res,
        'INTERNAL_SERVER_ERROR',
        isProd ? 'An unexpected internal error occurred.' : err?.message || 'Internal server error.',
        500
      );
    }
  }

  return {
    register,
    get: (path, ...handlers) => register('GET', path, ...handlers),
    post: (path, ...handlers) => register('POST', path, ...handlers),
    put: (path, ...handlers) => register('PUT', path, ...handlers),
    patch: (path, ...handlers) => register('PATCH', path, ...handlers),
    delete: (path, ...handlers) => register('DELETE', path, ...handlers),
    handle,
  };
}
