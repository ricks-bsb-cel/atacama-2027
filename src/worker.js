// Base de dados do roteiro: guarda só os cards públicos (e as fotos deles) no D1 do Cloudflare.
// Ler é livre. Gravar exige a chave de edição, que fica no segredo EDIT_KEY (painel do Cloudflare), nunca no código.
const COLS = ['items', 'notes', 'checks'];
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
const MAX_DOC = 200_000, MAX_IMG = 1_500_000, DAY = 864e5;
const ID = /^[A-Za-z0-9_-]{1,64}$/;

const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

let ready = null;
const init = db => ready ||= db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS docs(col TEXT NOT NULL,id TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(col,id))'),
  db.prepare('CREATE TABLE IF NOT EXISTS imgs(id TEXT PRIMARY KEY,type TEXT NOT NULL,data BLOB NOT NULL,created INTEGER NOT NULL)'),
]).catch(e => { ready = null; throw e; });

// compara pelo hash, para o tempo de resposta não revelar a chave
async function okKey(req, env) {
  const key = env.EDIT_KEY || '', h = req.headers.get('authorization') || '';
  if (key.length < 16 || !h.startsWith('Bearer ')) return false;
  const enc = new TextEncoder();
  const [a, b] = (await Promise.all([key, h.slice(7)].map(s => crypto.subtle.digest('SHA-256', enc.encode(s))))).map(x => new Uint8Array(x));
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

async function readAll(db) {
  const { results } = await db.prepare('SELECT col,id,data FROM docs').all();
  const out = { seeded: false, items: [], notes: [], checks: [] };
  for (const r of results) {
    if (r.col === 'meta') { out.seeded = true; continue; }
    if (out[r.col]) try { out[r.col].push(JSON.parse(r.data)); } catch (_) {}
  }
  return out;
}

// fotos que nenhum card público usa mais saem da base (com um dia de folga, para não apagar uma que acabou de subir)
async function sweep(db) {
  const { results } = await db.prepare("SELECT data FROM docs WHERE col='items'").all();
  const used = new Set();
  for (const r of results) try { for (const f of JSON.parse(r.data).files || []) used.add(f.id); } catch (_) {}
  const old = await db.prepare('SELECT id FROM imgs WHERE created<?').bind(Date.now() - DAY).all();
  const dead = old.results.filter(r => !used.has(r.id));
  if (dead.length) await db.batch(dead.map(r => db.prepare('DELETE FROM imgs WHERE id=?').bind(r.id)));
}

async function api(req, env, ctx, path) {
  if (!env.DB) return json({ error: 'base de dados não configurada' }, 503);
  const db = env.DB; await init(db);
  const m = req.method;

  if (path === 'data' && m === 'GET') return json(await readAll(db));
  if (path === 'auth' && m === 'GET') {
    if (await okKey(req, env)) return json({ ok: true });
    const n = (env.EDIT_KEY || '').length;
    return json({ error: !n ? 'o segredo EDIT_KEY ainda não está valendo no Cloudflare' : n < 16 ? 'o EDIT_KEY tem menos de 16 caracteres' : 'a chave da URL é diferente do EDIT_KEY' }, 403);
  }

  if (path.startsWith('img/')) {
    const id = path.slice(4);
    if (!ID.test(id)) return json({ error: 'id inválido' }, 400);
    if (m === 'GET') {
      const r = await db.prepare('SELECT type,data FROM imgs WHERE id=?').bind(id).first();
      if (!r) return json({ error: 'não encontrado' }, 404);
      return new Response(new Uint8Array(r.data), { headers: {
        'content-type': r.type, 'cache-control': 'public, max-age=31536000, immutable',
        'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox",
      } });
    }
    if (m === 'PUT') {
      if (!(await okKey(req, env))) return json({ error: 'chave recusada' }, 403);
      const type = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!TYPES.includes(type)) return json({ error: 'tipo de arquivo não aceito' }, 415);
      const buf = await req.arrayBuffer();
      if (!buf.byteLength || buf.byteLength > MAX_IMG) return json({ error: 'arquivo grande demais' }, 413);
      await db.prepare('INSERT OR REPLACE INTO imgs(id,type,data,created) VALUES(?,?,?,?)').bind(id, type, buf, Date.now()).run();
      return json({ ok: true });
    }
  }

  if (path === 'save' && m === 'POST') {
    if (!(await okKey(req, env))) return json({ error: 'chave recusada' }, 403);
    let body; try { body = await req.json(); } catch (_) { return json({ error: 'json inválido' }, 400); }
    const ops = Array.isArray(body?.ops) ? body.ops : null;
    if (!ops || ops.length > 500) return json({ error: 'pedido inválido' }, 400);
    const st = [db.prepare("INSERT OR IGNORE INTO docs(col,id,data) VALUES('meta','seeded','1')")];
    for (const op of ops) {
      const [col, id] = String(op?.p || '').split('/');
      if (!COLS.includes(col) || !ID.test(id || '')) return json({ error: 'documento inválido: ' + op?.p }, 400);
      if (op.d == null) { st.push(db.prepare('DELETE FROM docs WHERE col=? AND id=?').bind(col, id)); continue; }
      if (typeof op.d !== 'object' || Array.isArray(op.d)) return json({ error: 'documento inválido: ' + op.p }, 400);
      // aqui só entra o que é público; marcação de "feito" do checklist é de cada aparelho
      const d = { ...op.d, id };
      if (col === 'checks') d.done = false; else d.pub = true;
      const s = JSON.stringify(d);
      if (s.length > MAX_DOC) return json({ error: 'documento grande demais: ' + op.p }, 413);
      st.push(db.prepare('INSERT OR REPLACE INTO docs(col,id,data) VALUES(?,?,?)').bind(col, id, s));
    }
    await db.batch(st);
    ctx.waitUntil(sweep(db).catch(() => {}));
    return json({ ok: true });
  }
  return json({ error: 'não encontrado' }, 404);
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) {
      try { return await api(req, env, ctx, url.pathname.slice(5)); }
      catch (e) { return json({ error: 'erro na base de dados' }, 500); }
    }
    return env.ASSETS.fetch(req);
  },
};
