/**
 * Bug Reporter — shared server module [ticket-904]
 *
 * Drop-in voice-to-ticket system for any Artificer-built Express app.
 * One require, one mount, zero config beyond env vars.
 *
 * Usage:
 *   const bugReporter = require('./lib/bug-reporter');
 *   app.use(bugReporter({
 *     source: 'lab-lounge',
 *     webhookUrl: 'https://artificer.systems/api/webhook/bug-report',
 *     webhookKey: process.env.ARTIFICER_WEBHOOK_KEY,
 *     anthropicKey: process.env.ANTHROPIC_API_KEY,
 *     onUsage: (apiResponse) => {}, // optional: gets each successful Claude response (model, usage) for cost logging
 *   }));
 *
 * Mounts:
 *   POST /api/voice-bug-report  — text transcript → Claude parse → submit ticket(s)
 *   GET  /js/ai-bug-reporter.js — serves the client-side drop-in script
 */

const express = require('express');
const path = require('path');

// [ticket-1848] What the reporter pointed at (client.js "Point at it"): known keys only, each capped. Never a value
// typed into a field: the client sends a label, placeholder or visible text, and this keeps only these keys.
const ELEMENT_KEYS = { selector: 200, tag: 20, role: 40, label: 80, region: 60 };
function cleanElement(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  for (const [k, n] of Object.entries(ELEMENT_KEYS)) {
    const v = raw[k];
    if (typeof v !== 'string' && typeof v !== 'number') continue;
    const s = String(v).replace(/[`\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
    if (s) out[k] = s;
  }
  const r = raw.rect;
  if (r && typeof r === 'object' && !Array.isArray(r)) {
    const num = (v) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Math.max(-100000, Math.min(100000, Math.round(Number(v)))) : null);
    const rect = { x: num(r.x), y: num(r.y), w: num(r.w), h: num(r.h) };
    if (Object.values(rect).every((v) => v !== null)) out.rect = rect;
  }
  return Object.keys(out).length ? out : null;
}

// [ticket-1848] A screenshot (client.js: picked, pasted or captured, downscaled to a JPEG): { data: base64 } or a data
// URL. Checked by its first bytes (JPEG, PNG or WebP only) and its size; sent to the webhook as the ticket's attachment.
const MAX_SHOT = 1.5 * 1024 * 1024;
const SHOT_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
function imageTypeOf(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}
/** null when there is no screenshot, { error } for one that cannot go, else { attachment: { name, type, data }, bytes }. */
function cleanScreenshot(raw, maxBytes = MAX_SHOT) {
  if (raw === undefined || raw === null || raw === '') return null;
  const unreadable = { error: 'That screenshot could not be read. Try another picture.' };
  let data = typeof raw === 'string' ? raw : raw && typeof raw === 'object' ? raw.data : null;
  if (typeof data !== 'string') return unreadable;
  data = data.replace(/^data:[^,;]*;base64,/, '').replace(/\s+/g, '');
  const tooBig = { error: `That screenshot is too big (over ${Math.round(maxBytes / 1024 / 1024 * 10) / 10} MB). Try a smaller one.` };
  if (data.length > Math.ceil(maxBytes / 3) * 4 + 4) return tooBig;
  if (!data || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return unreadable;
  const buf = Buffer.from(data, 'base64');
  if (buf.length > maxBytes) return tooBig;
  const type = imageTypeOf(buf);
  if (!type) return { error: 'Only a picture (JPEG, PNG or WebP) can go with a report.' };
  const name = `screenshot-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.${SHOT_EXT[type]}`;
  return { attachment: { name, type, data: buf.toString('base64') }, bytes: buf.length };
}

// [ticket-1848] The ticket's lines for both (text only: the image itself goes as an attachment, never into the text).
function extrasOf(element, shot) {
  const el = cleanElement(element);
  let note = '';
  if (el) {
    const what = el.label ? `"${el.label}"` : (el.tag || 'an element');
    const bits = [el.label && el.tag ? el.tag : '', el.role ? `role ${el.role}` : '', el.region ? `in ${el.region}` : ''].filter(Boolean).join(', ');
    note += `\n\n**Pinned element:** ${what}${bits ? ` (${bits})` : ''}`;
    if (el.selector) note += `\n- selector: \`${el.selector}\``;
    if (el.rect) note += `\n- on screen: x ${el.rect.x}, y ${el.rect.y}, ${el.rect.w} x ${el.rect.h}`;
  }
  const att = shot && shot.attachment;
  if (att) note += `\n\n**Screenshot:** attached (${att.name}, ${Math.max(1, Math.round(shot.bytes / 1024))} KB)`;
  return { note, attachments: att ? [att] : undefined };
}

module.exports = function createBugReporter(config = {}) {
  const {
    source = 'unknown',
    projectId = null,
    webhookUrl = 'https://artificer.systems/api/webhook/bug-report',
    webhookKey = '',
    anthropicKey = '',
    onUsage = null,
    maxScreenshotBytes = MAX_SHOT,   // [ticket-1848] the largest screenshot a report may carry
    bodyLimit = '3mb',               // [ticket-1848] this route's JSON limit: room for that screenshot as base64
  } = config;

  // Log config at startup so missing keys are visible in Railway logs
  console.log(`[BugReporter:${source}] Config: webhookKey=${webhookKey ? 'SET' : 'MISSING'}, anthropicKey=${anthropicKey ? 'SET' : 'MISSING'}, projectId=${projectId || 'unset (will fall back to source-string mapping)'}`);
  if (!webhookKey) {
    console.warn(`[BugReporter:${source}] WARNING: No webhook key configured. Set WEBHOOK_SECRET (or ARTIFICER_WEBHOOK_KEY / PIANO_OS_WEBHOOK_KEY) env var on this service to match Artificer's WEBHOOK_SECRET. Tickets will NOT be submitted.`);
  }

  const router = express.Router();

  // CORS for cross-origin clients (platforms without their own config)
  router.use('/api/voice-bug-report', (req, res, next) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Headers', 'Content-Type');
    res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  // Serve the client-side script
  router.get('/js/ai-bug-reporter.js', (req, res) => {
    res.sendFile(path.join(__dirname, 'client.js'));
  });

  // Voice bug report: transcript text → Claude parse → submit to Artificer
  // Client uses browser Web Speech API for transcription, sends text here.
  //
  // mode: 'staff' (default) → Claude splits into multiple bugs
  // mode: 'client'          → no split; single ticket as-is. Title comes
  //                           from client_title if provided, else first
  //                           80 chars of the transcript.
  router.post('/api/voice-bug-report', express.json({ limit: bodyLimit }), async (req, res) => {
    try {
      const { transcript, source: reqSource, page_url, mode, client_title, element, screenshot } = req.body;
      if (!transcript || !transcript.trim()) {
        return res.status(400).json({ error: 'No transcript provided' });
      }
      // [ticket-1848] optional pinned element and screenshot: a bad screenshot is refused before anything is filed
      const shot = cleanScreenshot(screenshot, maxScreenshotBytes);
      if (shot && shot.error) return res.status(400).json({ error: shot.error });
      const extras = extrasOf(element, shot);
      const ctx = extras.note;
      const attachments = extras.attachments;

      // Client mode — submit a single ticket directly, no Claude split.
      // The client doesn't need or want their report dissected.
      if (mode === 'client') {
        if (!webhookUrl || !webhookKey) {
          return res.status(500).json({ error: 'Bug reporter not configured: missing webhook key.' });
        }
        const title = (client_title && client_title.trim()) || transcript.split('\n')[0].slice(0, 80) || 'Client report';
        try {
          const submitResp = await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-API-Key': webhookKey, 'Authorization': 'Bearer ' + webhookKey },
            body: JSON.stringify({
              source: reqSource || source,
              project_id: projectId || undefined,
              title,
              description: `**Reported by client:**\n${transcript}\n\n**Page:** ${page_url || 'Not specified'}${ctx}`,
              priority: 'medium',
              page_url: page_url || '',
              reporter: 'Client',
              attachments,
            }),
          });
          if (submitResp.ok) {
            const result = await submitResp.json();
            return res.json({
              tickets: [{ title, ticket_id: result.id || result.ticket_id }],
              submitted: true,
            });
          }
          const errBody = await submitResp.text();
          console.error('[BugReporter] Client submit failed:', submitResp.status, errBody.slice(0, 200));
          return res.status(502).json({ error: 'Could not file the report. Please try again or email us.' });
        } catch (clientErr) {
          console.error('[BugReporter] Client submit error:', clientErr.message);
          return res.status(502).json({ error: 'Network error. Please try again.' });
        }
      }

      // If no local API key, forward transcript to Artificer for processing
      if (!anthropicKey) {
        if (!webhookUrl || !webhookKey) {
          return res.status(500).json({ error: 'Bug reporter not configured: no API key or webhook.' });
        }
        // Submit raw transcript as a single ticket directly to Artificer
        try {
          const submitResp = await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-API-Key': webhookKey, 'Authorization': 'Bearer ' + webhookKey },
            body: JSON.stringify({
              source: reqSource || source,
              project_id: projectId || undefined,
              title: transcript.slice(0, 80),
              description: `**Voice report (unprocessed):**\n${transcript}\n\n**Page:** ${page_url || 'Not specified'}${ctx}`,
              priority: 'medium',
              page_url: page_url || '',
              reporter: 'Voice Reporter',
              attachments,
            }),
          });
          if (submitResp.ok) {
            const result = await submitResp.json();
            return res.json({
              bugs: [{ title: transcript.slice(0, 80), what_happened: transcript, expected: '', steps: null, severity: 'medium' }],
              transcript,
              tickets: [{ title: transcript.slice(0, 80), ticket_id: result.id || result.ticket_id }],
              submitted: true,
            });
          }
        } catch (fwdErr) {
          console.error('[BugReporter] Forward failed:', fwdErr.message);
        }
        return res.status(500).json({ error: 'Could not submit bug report' });
      }

      // Use raw fetch to Anthropic API — works regardless of SDK version
      const apiResp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': anthropicKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-6',
          max_tokens: 2048,
          messages: [{
            role: 'user',
            content: `You are a bug report parser. The text below is someone describing software bugs.

Extract structured fields. The person may describe MULTIPLE separate bugs. Split them into individual tickets.

Return ONLY valid JSON with this exact shape:
{
  "bugs": [
    {
      "title": "short bug title (under 80 chars)",
      "what_happened": "what went wrong",
      "expected": "what the user expected to happen",
      "steps": "steps to reproduce (if mentioned), or null",
      "severity": "critical | medium | low"
    }
  ]
}

If there is only one bug, the array will have one item. If the person describes multiple distinct issues, create a separate entry for each.

If the text is unclear or empty, return: { "error": "Could not understand the report" }

Here is the transcript:
${transcript}`
          }]
        }),
      });

      if (!apiResp.ok) {
        const errText = await apiResp.text();
        console.error('[BugReporter] Anthropic API error:', apiResp.status, errText);
        throw new Error('AI service error: ' + apiResp.status);
      }

      const apiData = await apiResp.json();
      if (typeof onUsage === 'function') {
        // Fire-and-forget: a usage logger must never break or delay the report.
        Promise.resolve().then(() => onUsage(apiData))
          .catch(err => console.warn('[BugReporter] onUsage failed:', err && err.message));
      }
      const text = apiData.content?.[0]?.text || '';
      const jsonMatch = text.match(/\{[\s\S]*\}/);

      // [safety net] If Claude couldn't return parseable JSON, fall back
      // to filing a single raw-transcript ticket so we never silently
      // lose user input. Same path runs if Claude reported "could not
      // understand" — better a noisy ticket than no ticket.
      async function fallbackRawSubmit(reasonNote) {
        if (!webhookUrl || !webhookKey) {
          return res.status(500).json({ error: 'Bug reporter not configured: no API key or webhook.' });
        }
        try {
          const submitResp = await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-API-Key': webhookKey, 'Authorization': 'Bearer ' + webhookKey },
            body: JSON.stringify({
              source: reqSource || source,
              project_id: projectId || undefined,
              title: transcript.slice(0, 80),
              description: `**Voice report (Claude parse skipped — ${reasonNote}):**\n${transcript}\n\n**Page:** ${page_url || 'Not specified'}${ctx}`,
              priority: 'medium',
              page_url: page_url || '',
              reporter: 'Voice Reporter',
              attachments,
            }),
          });
          if (submitResp.ok) {
            const result = await submitResp.json();
            return res.json({
              bugs: [{ title: transcript.slice(0, 80), what_happened: transcript, expected: '', steps: null, severity: 'medium' }],
              transcript,
              tickets: [{ title: transcript.slice(0, 80), ticket_id: result.id || result.ticket_id }],
              submitted: true,
              fallback: reasonNote,
            });
          }
          const errBody = await submitResp.text();
          console.error('[BugReporter] Fallback raw submit failed:', submitResp.status, errBody.slice(0, 200));
          return res.status(502).json({ error: 'Could not file the report. Please try again.' });
        } catch (fbErr) {
          console.error('[BugReporter] Fallback raw submit error:', fbErr.message);
          return res.status(502).json({ error: 'Network error. Please try again.' });
        }
      }

      if (!jsonMatch) return fallbackRawSubmit('no JSON in response');

      let result;
      try { result = JSON.parse(jsonMatch[0]); }
      catch (parseErr) { return fallbackRawSubmit('JSON parse error'); }

      if (result.error) return fallbackRawSubmit('parser said: ' + String(result.error).slice(0, 80));

      const bugs = result.bugs || [result];

      // Auto-submit each bug to Artificer webhook
      const tickets = [];
      const submitErrors = [];
      if (!webhookUrl || !webhookKey) {
        submitErrors.push(`Missing webhook config: url=${!!webhookUrl}, key=${!!webhookKey}`);
        console.error('[BugReporter] ' + submitErrors[0]);
      } else {
        for (const bug of bugs) {
          try {
            const description = [
              bug.what_happened ? `**What happened:** ${bug.what_happened}` : '',
              bug.expected ? `**Expected:** ${bug.expected}` : '',
              bug.steps ? `**Steps:** ${bug.steps}` : '',
              `**Page:** ${page_url || 'Not specified'}${ctx}`,
              `\n---\n**Raw transcript:** ${transcript}`,
            ].filter(Boolean).join('\n\n');

            const submitResp = await fetch(webhookUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-API-Key': webhookKey,
                'Authorization': 'Bearer ' + webhookKey,
              },
              body: JSON.stringify({
                source: reqSource || source,
                project_id: projectId || undefined,
                title: bug.title || 'Voice bug report',
                description,
                priority: bug.severity === 'critical' ? 'critical' : bug.severity === 'low' ? 'feature_request' : 'medium',
                page_url: page_url || '',
                reporter: 'Voice Reporter',
                attachments,   // [ticket-1848] each ticket of a split report carries the screenshot
              }),
            });

            if (submitResp.ok) {
              const ticketResult = await submitResp.json();
              tickets.push({ title: bug.title, ticket_id: ticketResult.id || ticketResult.ticket_id });
              console.log(`[BugReporter] Ticket #${ticketResult.id || ticketResult.ticket_id} created for "${bug.title}"`);
            } else {
              const errBody = await submitResp.text();
              const msg = `Webhook returned ${submitResp.status}: ${errBody.slice(0, 200)}`;
              submitErrors.push(msg);
              console.error('[BugReporter] ' + msg);
            }
          } catch (submitErr) {
            submitErrors.push('Submit error: ' + submitErr.message);
            console.error('[BugReporter] Ticket submit failed:', submitErr.message);
          }
        }
      }

      // Log API usage if pool is available (only when the host app gave no onUsage, which
      // already logged this call above, including the fallback paths)
      try {
        const pool = req.app?.locals?.pool;
        if (pool && typeof onUsage !== 'function') {
          await pool.query(
            `INSERT INTO api_usage (app, user_label, model, input_tokens, output_tokens, endpoint)
             VALUES ($1, $2, $3, $4, $5, '/api/voice-bug-report')`,
            [source, 'voice-bug', apiData.model || 'claude-sonnet', apiData.usage?.input_tokens || 0, apiData.usage?.output_tokens || 0]
          );
        }
      } catch (logErr) { /* silent */ }

      res.json({
        bugs,
        transcript,
        tickets,
        submitted: tickets.length > 0,
        submit_errors: submitErrors.length > 0 ? submitErrors : undefined,
      });
    } catch (err) {
      console.error('[BugReporter] Error:', err.message);
      res.status(500).json({ error: 'Failed to process bug report' });
    }
  });

  return router;
};

// [ticket-1848] for an app's own wrapper around the route (extra cleaning, its own limits)
module.exports.cleanElement = cleanElement;
module.exports.cleanScreenshot = cleanScreenshot;
