// Visit counter for ailiev.com: total page loads and unique visitors.
// A visitor is identified by a salted SHA-256 hash of IP + User-Agent, so nothing
// is stored in the visitor's browser and raw IP addresses are never kept.

const BOT_PATTERN = /bot|crawl|spider|slurp|preview|monitor|headless|lighthouse|curl|wget|python|httpclient|okhttp/i;

const sha256 = async (text) => {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
};

const readStats = async (db) => {
    const { results } = await db.prepare('SELECT name, value FROM counters').all();
    const stats = { unique: 0, total: 0 };
    results.forEach(row => { stats[row.name] = row.value; });
    return stats;
};

export default {
    async fetch(request, env) {
        const allowedOrigins = env.ALLOWED_ORIGINS.split(',').map(o => o.trim());
        const origin = request.headers.get('Origin') || '';
        // The numbers are public, so any page may read them; only allowed origins are counted below
        const headers = {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Cache-Control': 'no-store',
        };

        if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
        if (new URL(request.url).pathname !== '/') return new Response('Not found', { status: 404, headers });
        if (!['GET', 'POST'].includes(request.method)) return new Response('Method not allowed', { status: 405, headers });

        // POST records a visit; GET only reads the counters
        const userAgent = request.headers.get('User-Agent') || '';
        if (request.method === 'POST' && allowedOrigins.includes(origin) && !BOT_PATTERN.test(userAgent)) {
            const ip = request.headers.get('CF-Connecting-IP') || '';
            const hash = await sha256(`${env.SALT}|${ip}|${userAgent}`);
            const inserted = await env.DB.prepare('INSERT OR IGNORE INTO visitors (hash) VALUES (?)').bind(hash).run();
            const updates = [env.DB.prepare("UPDATE counters SET value = value + 1 WHERE name = 'total'")];
            if (inserted.meta.changes > 0) {
                updates.push(env.DB.prepare("UPDATE counters SET value = value + 1 WHERE name = 'unique'"));
            }
            await env.DB.batch(updates);
        }

        return Response.json(await readStats(env.DB), { headers });
    },
};
