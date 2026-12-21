const express = require('express');
const { Pool } = require('pg');
const crypto = require('crypto');
const path = require('path');

const app = express();
// The shared bug reporter route parses its own JSON with room for a screenshot
// (3mb, lib/bug-reporter); everything else keeps the 64kb limit. [ticket-1848]
const json64k = express.json({ limit: '64kb' });
app.use((req, res, next) => (req.path === '/api/voice-bug-report' ? next() : json64k(req, res, next)));

// The Android and iOS apps load the game from the device, so their API calls
// arrive cross-origin from these fixed WebView origins. Nothing here uses
// cookies; the only credential is the save code in the request itself.
const APP_ORIGINS = new Set(['capacitor://localhost', 'https://localhost', 'http://localhost']);
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  if (origin && APP_ORIGINS.has(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
    res.set('Access-Control-Allow-Headers', 'Content-Type');
    res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.set('Access-Control-Max-Age', '86400');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
  }
  next();
});

const CODE_RE = /^[0-9A-F]{8}$/;
// A save is a list of discovery ids — short strings, a few hundred at most.
function cleanDiscovered(list) {
  if (!Array.isArray(list) || list.length > 1000) return null;
  const out = new Set();
  for (const id of list) {
    if (typeof id !== 'string' || !/^[A-Za-z0-9_]{1,40}$/.test(id)) return null;
    out.add(id);
  }
  return [...out];
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// ── Init DB ──
async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS saves (
      code VARCHAR(8) PRIMARY KEY,
      discovered TEXT[] NOT NULL DEFAULT '{}',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
}
initDB().catch(err => console.error('DB init failed:', err));

function generateCode() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

// Bug reporter [ticket-904]
app.use(require('./lib/bug-reporter')({
  source: 'eureka',
  webhookUrl: 'https://artificer.systems/api/webhook/bug-report',
  webhookKey: process.env.WEBHOOK_SECRET || process.env.ARTIFICER_WEBHOOK_KEY || '',
  anthropicKey: process.env.ANTHROPIC_API_KEY || '',
}));

// ── Serve static files ──
app.use('/images', express.static(path.join(__dirname, 'images')));
app.use('/music', express.static(path.join(__dirname, 'music')));
app.use('/icons', express.static(path.join(__dirname, 'icons')));
app.use('/fonts', express.static(path.join(__dirname, 'fonts'), { maxAge: '30d' }));
app.get(['/privacy', '/privacy.html'], (req, res) => {
  res.sendFile(path.join(__dirname, 'privacy.html'));
});
app.get('/manifest.json', (req, res) => {
  res.sendFile(path.join(__dirname, 'manifest.json'));
});
app.get('/sw.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.sendFile(path.join(__dirname, 'sw.js'));
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'eureka.html'));
});
app.get('/cosmos', (req, res) => {
  res.sendFile(path.join(__dirname, 'cosmos.html'));
});
app.get('/data.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.sendFile(path.join(__dirname, 'data.js'));
});
app.get('/icons.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.sendFile(path.join(__dirname, 'icons.js'));
});

// ── Save progress ──
app.post('/api/save', async (req, res) => {
  try {
    const body = req.body || {};
    const discovered = cleanDiscovered(body.discovered);
    if (!discovered) return res.status(400).json({ error: 'Invalid save data' });

    if (body.code) {
      const code = String(body.code).toUpperCase();
      if (!CODE_RE.test(code)) return res.status(400).json({ error: 'Invalid save code' });
      // Update existing save
      const result = await pool.query(
        'UPDATE saves SET discovered = $1, updated_at = NOW() WHERE code = $2 RETURNING code',
        [discovered, code]
      );
      if (result.rowCount === 0) return res.status(404).json({ error: 'Save code not found' });
      return res.json({ code, saved: true });
    }

    // New save
    const newCode = generateCode();
    await pool.query(
      'INSERT INTO saves (code, discovered) VALUES ($1, $2)',
      [newCode, discovered]
    );
    res.json({ code: newCode, saved: true });
  } catch (err) {
    console.error('Save error:', err);
    res.status(500).json({ error: 'Save failed' });
  }
});

// ── Load progress ──
app.get('/api/load/:code', async (req, res) => {
  try {
    const code = String(req.params.code).toUpperCase();
    if (!CODE_RE.test(code)) return res.status(404).json({ error: 'Save code not found' });
    const result = await pool.query(
      'SELECT discovered, updated_at FROM saves WHERE code = $1',
      [code]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Save code not found' });
    res.json({ discovered: result.rows[0].discovered, updated_at: result.rows[0].updated_at });
  } catch (err) {
    console.error('Load error:', err);
    res.status(500).json({ error: 'Load failed' });
  }
});

// ── Report bug/feature → Artificer ──
const ARTIFICER_WEBHOOK = 'https://portal.artificer.systems/api/webhook/bug-report';
const ARTIFICER_KEY = process.env.ARTIFICER_WEBHOOK_KEY || '';

app.post('/api/report', async (req, res) => {
  try {
    const body = req.body || {};
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, 2000) : '';
    if (!text) return res.status(400).json({ error: 'No report text' });
    const ticket_type = body.ticket_type === 'feature' ? 'feature' : 'bug';
    const m = body.meta && typeof body.meta === 'object' ? body.meta : {};
    const field = v => (v === undefined || v === null ? '' : String(v).slice(0, 300));
    const meta = { version: field(m.version), discovered: field(m.discovered), browser: field(m.browser), screen: field(m.screen), timestamp: field(m.timestamp) };

    const title = text.length > 80 ? text.slice(0, 77) + '...' : text;
    const description = `${text}\n\n---\nVersion: ${meta.version || '?'}\nDiscovered: ${meta.discovered || '?'} elements\nBrowser: ${meta?.browser || 'unknown'}\nScreen: ${meta?.screen || '?'}\nTime: ${meta?.timestamp || new Date().toISOString()}`;

    if (ARTIFICER_KEY) {
      const https = require('https');
      const payload = JSON.stringify({
        source: 'eureka',
        project_id: 14,
        priority: 'medium',
        title: `[Eureka] ${title}`,
        description,
        reporter: 'Eureka Player',
        ticket_type: ticket_type || 'bug',
      });
      await new Promise((resolve, reject) => {
        const url = new URL(ARTIFICER_WEBHOOK);
        const opts = {
          hostname: url.hostname, port: 443, path: url.pathname,
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-api-key': ARTIFICER_KEY, 'Content-Length': Buffer.byteLength(payload) }
        };
        const r = https.request(opts, (resp) => {
          let d = ''; resp.on('data', c => d += c); resp.on('end', () => resolve(d));
        });
        r.on('error', reject);
        r.write(payload);
        r.end();
      });
    }

    res.json({ ok: true });
  } catch (err) {
    console.error('Report error:', err);
    res.status(500).json({ error: 'Report failed' });
  }
});

// [ticket-644] Push notifications
const push = require('./push');
push.registerRoutes(app, pool);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Eureka! running on port ${PORT}`);
  push.startCron(pool);
});
