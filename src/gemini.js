// Google Gemini as the AI engine, for people without a Claude plan. The free tier works: a key from aistudio.google.com/apikey.
// Same jobs as Claude Code ({ mode, system, schema, content }) and the same JSON back. Listings and pages are untrusted,
// so Gemini gets no tools, except Google Search in the two research modes when the key allows it (the free tier doesn't).
const { app, session, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');

const API = 'https://generativelanguage.googleapis.com/v1beta/';
// Newest free Flash models first; if Google renames them, any other Flash text model the key can use is taken
const PREFER = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'];
const RESEARCH = new Set(['deep', 'drift']);
const keyFile = () => path.join(app.getPath('userData'), 'gemini.key');
const ses = () => session.fromPartition('gemini-api');
let model = '', noSearch = false, avail = [];
// Each free model has its own daily quota; one that ran out is skipped until Google's day (Pacific time) turns over
const pacificDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
// Requests per model today, and each model's daily limit as learned the first time it ran out (free plan: about 20)
const DEFAULT_LIMIT = 20;
const useFile = () => path.join(app.getPath('userData'), 'gemini-usage.json');
let use = null;
function useNow() {
  if (!use) try { use = JSON.parse(fs.readFileSync(useFile(), 'utf8')); } catch { use = {}; }
  if (use.day !== pacificDay()) use = { day: pacificDay(), used: {}, spent: {}, limit: use.limit || {} };
  return use;
}
const saveUse = () => { try { fs.writeFileSync(useFile(), JSON.stringify(use)); } catch {} };
const fresh = m => !useNow().spent[m];
function countUse(m) { const u = useNow(); u.used[m] = (u.used[m] || 0) + 1; saveUse(); }
function markSpent(m) { const u = useNow(); u.spent[m] = 1; if (u.used[m]) u.limit[m] = Math.max(u.limit[m] || 0, u.used[m]); else u.limit[m] = u.limit[m] || 0; saveUse(); }
// What's left today on the free models, and when Google's day turns over (midnight Pacific time)
async function geminiUsage() {
  if (!geminiKey()) return null;
  try { await pickModel(); } catch {}
  const u = useNow(), models = (avail.length ? avail : PREFER).slice(0, 3).map(m => {
    const limit = u.limit[m] ?? DEFAULT_LIMIT, used = u.used[m] || 0;
    return { model: m, used, limit, learned: u.limit[m] != null, left: u.spent[m] ? 0 : Math.max(0, limit - used) };
  });
  const now = new Date(), la = new Date(now.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' }));
  const resetAt = new Date(now.getTime() + ((24 - la.getHours()) * 3600 - la.getMinutes() * 60 - la.getSeconds()) * 1000);
  return { models, left: models.reduce((s, x) => s + x.left, 0), used: models.reduce((s, x) => s + x.used, 0), resetAt: resetAt.toISOString() };
}

function geminiKey() { try { return safeStorage.decryptString(fs.readFileSync(keyFile())); } catch { return ''; } }
function setGeminiKey(k) {
  k = String(k || '').trim();
  if (!k) { fs.rmSync(keyFile(), { force: true }); model = ''; return false; }
  if (!/^[\w.-]{20,200}$/.test(k)) throw new Error('That doesn\'t look like a Gemini API key');
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows can\'t encrypt the key here');
  fs.writeFileSync(keyFile(), safeStorage.encryptString(k)); model = ''; noSearch = false;
  return true;
}

async function call(p, body, signal, ms = 0) {
  const key = geminiKey(); if (!key) throw new Error('No Gemini key saved: add one in the AI settings');
  const r = await ses().fetch(API + p, { method: body ? 'POST' : 'GET', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: ms ? AbortSignal.any([signal || new AbortController().signal, AbortSignal.timeout(ms)]) : signal });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error?.message || 'Gemini error ' + r.status); e.status = r.status; e.retry = (j.error?.details || []).find(d => d.retryDelay)?.retryDelay;
    e.quota = (j.error?.details || []).flatMap(d => d.violations || []).map(v => v.quotaId || '').join(','); throw e; }
  return j;
}

// The best Flash model this key can use, found once
async function pickModel(signal) {
  if (model) return model;
  const j = await call('models?pageSize=200', null, signal);
  const ok = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace(/^models\//, ''));
  avail = [...PREFER.filter(m => ok.includes(m)), ...ok.filter(m => /flash/.test(m) && !PREFER.includes(m) && !/tts|live|image|audio|embed|transcribe|thinking-exp/.test(m))];
  model = avail.find(fresh) || avail[0] || '';
  if (!model) throw new Error('This Gemini key can\'t use any Flash model');
  return model;
}

// Claude-style JSON Schema → what Gemini's responseJsonSchema accepts
function cleanSchema(s) {
  if (Array.isArray(s)) return s.map(cleanSchema);
  if (!s || typeof s !== 'object') return s;
  const o = {};
  for (const [k, v] of Object.entries(s)) if (['type', 'properties', 'required', 'items', 'enum', 'description', 'anyOf', 'additionalProperties', 'minimum', 'maximum', 'minItems', 'maxItems', 'nullable', 'format'].includes(k)) o[k] = k === 'properties' ? Object.fromEntries(Object.entries(v).map(([n, x]) => [n, cleanSchema(x)])) : cleanSchema(v);
  return o;
}
const parts = content => content.map(b => b.type === 'image' ? { inlineData: { mimeType: b.source.media_type, data: b.source.data } } : { text: String(b.text || '') });
const wait = (ms, signal) => new Promise((res, rej) => { const t = setTimeout(res, ms); signal?.addEventListener('abort', () => { clearTimeout(t); rej(new Error('stopped')); }); });

async function runGemini({ mode, system, schema, content }, minutes, effort, onProgress, signal) {
  let m = await pickModel(signal), busy = 0;
  const search = RESEARCH.has(mode) && !noSearch;
  const note = RESEARCH.has(mode) ? (search ? ' You may use Google Search; never search for or repeat personal data.' : ' You can\'t search the web here: answer from what you know about this car and say plainly where you are unsure.') : '';
  let body = {
    systemInstruction: { parts: [{ text: system + note + ' Answer only with JSON that matches the given schema.' }] },
    contents: [{ role: 'user', parts: parts(content) }],
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: cleanSchema(schema), thinkingConfig: { thinkingLevel: mode === 'ping' ? 'LOW' : effort === 'high' ? 'HIGH' : 'MEDIUM' } },
    ...(search ? { tools: [{ googleSearch: {} }] } : {}),
  };
  onProgress?.('Gemini (' + m + ')…');
  for (let attempt = 0; ; attempt++) {
    try {
      // One request that hangs on a busy free model is given up after a few minutes and counted as busy
      let j;
      try { j = await call('models/' + m + ':generateContent', body, signal, (RESEARCH.has(mode) ? 6 : 3) * 60000); }
      catch (x) { if (x.name === 'TimeoutError' && !signal?.aborted) { x.status = 503; x.message = 'Gemini didn\'t answer in time'; } throw x; }
      countUse(m);
      const c = j.candidates?.[0];
      const q = c?.groundingMetadata?.webSearchQueries; if (q?.length) onProgress?.('Searched: ' + q.slice(0, 3).join('; ').slice(0, 120));
      if (!c || /SAFETY|BLOCKLIST|PROHIBITED|RECITATION/.test(c.finishReason || '') && !c.content) throw new Error('Gemini declined to answer (' + (c?.finishReason || j.promptFeedback?.blockReason || 'blocked') + ')');
      const text = (c.content?.parts || []).filter(p => p.text && !p.thought).map(p => p.text).join('').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
      try { return JSON.parse(text); } catch { if (attempt < 1) continue; throw new Error('Gemini\'s answer wasn\'t readable'); }
    } catch (e) {
      if (signal?.aborted) throw new Error('stopped');
      const msg = String(e.message || '');
      // Free keys have no Google Search, and older models no thinking levels: drop what was refused and ask again
      // The free tier has no Google Search: Google answers with an error, or with a quota of 0 (429)
      if (body.tools && (e.status === 429 || (e.status === 400 || e.status === 403) && /search|ground|tool/i.test(msg))) { noSearch = true; delete body.tools; body.systemInstruction.parts[0].text = system + ' You can\'t search the web here: answer from what you know about this car and say plainly where you are unsure. Answer only with JSON that matches the given schema.'; onProgress?.('Gemini: no Google Search on this key, answering from what it knows…'); continue; }
      if (e.status === 400 || e.status === 403) {
        if (body.tools && /search|ground|tool/i.test(msg)) { noSearch = true; delete body.tools; body.systemInstruction.parts[0].text = system + ' You can\'t search the web here: answer from what you know about this car and say plainly where you are unsure. Answer only with JSON that matches the given schema.'; continue; }
        if (body.generationConfig.thinkingConfig && /thinking/i.test(msg)) { delete body.generationConfig.thinkingConfig; continue; }
        if (body.generationConfig.responseJsonSchema && /schema/i.test(msg)) { delete body.generationConfig.responseJsonSchema; body.contents[0].parts.push({ text: 'Reply with JSON matching this JSON Schema: ' + JSON.stringify(schema) }); continue; }
      }
      if (e.status === 404 && model) { model = ''; if (attempt < 2) return runGemini({ mode, system, schema, content }, minutes, effort, onProgress, signal); }
      if (e.status === 429) {
        const daily = e.quota ? /PerDay/i.test(e.quota) : /per ?day|daily/i.test(msg), s = parseFloat(e.retry) || (daily ? 0 : 60);
        if (daily) { markSpent(m); const next = avail.find(x => x !== m && fresh(x)); if (next) { m = next; if (model && !fresh(model)) model = next; onProgress?.('Gemini: today\'s free quota used up, switching to ' + m + '…'); continue; } }
        if (attempt < 4 && !daily && s <= 90) { onProgress?.('Gemini free plan: too many requests this minute, waiting ' + Math.ceil(s) + ' s…'); await wait(s * 1000 + 500, signal); continue; }
        throw new Error('Gemini usage limit reached (free plan)' + (daily ? ' for today: it resets at midnight Pacific time' : ': try again later') + ' (' + msg.slice(0, 120) + ')');
      }
      // Free models are often busy ("high demand"): wait a little, then try the next free Flash model
      if ((e.status === 500 || e.status === 503) && attempt < 6) {
        busy++;
        const next = avail[avail.indexOf(m) + 1];
        if (busy >= 2 && next) { m = next; busy = 0; onProgress?.('Gemini busy, trying ' + m + '…'); continue; }
        onProgress?.('Gemini busy, retrying…'); await wait(8000 * busy, signal); continue;
      }
      throw new Error('Gemini: ' + msg.slice(0, 300));
    }
  }
}
module.exports = { runGemini, geminiKey, setGeminiKey, geminiModel: () => model, geminiUsage };
