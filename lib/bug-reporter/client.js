/**
 * AI Bug Reporter — client-side drop-in [ticket-904 / Site-OS bug button]
 *
 * Add to any page:
 *   <script src="/js/ai-bug-reporter.js" data-source="site-os" data-mode="staff"></script>
 *
 * Modes:
 *   staff  — pinned widget (admin/PM). Mic + textarea. Keeps recording
 *            as the user clicks around the SPA. Click "Done" to send
 *            the transcript to Claude for parsing into N tickets.
 *            Session persists in localStorage across page reloads so
 *            cross-SPA navigation (admin → pm) doesn't lose work.
 *   client — simple modal. Title + description + Send. No mic, no
 *            Claude split — one ticket per submission.
 *
 * Config via data attributes:
 *   data-source       — project identifier (e.g. "site-os")
 *   data-mode         — "staff" (default) | "client"
 *   data-accent-color — accent color (default: #d4840a)
 *   data-api-url      — endpoint (default: /api/voice-bug-report)
 *   data-fallback-url — endpoint to retry if the local one 500s
 *   data-hide-button  — "true" hides the floating button (open with window.openBugReporter())
 *   data-pin          — "true" adds "Point at it": tap the thing on the page the report is about [ticket-1848]
 *   data-screenshot   — "true" adds a screenshot: pick or paste a picture, or capture the screen where the
 *                       browser can (desktop); sent as the ticket's attachment [ticket-1848]
 *   data-screenshot-max — largest screenshot in bytes after downscaling (default 1572864, 1.5 MB)
 *
 * Optional page hook: window.bugReporterRegion(el) (a short name for the part of the page a pinned element sits in;
 * without it, the nearest labelled section/dialog/landmark or [data-bug-region] is used).
 *
 * Safety net: the raw transcript is always carried into the ticket
 * description even if Claude returns junk, so we never lose user
 * input to an upstream failure.
 */

(function() {
  'use strict';

  var script = document.currentScript || document.querySelector('script[data-source]');
  var CONFIG = {
    source: (script && script.dataset.source) || 'unknown',
    mode: (script && script.dataset.mode) === 'client' ? 'client' : 'staff',
    apiUrl: (script && script.dataset.apiUrl) || '/api/voice-bug-report',
    fallbackUrl: (script && script.dataset.fallbackUrl) || 'https://artificer.systems/api/voice-bug-report',
    accentColor: (script && script.dataset.accentColor) || '#d4840a',
    hideButton: script && script.dataset.hideButton === 'true',
    pin: !!script && script.dataset.pin === 'true',
    screenshot: !!script && script.dataset.screenshot === 'true',
    maxShotBytes: (script && Number(script.dataset.screenshotMax)) || 1572864,
  };

  var STORAGE_KEY = 'siteos-bug-report-v1-' + CONFIG.source;
  var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  var hasSpeech = !!SpeechRecognition;

  function loadSession() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (s && typeof s === 'object') return s;
    } catch (_) {}
    return null;
  }

  function saveSession(s) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (_) {}
  }

  function clearSession() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ─────────────────────────────────────────────────────────────
  // Styles — shared shell, mode-specific tweaks
  // ─────────────────────────────────────────────────────────────
  function injectStyles() {
    if (document.getElementById('abr-styles')) return;
    var style = document.createElement('style');
    style.id = 'abr-styles';
    style.textContent = [
      // [overlap fix] Toasts sit at bottom:24px right:24px — bug button
      // lifted to bottom:84px so it stays above incoming toast slides.
      '.abr-btn {',
      '  position: fixed; bottom: 84px; right: 20px;',
      '  width: 48px; height: 48px; border-radius: 50%;',
      '  background: ' + CONFIG.accentColor + '; color: #fff;',
      '  border: none; cursor: pointer; z-index: 99999;',
      '  display: flex; align-items: center; justify-content: center;',
      '  box-shadow: 0 4px 16px rgba(0,0,0,0.25);',
      '  transition: transform 0.15s, box-shadow 0.15s;',
      '  font-size: 1.25rem;',
      '  font-family: system-ui, -apple-system, sans-serif;',
      '}',
      '.abr-btn:hover { transform: scale(1.06); box-shadow: 0 6px 22px rgba(0,0,0,0.35); }',
      '.abr-btn.active { background: #b41e1e; animation: abr-pulse 1.6s ease-in-out infinite; }',
      '@keyframes abr-pulse {',
      '  0%, 100% { box-shadow: 0 0 0 0 rgba(180,30,30,0.5); }',
      '  50%      { box-shadow: 0 0 0 10px rgba(180,30,30,0); }',
      '}',
      // Staff widget (pinned, non-modal). Lifted to bottom:144px to
      // sit above both the bug button (84px) and any toast (24px).
      '.abr-panel {',
      '  display: none; position: fixed; bottom: 144px; right: 20px;',
      '  width: 360px; max-width: calc(100vw - 40px); max-height: 70vh;',
      '  background: #1C2B3A; color: #fff; border-radius: 14px;',
      '  box-shadow: 0 18px 60px rgba(0,0,0,0.4); z-index: 99998;',
      '  font-family: system-ui, -apple-system, "DM Sans", sans-serif;',
      '  overflow: hidden; flex-direction: column;',
      '}',
      '.abr-panel.open { display: flex; }',
      '.abr-panel-head {',
      '  display: flex; align-items: center; justify-content: space-between;',
      '  padding: 14px 16px; border-bottom: 1px solid rgba(255,255,255,0.08);',
      '}',
      '.abr-panel-title { font-size: 0.92rem; font-weight: 600; }',
      '.abr-panel-close {',
      '  background: none; border: none; color: rgba(255,255,255,0.6);',
      '  font-size: 1.4rem; cursor: pointer; padding: 0; line-height: 1;',
      '}',
      '.abr-panel-close:hover { color: #fff; }',
      '.abr-panel-body { padding: 14px 16px; flex: 1; overflow-y: auto; }',
      '.abr-controls { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }',
      '.abr-mic {',
      '  width: 42px; height: 42px; border-radius: 50%;',
      '  background: ' + CONFIG.accentColor + '; color: #fff;',
      '  border: none; cursor: pointer; flex-shrink: 0;',
      '  display: flex; align-items: center; justify-content: center; font-size: 1.05rem;',
      '  transition: background 0.15s, transform 0.15s;',
      '}',
      '.abr-mic:hover { transform: scale(1.05); }',
      '.abr-mic.recording { background: #b41e1e; animation: abr-pulse 1.4s ease-in-out infinite; }',
      '.abr-mic:disabled { opacity: 0.5; cursor: not-allowed; }',
      '.abr-status {',
      '  font-size: 0.78rem; color: rgba(255,255,255,0.55);',
      '  flex: 1; min-height: 1em;',
      '}',
      '.abr-status.err { color: #f87171; }',
      '.abr-status.ok { color: #6ee7b7; }',
      '.abr-transcript {',
      '  width: 100%; min-height: 120px; max-height: 220px; resize: vertical;',
      '  background: rgba(255,255,255,0.06); color: #fff;',
      '  border: 1px solid rgba(255,255,255,0.12); border-radius: 8px;',
      '  padding: 10px 12px; font-family: inherit; font-size: 0.88rem;',
      '  outline: none; line-height: 1.5;',
      '}',
      '.abr-transcript:focus { border-color: ' + CONFIG.accentColor + '; }',
      '.abr-transcript::placeholder { color: rgba(255,255,255,0.3); }',
      '.abr-actions {',
      '  display: flex; gap: 8px; padding: 12px 16px;',
      '  border-top: 1px solid rgba(255,255,255,0.08);',
      '}',
      '.abr-actions button {',
      '  padding: 8px 16px; border-radius: 8px; border: none;',
      '  font-size: 0.82rem; font-weight: 600; cursor: pointer; font-family: inherit;',
      '  transition: opacity 0.15s, background 0.15s;',
      '}',
      '.abr-actions button:disabled { opacity: 0.5; cursor: not-allowed; }',
      '.abr-discard {',
      '  background: transparent; color: rgba(255,255,255,0.55);',
      '  border: 1px solid rgba(255,255,255,0.15) !important;',
      '}',
      '.abr-discard:hover { color: #fff; border-color: rgba(255,255,255,0.35) !important; }',
      '.abr-done {',
      '  background: ' + CONFIG.accentColor + '; color: #fff; margin-left: auto;',
      '}',
      '.abr-done:hover { opacity: 0.9; }',
      '.abr-results { font-size: 0.82rem; line-height: 1.5; }',
      '.abr-results .row { padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.08); }',
      '.abr-results .row:last-child { border-bottom: none; }',
      '.abr-results .title { font-weight: 600; color: #fff; }',
      '.abr-results .meta { font-size: 0.74rem; color: rgba(255,255,255,0.5); margin-top: 2px; }',
      // Client modal
      '.abr-modal {',
      '  display: none; position: fixed; inset: 0; z-index: 100000;',
      '  background: rgba(0,0,0,0.55); align-items: center; justify-content: center; padding: 16px;',
      '  font-family: system-ui, -apple-system, "DM Sans", sans-serif;',
      '}',
      '.abr-modal.open { display: flex; }',
      '.abr-modal-card {',
      '  background: #fff; color: #1C2B3A; border-radius: 14px;',
      '  max-width: 440px; width: 100%; padding: 22px;',
      '  box-shadow: 0 16px 50px rgba(0,0,0,0.25);',
      '}',
      '.abr-modal-card h3 { margin: 0 0 4px; font-size: 1.1rem; }',
      '.abr-modal-card p { margin: 0 0 16px; font-size: 0.85rem; color: #6B7280; }',
      '.abr-modal-card label {',
      '  display: block; font-size: 0.72rem; text-transform: uppercase;',
      '  letter-spacing: 0.1em; color: #6B7280; font-weight: 600;',
      '  margin: 12px 0 4px;',
      '}',
      '.abr-modal-card input, .abr-modal-card textarea {',
      '  width: 100%; padding: 8px 12px; border: 1.5px solid #E5E7EB;',
      '  border-radius: 8px; font-family: inherit; font-size: 0.9rem;',
      '  outline: none; color: #1C2B3A; background: #fff;',
      '}',
      '.abr-modal-card input:focus, .abr-modal-card textarea:focus { border-color: ' + CONFIG.accentColor + '; }',
      '.abr-modal-card textarea { min-height: 110px; resize: vertical; }',
      '.abr-modal-err { color: #b41e1e; font-size: 0.78rem; margin-top: 8px; min-height: 1em; }',
      '.abr-modal-actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 16px; }',
      '.abr-modal-actions button {',
      '  padding: 8px 16px; border-radius: 8px; border: none;',
      '  font-size: 0.82rem; font-weight: 600; cursor: pointer; font-family: inherit;',
      '}',
      '.abr-modal-cancel { background: #fff; color: #6B7280; border: 1.5px solid #E5E7EB !important; }',
      '.abr-modal-send { background: ' + CONFIG.accentColor + '; color: #fff; }',
      '.abr-modal-send:disabled { opacity: 0.5; cursor: not-allowed; }',
      // [ticket-1848] pin and screenshot: tools under the text, then what is attached
      '.abr-panel.abr-away, .abr-modal.abr-away { display: none !important; }',
      '.abr-extras { margin-top: 10px; }',
      '.abr-tools { display: flex; flex-wrap: wrap; gap: 6px; }',
      '.abr-tool {',
      '  padding: 6px 11px; border-radius: 999px; font: inherit; font-size: 0.76rem; font-weight: 600;',
      '  color: inherit; background: rgba(127,127,127,0.14); border: 1px solid rgba(127,127,127,0.42); cursor: pointer;',
      '}',
      '.abr-tool:hover { border-color: ' + CONFIG.accentColor + '; }',
      '.abr-attached { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 10px; }',
      '.abr-attached:empty { display: none; }',
      '.abr-chip {',
      '  display: inline-flex; align-items: center; gap: 6px; max-width: 100%; padding: 3px 3px 3px 10px;',
      '  border-radius: 999px; font-size: 0.76rem; border: 1px solid ' + CONFIG.accentColor + '; background: rgba(127,127,127,0.14);',
      '}',
      '.abr-chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
      '.abr-x {',
      '  width: 22px; height: 22px; border-radius: 50%; border: none; padding: 0; flex-shrink: 0;',
      '  background: rgba(127,127,127,0.3); color: inherit; cursor: pointer; font-size: 0.95rem; line-height: 22px;',
      '}',
      '.abr-thumb { position: relative; display: inline-block; }',
      '.abr-thumb img { display: block; height: 56px; max-width: 120px; object-fit: cover; border-radius: 6px; border: 1px solid rgba(127,127,127,0.45); }',
      '.abr-thumb .abr-x { position: absolute; top: -8px; right: -8px; background: #333; color: #fff; }',
      '.abr-xmsg { font-size: 0.76rem; color: #e25555; margin-top: 6px; }',
      '.abr-xmsg:empty { display: none; }',
      '.abr-pickbar {',
      '  position: fixed; top: 10px; left: 50%; transform: translateX(-50%); z-index: 2147483647;',
      '  display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 14px; border-radius: 999px;',
      '  background: #1C2B3A; color: #fff; font: 600 0.86rem system-ui, -apple-system, sans-serif;',
      '  box-shadow: 0 6px 24px rgba(0,0,0,0.35); max-width: calc(100vw - 20px); white-space: nowrap;',
      '}',
      '.abr-pickbar button {',
      '  padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.35);',
      '  background: transparent; color: #fff; font: inherit; cursor: pointer;',
      '}',
      '.abr-pickbox {',
      '  position: fixed; z-index: 2147483646; pointer-events: none; display: none; border-radius: 4px;',
      '  outline: 3px solid ' + CONFIG.accentColor + '; outline-offset: 1px; background: rgba(255,255,255,0.08);',
      '  box-shadow: 0 0 0 1px rgba(0,0,0,0.5);',
      '}',
      'html.abr-picking, html.abr-picking * { cursor: crosshair !important; }',
    ].join('\n');
    document.head.appendChild(style);
  }

  // ─────────────────────────────────────────────────────────────
  // Staff mode — pinned widget with persistent session
  // ─────────────────────────────────────────────────────────────
  var staff = {
    btn: null, panel: null, mic: null, statusEl: null, transcript: null,
    doneBtn: null, discardBtn: null,
    recognition: null, listening: false, restartRequested: false,
    processing: false,
  };

  function injectStaffWidget() {
    if (!CONFIG.hideButton) {
      staff.btn = document.createElement('button');
      staff.btn.className = 'abr-btn';
      staff.btn.title = 'Report a bug';
      staff.btn.innerHTML = '🐛';
      staff.btn.onclick = togglePanel;
      document.body.appendChild(staff.btn);
    }

    staff.panel = document.createElement('div');
    staff.panel.className = 'abr-panel';
    staff.panel.innerHTML =
      '<div class="abr-panel-head">' +
        '<div class="abr-panel-title">Report a bug</div>' +
        '<button class="abr-panel-close" title="Hide (your transcript is saved)">&times;</button>' +
      '</div>' +
      '<div class="abr-panel-body">' +
        '<div class="abr-controls">' +
          (hasSpeech
            ? '<button class="abr-mic" title="Record (mic stays open as you move around)">🎤</button>'
            : '') +
          '<div class="abr-status">' +
            (hasSpeech ? 'Tap mic, or just type. The mic stays on as you move around.' : 'Type the bug below.') +
          '</div>' +
        '</div>' +
        '<textarea class="abr-transcript" placeholder="What went wrong? Describe one or many issues. They get split into tickets on submit. The raw text is always saved as a safety net."></textarea>' +
        '<div class="abr-results" id="abrResults" style="display:none;margin-top:10px"></div>' +
      '</div>' +
      '<div class="abr-actions">' +
        '<button class="abr-discard" title="Discard the session">Discard</button>' +
        '<button class="abr-done">Send report</button>' +
      '</div>';
    document.body.appendChild(staff.panel);

    staff.mic        = staff.panel.querySelector('.abr-mic');
    staff.statusEl   = staff.panel.querySelector('.abr-status');
    staff.transcript = staff.panel.querySelector('.abr-transcript');
    staff.doneBtn    = staff.panel.querySelector('.abr-done');
    staff.discardBtn = staff.panel.querySelector('.abr-discard');
    var closeBtn     = staff.panel.querySelector('.abr-panel-close');

    if (staff.mic) staff.mic.onclick = staffToggleMic;
    closeBtn.onclick = hidePanel;
    staff.doneBtn.onclick = staffFinishAndSubmit;
    staff.discardBtn.onclick = staffDiscard;
    staff.transcript.addEventListener('input', persistStaffSession);
    var staffExtras = buildExtras(staff.panel);
    if (staffExtras) staff.panel.querySelector('.abr-panel-body').insertBefore(staffExtras, document.getElementById('abrResults'));

    // Restore prior session if present
    var existing = loadSession();
    if (existing && existing.mode === 'staff' && existing.transcript) {
      staff.transcript.value = existing.transcript;
      if (existing.panelOpen) showPanel(false);
      setStatus('Resumed. Tap mic to keep recording, or tap Send report.', null);
    }
  }

  function togglePanel() {
    if (staff.panel.classList.contains('open')) hidePanel();
    else showPanel(true);
  }

  function showPanel(persistFlag) {
    staff.panel.classList.add('open');
    if (persistFlag) persistStaffSession();
  }

  function hidePanel() {
    staff.panel.classList.remove('open');
    var s = loadSession() || { mode: 'staff' };
    s.panelOpen = false;
    saveSession(s);
  }

  function setStatus(msg, kind) {
    staff.statusEl.textContent = msg || '';
    staff.statusEl.classList.remove('err', 'ok');
    if (kind === 'err') staff.statusEl.classList.add('err');
    if (kind === 'ok') staff.statusEl.classList.add('ok');
  }

  function persistStaffSession() {
    saveSession({
      mode: 'staff',
      transcript: staff.transcript.value,
      panelOpen: staff.panel.classList.contains('open'),
      ts: Date.now(),
    });
  }

  function staffToggleMic() {
    if (!hasSpeech) return;
    if (staff.listening) {
      staff.restartRequested = false;
      try { staff.recognition && staff.recognition.stop(); } catch (_) {}
      staff.listening = false;
      staff.mic.classList.remove('recording');
      staff.btn && staff.btn.classList.remove('active');
      setStatus('Paused. Tap mic to resume, or tap Send report.', null);
      return;
    }
    startStaffRecognition();
  }

  function startStaffRecognition() {
    try {
      staff.recognition = new SpeechRecognition();
    } catch (err) {
      setStatus('Speech is not supported here. Type instead.', 'err');
      return;
    }
    staff.recognition.continuous = true;
    staff.recognition.interimResults = false;
    staff.recognition.lang = 'en-CA';

    staff.recognition.onresult = function(event) {
      for (var i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          var text = event.results[i][0].transcript.trim();
          if (text) {
            var cur = staff.transcript.value;
            staff.transcript.value = cur ? (cur.replace(/\s+$/, '') + ' ' + text) : text;
            persistStaffSession();
          }
        }
      }
    };

    staff.recognition.onerror = function(event) {
      if (event.error === 'not-allowed') {
        setStatus('Mic access denied. Type the report instead.', 'err');
      } else if (event.error === 'no-speech') {
        // Silence — recognition will end and we'll auto-restart below.
      } else {
        setStatus('Mic error: ' + event.error + '. Type or retry.', 'err');
      }
    };

    staff.recognition.onend = function() {
      // Web Speech auto-stops after a pause; restart if we still want to listen.
      if (staff.restartRequested) {
        try { staff.recognition.start(); } catch (_) {}
      } else {
        staff.listening = false;
        staff.mic.classList.remove('recording');
        staff.btn && staff.btn.classList.remove('active');
      }
    };

    try {
      staff.recognition.start();
      staff.listening = true;
      staff.restartRequested = true;
      staff.mic.classList.add('recording');
      staff.btn && staff.btn.classList.add('active');
      setStatus('Listening. Keep using the site, the mic stays on.', 'ok');
    } catch (err) {
      setStatus('Could not start mic: ' + err.message, 'err');
    }
  }

  function staffDiscard() {
    if (!confirm('Discard the current bug-report session? The transcript will be lost.')) return;
    staff.restartRequested = false;
    try { staff.recognition && staff.recognition.stop(); } catch (_) {}
    staff.listening = false;
    staff.transcript.value = '';
    clearExtras();
    staff.mic && staff.mic.classList.remove('recording');
    staff.btn && staff.btn.classList.remove('active');
    document.getElementById('abrResults').style.display = 'none';
    document.getElementById('abrResults').innerHTML = '';
    setStatus(hasSpeech ? 'Tap mic, or just type. The mic stays on as you move around.' : 'Type the bug below.', null);
    clearSession();
    hidePanel();
  }

  function staffFinishAndSubmit() {
    var text = staff.transcript.value.trim();
    if (!text) { setStatus('Nothing to send. Record or type something first.', 'err'); return; }
    if (staff.processing) return;

    // Stop the mic before submission
    staff.restartRequested = false;
    try { staff.recognition && staff.recognition.stop(); } catch (_) {}
    staff.listening = false;
    staff.mic && staff.mic.classList.remove('recording');
    staff.btn && staff.btn.classList.remove('active');

    staff.processing = true;
    staff.doneBtn.disabled = true;
    staff.discardBtn.disabled = true;
    setStatus('Sending your report…', null);

    var payload = JSON.stringify(withExtras({
      transcript: text,
      source: CONFIG.source,
      page_url: window.location.href,
    }));

    tryEndpoint(CONFIG.apiUrl, payload, false)
      .then(handleSubmitResult)
      .catch(function(err) {
        setStatus('Submission failed: ' + err.message + '. Your words are saved here. Tap Send report again.', 'err');
        staff.processing = false;
        staff.doneBtn.disabled = false;
        staff.discardBtn.disabled = false;
      });
  }

  function handleSubmitResult(data) {
    staff.processing = false;
    staff.doneBtn.disabled = false;
    staff.discardBtn.disabled = false;
    var resultsEl = document.getElementById('abrResults');
    resultsEl.style.display = 'block';

    if (data && data.tickets && data.tickets.length > 0) {
      var ticketHtml = data.tickets.map(function(t) {
        return '<div class="row"><div class="title">' + escapeHtml(t.title || 'Bug') + '</div>' +
               '<div class="meta">Ticket #' + escapeHtml(t.ticket_id || '?') + '</div></div>';
      }).join('');
      resultsEl.innerHTML = ticketHtml;
      setStatus('Filed ' + data.tickets.length + ' ticket' + (data.tickets.length === 1 ? '' : 's') + '. You can close this panel.', 'ok');
      // Clear the local session — work is in Artificer now
      staff.transcript.value = '';
      clearSession();
      clearExtras();
      // Swap Done for a Close affordance
      staff.doneBtn.textContent = 'Close';
      staff.doneBtn.onclick = function() {
        resultsEl.style.display = 'none';
        resultsEl.innerHTML = '';
        staff.doneBtn.textContent = 'Send report';
        staff.doneBtn.onclick = staffFinishAndSubmit;
        setStatus(hasSpeech ? 'Tap mic, or just type. The mic stays on as you move around.' : 'Type the bug below.', null);
        hidePanel();
      };
    } else if (data && data.error) {
      // Claude / parser said "could not understand" — fall back to a
      // single raw-transcript ticket attempted on the server side.
      // The server already tries this when anthropicKey is missing;
      // surface the error so the user can edit + retry.
      setStatus(data.error + '. Edit the text and tap Send report again.', 'err');
      resultsEl.innerHTML = '';
      resultsEl.style.display = 'none';
    } else if (data && data.submit_errors && data.submit_errors.length > 0) {
      // Claude parsed fine but the Artificer webhook rejected the
      // submit(s). Surface the first reason so it's actionable
      // instead of "check Artificer."
      var n = (data.bugs && data.bugs.length) || 0;
      setStatus('Parsed ' + n + ' bug' + (n === 1 ? '' : 's') +
                ' but Artificer rejected the submit: ' + data.submit_errors[0] +
                '. Fix on Artificer side, then tap Send report to retry.', 'err');
      resultsEl.innerHTML = data.submit_errors.map(function(e) {
        return '<div class="row"><div class="title">Submit error</div><div class="meta">' + escapeHtml(e) + '</div></div>';
      }).join('');
    } else {
      setStatus('No tickets created: likely a webhook auth or shape mismatch on Artificer. Check the server’s [BugReporter] log lines. Tap Send report to retry.', 'err');
      resultsEl.style.display = 'none';
    }
  }

  function tryEndpoint(url, payload, isRetry) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    }).then(function(resp) {
      // [ticket-1848] only a server failure (5xx) is retried at the fallback; a refusal (a bad screenshot, too many
      // reports) is not, and its own words are shown
      if (resp.status >= 500 && !isRetry && CONFIG.fallbackUrl && url !== CONFIG.fallbackUrl) {
        return tryEndpoint(CONFIG.fallbackUrl, payload, true);
      }
      if (!resp.ok) {
        return resp.json().catch(function() { return null; }).then(function(b) {
          throw new Error((b && typeof b.error === 'string' && b.error.replace(/\.$/, '')) || ('Server returned ' + resp.status));
        });
      }
      return resp.json();
    });
  }

  // ─────────────────────────────────────────────────────────────
  // Client mode — simple modal, one ticket per submission
  // ─────────────────────────────────────────────────────────────
  var client = { btn: null, modal: null, title: null, desc: null, err: null, sendBtn: null };

  function injectClientModal() {
    if (!CONFIG.hideButton) {
      client.btn = document.createElement('button');
      client.btn.className = 'abr-btn';
      client.btn.title = 'Report a problem';
      client.btn.innerHTML = '❓';
      client.btn.onclick = openClientModal;
      document.body.appendChild(client.btn);
    }

    client.modal = document.createElement('div');
    client.modal.className = 'abr-modal';
    client.modal.innerHTML =
      '<div class="abr-modal-card">' +
        '<h3>Something off?</h3>' +
        '<p>Tell us what you saw and we&rsquo;ll get on it. We respond within one business day.</p>' +
        '<label for="abrCliTitle">Short summary</label>' +
        '<input id="abrCliTitle" type="text" maxlength="120" placeholder="e.g. The Updates feed wouldn&rsquo;t load">' +
        '<label for="abrCliDesc">What happened?</label>' +
        '<textarea id="abrCliDesc" maxlength="2000" placeholder="Describe what you were doing and what went wrong."></textarea>' +
        '<div class="abr-modal-err" id="abrCliErr"></div>' +
        '<div class="abr-modal-actions">' +
          '<button class="abr-modal-cancel">Cancel</button>' +
          '<button class="abr-modal-send">Send to the team</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(client.modal);
    var clientExtras = buildExtras(client.modal);
    if (clientExtras) client.modal.querySelector('.abr-modal-card').insertBefore(clientExtras, client.modal.querySelector('#abrCliErr'));

    client.title = client.modal.querySelector('#abrCliTitle');
    client.desc = client.modal.querySelector('#abrCliDesc');
    client.err = client.modal.querySelector('#abrCliErr');
    client.sendBtn = client.modal.querySelector('.abr-modal-send');
    var cancelBtn = client.modal.querySelector('.abr-modal-cancel');

    cancelBtn.onclick = closeClientModal;
    client.sendBtn.onclick = sendClientReport;
    client.modal.onclick = function(e) { if (e.target === client.modal) closeClientModal(); };
  }

  function openClientModal() {
    client.err.textContent = '';
    client.modal.classList.add('open');
    setTimeout(function(){ client.title && client.title.focus(); }, 50);
  }

  function closeClientModal() {
    client.modal.classList.remove('open');
  }

  function sendClientReport() {
    var title = (client.title.value || '').trim();
    var desc = (client.desc.value || '').trim();
    if (!desc) { client.err.textContent = 'Please describe what happened.'; return; }
    client.err.textContent = '';
    client.sendBtn.disabled = true;
    var prior = client.sendBtn.textContent;
    client.sendBtn.textContent = 'Sending…';

    // Stitch title + description into the transcript field. Backend
    // (mode=client) treats this as a single ticket and skips the
    // Claude split — see lib/bug-reporter/index.js.
    var transcript = title ? (title + '\n\n' + desc) : desc;
    var payload = JSON.stringify(withExtras({
      transcript: transcript,
      source: CONFIG.source,
      page_url: window.location.href,
      mode: 'client',
      client_title: title || null,
    }));

    tryEndpoint(CONFIG.apiUrl, payload, false)
      .then(function(data) {
        var ticketId = (data && data.tickets && data.tickets[0] && data.tickets[0].ticket_id) || null;
        client.err.style.color = '#228b6c';
        client.err.textContent = ticketId
          ? ('Thanks, we received it (#' + ticketId + '). We’ll be in touch.')
          : 'Thanks, we received it. We’ll be in touch.';
        client.title.value = '';
        client.desc.value = '';
        clearExtras();
        setTimeout(function() {
          closeClientModal();
          client.err.style.color = '';
          client.err.textContent = '';
        }, 1800);
      })
      .catch(function(err) {
        client.err.style.color = '';
        client.err.textContent = 'Could not send: ' + err.message + '. Try again or email us.';
      })
      .then(function() {
        client.sendBtn.disabled = false;
        client.sendBtn.textContent = prior;
      });
  }

  // ─────────────────────────────────────────────────────────────
  // [ticket-1848] Pin an element ("Point at it") and add a screenshot.
  // Opt-in per page (data-pin, data-screenshot). Shared by both modes: one report UI per page.
  // While picking or capturing, the panel/modal keeps its "open" class and is only hidden (abr-away), so a page
  // watching "is a report open?" sees no change.
  // ─────────────────────────────────────────────────────────────
  var extra = { element: null, node: null, shot: null };
  var ui = null;     // { container, attached, msg, file }
  var pick = null;   // pick mode state while it runs
  var MAX_SIDE = 1600;

  function make(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function buildExtras(container) {
    if (!CONFIG.pin && !CONFIG.screenshot) return null;
    // screen capture: where the browser has it, and not on a touch-only device (phones take their own screenshot)
    var touchOnly = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches);
    var canCapture = CONFIG.screenshot && !touchOnly && !!(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function');
    var wrap = make('div', 'abr-extras');
    var tools = make('div', 'abr-tools');
    var attached = make('div', 'abr-attached');
    var msg = make('div', 'abr-xmsg');
    msg.setAttribute('role', 'status');
    wrap.appendChild(tools); wrap.appendChild(attached); wrap.appendChild(msg);
    ui = { container: container, attached: attached, msg: msg, file: null };
    if (CONFIG.pin) {
      var pinBtn = make('button', 'abr-tool abr-pin', 'Point at it');
      pinBtn.type = 'button';
      pinBtn.title = 'Tap the thing on the page you mean';
      pinBtn.onclick = startPick;
      tools.appendChild(pinBtn);
    }
    if (CONFIG.screenshot) {
      var file = make('input');
      file.type = 'file'; file.accept = 'image/*'; file.hidden = true;
      file.onchange = function() { takeImageFile(file.files && file.files[0]); };
      ui.file = file;
      var shotBtn = make('button', 'abr-tool abr-shot', 'Add a screenshot');
      shotBtn.type = 'button';
      shotBtn.onclick = function() { file.value = ''; file.click(); };
      tools.appendChild(shotBtn);
      if (canCapture) {
        var capBtn = make('button', 'abr-tool abr-cap', 'Capture this screen');
        capBtn.type = 'button';
        capBtn.onclick = captureScreen;
        tools.appendChild(capBtn);
      }
      tools.appendChild(file);
      // a picture pasted anywhere in the report (the text box included) becomes the screenshot; text pastes as usual
      container.addEventListener('paste', onPaste);
    }
    return wrap;
  }

  function setMsg(t) { if (ui) ui.msg.textContent = t || ''; }

  function withExtras(p) {
    if (extra.element) p.element = extra.element;
    if (extra.shot) p.screenshot = { name: extra.shot.name, type: extra.shot.type, data: extra.shot.data };
    return p;
  }

  function clearExtras() {
    extra.element = null; extra.node = null; extra.shot = null;
    setMsg('');
    renderExtras();
  }

  function renderExtras() {
    if (!ui) return;
    while (ui.attached.firstChild) ui.attached.removeChild(ui.attached.firstChild);
    if (extra.element) {
      var chip = make('span', 'abr-chip');
      var name = extra.element.label || extra.element.tag || 'element';
      chip.appendChild(make('span', null, 'Pinned: ' + (name.length > 40 ? name.slice(0, 39) + '\u2026' : name)));
      chip.title = extra.element.selector || '';
      var x = make('button', 'abr-x', '\u00d7');
      x.type = 'button';
      x.setAttribute('aria-label', 'Remove the pin');
      x.onclick = function() { extra.element = null; extra.node = null; renderExtras(); };
      chip.appendChild(x);
      ui.attached.appendChild(chip);
    }
    if (extra.shot) {
      var thumb = make('span', 'abr-thumb');
      var img = make('img');
      img.src = extra.shot.url;
      img.alt = 'Screenshot';
      thumb.appendChild(img);
      var x2 = make('button', 'abr-x', '\u00d7');
      x2.type = 'button';
      x2.setAttribute('aria-label', 'Remove the screenshot');
      x2.onclick = function() { extra.shot = null; renderExtras(); };
      thumb.appendChild(x2);
      ui.attached.appendChild(thumb);
    }
  }

  // ---- Point at it ----
  // Every pointer, mouse, touch and click event is caught first (window, capture phase) and stopped, so the tap never
  // reaches the page: nothing is pressed, followed or focused. Touch still scrolls. Escape or Cancel leaves.
  var PICK_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mousemove', 'mouseup',
    'touchstart', 'touchmove', 'touchend', 'click', 'dblclick', 'auxclick', 'contextmenu'];
  // touch events are not cancelled (that would stop scrolling and the click that ends the pick); moves only watched
  var PICK_NO_CANCEL = { touchstart: 1, touchmove: 1, touchend: 1, pointermove: 1, mousemove: 1, pointercancel: 1 };
  var INTERACTIVE = 'a[href], button, input, select, textarea, label, summary, [role="button"], [role="link"], [role="tab"],' +
    ' [role="menuitem"], [role="checkbox"], [role="switch"], [role="slider"], [role="option"], [contenteditable=""], [contenteditable="true"]';

  function startPick() {
    if (pick || !ui) return;
    setMsg('');
    var box = make('div', 'abr-pickbox');
    var bar = make('div', 'abr-pickbar');
    bar.setAttribute('role', 'dialog');
    bar.setAttribute('aria-label', 'Point at it');
    var say = make('span', null, 'Tap the thing you mean');
    bar.appendChild(say);
    // "Look around" lets the page work as usual (swipe to another screen, open a menu) until "Point" is tapped
    var roam = make('button', null, 'Look around');
    roam.type = 'button';
    roam.onclick = function() {
      if (!pick || pick.ending) return;
      pick.roam = !pick.roam;
      pick.down = null;
      highlight(null);
      say.textContent = pick.roam ? 'Go to it, then tap Point' : 'Tap the thing you mean';
      roam.textContent = pick.roam ? 'Point' : 'Look around';
      document.documentElement.classList.toggle('abr-picking', !pick.roam);
    };
    bar.appendChild(roam);
    var cancel = make('button', null, 'Cancel');
    cancel.type = 'button';
    cancel.onclick = function() { endPick(null); };
    bar.appendChild(cancel);
    document.body.appendChild(box);
    document.body.appendChild(bar);
    ui.container.classList.add('abr-away');
    document.documentElement.classList.add('abr-picking');
    pick = { box: box, bar: bar, current: null, ending: false, down: null, roam: false };
    swallow(true);
    try { cancel.focus({ preventScroll: true }); } catch (_) {}
  }

  // the catching listeners stay a moment after a pick, for the tap's own trailing click
  var catching = false, catchTimer = 0;
  function swallow(on, afterMs) {
    clearTimeout(catchTimer);
    if (on && !catching) {
      for (var i = 0; i < PICK_EVENTS.length; i++) window.addEventListener(PICK_EVENTS[i], onPickEvent, { capture: true, passive: false });
      window.addEventListener('keydown', onPickKey, true);
    }
    if (on) { catching = true; return; }
    catchTimer = setTimeout(function() {
      for (var i = 0; i < PICK_EVENTS.length; i++) window.removeEventListener(PICK_EVENTS[i], onPickEvent, { capture: true });
      window.removeEventListener('keydown', onPickKey, true);
      catching = false;
    }, afterMs || 0);
  }

  function onPickEvent(e) {
    if (pick && pick.bar.contains(e.target)) return;   // the bar's own buttons work as usual
    if (pick && pick.roam && !pick.ending) return;      // looking around: the page works as usual
    e.stopImmediatePropagation();
    if (!PICK_NO_CANCEL[e.type] && e.cancelable) e.preventDefault();
    if (!pick || pick.ending) return;
    var t = e.type;
    if (t === 'pointerdown') {
      // a finger or pen picks on lifting (some phones send no click for a tap on plain text); a mouse on its click
      pick.down = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY, id: e.pointerId };
      highlight(pickTarget(e.clientX, e.clientY));
    } else if (t === 'pointermove') {
      highlight(pickTarget(e.clientX, e.clientY));
    } else if (t === 'pointercancel') {
      pick.down = null;   // the finger scrolled the page instead
    } else if (t === 'pointerup' && pick.down && e.pointerId === pick.down.id) {
      var moved = Math.abs(e.clientX - pick.down.x) + Math.abs(e.clientY - pick.down.y) > 14;
      pick.down = null;
      var hit = moved ? null : pickTarget(e.clientX, e.clientY);
      if (hit) endPick(hit);
    } else if (t === 'click') {
      // a keyboard click (detail 0) has no point on screen: take what it was on
      var c = e.detail === 0 ? meaningful(e.target) : pickTarget(e.clientX, e.clientY);
      if (c) endPick(c);
    }
  }

  function onPickKey(e) {
    if (!pick || e.key !== 'Escape') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    endPick(null);
  }

  function pickTarget(x, y) {
    var hit = document.elementFromPoint(x, y);
    if (!hit || (pick && pick.bar.contains(hit))) return null;
    return meaningful(hit);
  }

  // the thing a tap means: the button, link or field around what was hit, or a whole icon, not one of its parts
  function meaningful(n) {
    if (n && n.nodeType !== 1) n = n.parentElement;
    if (!n || !n.closest) return null;
    if (n === document.documentElement) return document.body;
    var svg = n.closest('svg');
    if (svg) n = svg;
    return n.closest(INTERACTIVE) || n;
  }

  function highlight(n) {
    if (!pick) return;
    pick.current = n;
    if (!n) { pick.box.style.display = 'none'; return; }
    var r = n.getBoundingClientRect();
    // kept inside the screen, so a whole-screen section still shows its outline
    var left = Math.max(r.left, 3), top = Math.max(r.top, 3);
    var right = Math.min(r.right, window.innerWidth - 3), bottom = Math.min(r.bottom, window.innerHeight - 3);
    var s = pick.box.style;
    s.display = 'block';
    s.left = left + 'px'; s.top = top + 'px';
    s.width = Math.max(2, right - left) + 'px'; s.height = Math.max(2, bottom - top) + 'px';
  }

  function endPick(target) {
    if (!pick || pick.ending) return;
    pick.ending = true;
    if (target) {
      extra.element = describeElement(target);
      extra.node = target;
      highlight(target);
    }
    // a moment to see what was picked; the tap's own trailing events are still caught meanwhile, and a little after
    var p = pick;
    swallow(false, target ? 500 : 0);
    setTimeout(function() {
      if (p.box.parentNode) p.box.parentNode.removeChild(p.box);
      if (p.bar.parentNode) p.bar.parentNode.removeChild(p.bar);
      document.documentElement.classList.remove('abr-picking');
      ui.container.classList.remove('abr-away');
      if (pick === p) pick = null;
      renderExtras();
    }, target ? 260 : 0);
  }

  function describeElement(n) {
    var r = n.getBoundingClientRect();
    var tag = n.tagName.toLowerCase();
    if (tag === 'input') tag = 'input[' + String(n.type || 'text').toLowerCase().slice(0, 12) + ']';
    return {
      selector: selectorOf(n),
      tag: tag,
      role: (n.getAttribute('role') || '').slice(0, 40),
      label: labelOf(n),
      rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
      region: regionOf(n),
    };
  }

  function clip(s, n) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, n); }

  // A name for it: aria-label, its label, placeholder, the words shown on it, alt or title. Never what was typed in a
  // field (no .value is ever read, and text inside fields and editable areas is skipped).
  function labelOf(n) {
    var tag = n.tagName.toLowerCase();
    if (tag === 'input' && String(n.type).toLowerCase() === 'password') return 'password field';
    var t = n.getAttribute('aria-label') || '';
    if (!t && n.getAttribute('aria-labelledby')) {
      t = n.getAttribute('aria-labelledby').split(/\s+/).map(function(id) {
        var l = document.getElementById(id);
        return l ? visibleText(l) : '';
      }).join(' ');
    }
    var field = /^(input|textarea|select)$/.test(tag) || n.isContentEditable;
    if (!t && field) t = (n.labels && n.labels[0] ? visibleText(n.labels[0]) : '') || n.getAttribute('placeholder') || '';
    if (!t && !field) t = visibleText(n);
    if (!t) t = n.getAttribute('alt') || n.getAttribute('title') || '';
    return clip(t, 80);
  }

  function visibleText(root) {
    var out = '';
    var skip = 'textarea, select, script, style, noscript, [contenteditable=""], [contenteditable="true"], .abr-panel, .abr-modal';
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    for (var node = walker.nextNode(); node && out.length < 160; node = walker.nextNode()) {
      var p = node.parentElement;
      if (p && p.closest(skip)) continue;
      out += ' ' + node.nodeValue;
    }
    return clip(out, 160);
  }

  // A short CSS path: tag, id (where it stops) or up to two classes, and its place among same-tag siblings.
  function selectorOf(n) {
    var parts = [];
    for (var cur = n; cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement; cur = cur.parentElement) {
      var tag = cur.tagName.toLowerCase();
      if (cur.id && /^[A-Za-z][\w-]{0,40}$/.test(cur.id)) { parts.unshift(tag + '#' + cur.id); break; }
      var seg = tag;
      var cls = Array.prototype.filter.call(cur.classList || [], function(c) { return /^[A-Za-z_-][\w-]{0,40}$/.test(c) && c.indexOf('abr-') !== 0; }).slice(0, 2);
      for (var i = 0; i < cls.length; i++) seg += '.' + cls[i];
      var parent = cur.parentElement;
      if (parent) {
        var same = Array.prototype.filter.call(parent.children, function(s) { return s.tagName === cur.tagName; });
        if (same.length > 1) seg += ':nth-of-type(' + (same.indexOf(cur) + 1) + ')';
      }
      parts.unshift(seg);
    }
    if (!parts.length) parts.push(n === document.body ? 'body' : n.tagName.toLowerCase());
    var s = parts.join(' > ');
    while (s.length > 200 && parts.length > 1) { parts.shift(); s = parts.join(' > '); }
    return s.slice(0, 200);
  }

  // The part of the page it sits in: the page's own hook, else [data-bug-region], else the nearest labelled
  // section, dialog or landmark.
  function regionOf(n) {
    try {
      if (typeof window.bugReporterRegion === 'function') {
        var v = window.bugReporterRegion(n);
        if (v) return clip(v, 60);
      }
    } catch (_) { /* the hook is optional */ }
    for (var cur = n.parentElement; cur && cur !== document.body && cur !== document.documentElement; cur = cur.parentElement) {
      var named = cur.getAttribute('data-bug-region');
      if (named) return clip(named, 60);
      var label = cur.getAttribute('aria-label');
      if (!label) continue;
      var tag = cur.tagName.toLowerCase(), role = cur.getAttribute('role') || '';
      if (/^(section|nav|aside|main|form|dialog|header|footer)$/.test(tag) || /^(dialog|alertdialog|region|navigation|complementary|main|form|tabpanel)$/.test(role)) return clip(label, 60);
    }
    return '';
  }

  // ---- Screenshot: a picked or pasted picture, or one frame of a screen capture ----
  function onPaste(e) {
    var items = (e.clipboardData && e.clipboardData.items) || [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].kind === 'file' && /^image\//.test(items[i].type)) {
        e.preventDefault();
        takeImageFile(items[i].getAsFile());
        return;
      }
    }
  }

  function takeImageFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type || '')) { setMsg('That is not a picture. Pick a screenshot or a photo.'); return; }
    setMsg('');
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function() { URL.revokeObjectURL(url); encodeShot(img, img.naturalWidth, img.naturalHeight, null); };
    img.onerror = function() { URL.revokeObjectURL(url); setMsg('Could not open that picture. Try a PNG or JPEG.'); };
    img.src = url;
  }

  // downscale to MAX_SIDE on the long side, as a JPEG; pinRect (in source pixels) is drawn on when given
  function encodeShot(source, w, h, pinRect) {
    if (!w || !h) { setMsg('Could not read that picture.'); return; }
    var scale = Math.min(1, MAX_SIDE / Math.max(w, h));
    var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
    var c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    var g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, cw, ch);
    g.drawImage(source, 0, 0, cw, ch);
    if (pinRect) {
      g.lineWidth = Math.max(3, Math.round(cw / 400));
      g.strokeStyle = CONFIG.accentColor;
      g.strokeRect(pinRect.x * scale, pinRect.y * scale, pinRect.w * scale, pinRect.h * scale);
    }
    var url;
    try { url = c.toDataURL('image/jpeg', 0.8); } catch (_) { setMsg('Could not read that picture.'); return; }
    var data = url.slice(url.indexOf(',') + 1);
    var bytes = Math.floor(data.length * 3 / 4);
    if (bytes > CONFIG.maxShotBytes) { setMsg('That picture is too big to send. Try a smaller one.'); return; }
    extra.shot = { name: 'screenshot.jpg', type: 'image/jpeg', data: data, url: url, bytes: bytes };
    renderExtras();
  }

  // one frame of what the browser lets the person share (ideally this tab), then the capture stops at once
  function captureScreen() {
    if (!ui) return;
    setMsg('');
    var container = ui.container;
    container.classList.add('abr-away');   // keep the report itself out of the picture
    var stream = null;
    var stop = function() { if (stream) stream.getTracks().forEach(function(t) { try { t.stop(); } catch (_) {} }); stream = null; };
    navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: 'browser' }, audio: false,
      preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude',
    }).then(function(s) {
      stream = s;
      var track = s.getVideoTracks()[0];
      var video = make('video');
      video.muted = true; video.playsInline = true; video.srcObject = s;
      return video.play().then(function() {
        return new Promise(function(r) { setTimeout(r, 400); });   // past the share prompt, and a real frame
      }).then(function() {
        var w = video.videoWidth, h = video.videoHeight;
        var set = (track && track.getSettings) ? track.getSettings() : {};
        var pin = null;
        var node = extra.node;
        // the pin is drawn only when this is plainly this tab (a browser tab the same shape as this window)
        if (node && node.isConnected && set.displaySurface === 'browser' && Math.abs(w / h - window.innerWidth / window.innerHeight) < 0.02) {
          var k = w / window.innerWidth, r = node.getBoundingClientRect();
          pin = { x: r.left * k, y: r.top * k, w: r.width * k, h: r.height * k };
        }
        encodeShot(video, w, h, pin);
        stop();   // one frame only
        video.srcObject = null;
      });
    }).catch(function(err) {
      // the person said no or closed the prompt: nothing to say
      if (!err || (err.name !== 'NotAllowedError' && err.name !== 'AbortError')) setMsg('Could not capture the screen. Add a screenshot instead.');
    }).then(function() {
      stop();
      container.classList.remove('abr-away');
    });
  }

  // ─────────────────────────────────────────────────────────────
  // Init
  // ─────────────────────────────────────────────────────────────
  function init() {
    injectStyles();
    if (CONFIG.mode === 'client') {
      injectClientModal();
      window.openBugReporter = openClientModal;
    } else {
      injectStaffWidget();
      window.openBugReporter = function() { showPanel(true); };
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
