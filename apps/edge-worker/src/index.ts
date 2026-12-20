interface Env { MEDIA_BUCKET: R2Bucket; PLAYBACK_TOKEN_SECRET: string; CORS_ORIGIN?: string; }
type Claims = { sub: string; contentId: string; scope: string; exp: number };

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

async function verifyToken(token: string, secret: string): Promise<Claims | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const valid = await crypto.subtle.verify('HMAC', key, decodeBase64Url(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
    if (!valid) return null;
    const claims = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1]))) as Claims;
    if (claims.scope !== 'playback' || !claims.sub || !claims.contentId || claims.exp <= Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch { return null; }
}

function cors(origin: string): Record<string, string> { return { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS', 'Access-Control-Allow-Headers': 'Range, Content-Type', 'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges', 'Vary': 'Origin' }; }

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const headers = cors(env.CORS_ORIGIN ?? '*');
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers });
    const url = new URL(request.url);
    const token = url.searchParams.get('token') ?? '';
    const claims = await verifyToken(token, env.PLAYBACK_TOKEN_SECRET);
    if (!claims) return new Response('Unauthorized', { status: 401, headers });
    const key = decodeURIComponent(url.pathname.slice(1));
    if (!key.startsWith('packaged/' + claims.contentId + '/') || key.split('/').some(part => part === '..')) return new Response('Forbidden', { status: 403, headers });
    const object = await env.MEDIA_BUCKET.get(key, request.headers.has('range') ? { range: request.headers } : undefined);
    if (!object) return new Response('Not found', { status: 404, headers });
    const contentType = object.httpMetadata?.contentType ?? (key.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : key.endsWith('.mpd') ? 'application/dash+xml' : 'application/octet-stream');
    headers['Content-Type'] = contentType;
    headers['Cache-Control'] = 'private, no-store';
    headers['Accept-Ranges'] = 'bytes';
    if (key.endsWith('.m3u8') || key.endsWith('.mpd')) {
      const text = await object.text();
      const rewrite = (path: string) => { const target = new URL(path, request.url); target.searchParams.set('token', token); return target.pathname + target.search; };
      let output = text.split('\\n').map(line => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) return line.replace(/URI="([^"]+)"/g, (_match, path: string) => 'URI="' + rewrite(path) + '"');
        return rewrite(trimmed);
      }).join('\\n');
      if (key.endsWith('.mpd')) output = output.replace(/(media|initialization)="([^"]+)"/g, (_match, attribute: string, path: string) => attribute + '="' + rewrite(path) + '"');
      return new Response(request.method === 'HEAD' ? null : output, { status: 200, headers });
    }
    if (object.range) {
      headers['Content-Range'] = 'bytes ' + object.range.offset + '-' + (object.range.offset + object.range.length - 1) + '/' + object.size;
      headers['Content-Length'] = String(object.range.length);
      return new Response(request.method === 'HEAD' ? null : object.body, { status: 206, headers });
    }
    headers['Content-Length'] = String(object.size);
    return new Response(request.method === 'HEAD' ? null : object.body, { status: 200, headers });
  }
};
