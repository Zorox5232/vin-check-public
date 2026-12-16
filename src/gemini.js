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
let model = '', noSearch = false;

function geminiKey() { try { return safeStorage.decryptString(fs.readFileSync(keyFile())); } catch { return ''; } }
function setGeminiKey(k) {
  k = String(k || '').trim();
  if (!k) { fs.rmSync(keyFile(), { force: true }); model = ''; return false; }
  if (!/^[\w.-]{20,200}$/.test(k)) throw new Error('That doesn\'t look like a Gemini API key');
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows can\'t encrypt the key here');
  fs.writeFileSync(keyFile(), safeStorage.encryptString(k)); model = ''; noSearch = false;
  return true;
}

async function call(p, body, signal) {
  const key = geminiKey(); if (!key) throw new Error('No Gemini key saved: add one in the AI settings');
  const r = await ses().fetch(API + p, { method: body ? 'POST' : 'GET', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error?.message || 'Gemini error ' + r.status); e.status = r.status; e.retry = (j.error?.details || []).find(d => d.retryDelay)?.retryDelay; throw e; }
  return j;
}

// The best Flash model this key can use, found once
async function pickModel(signal) {
  if (model) return model;
  const j = await call('models?pageSize=200', null, signal);
  const ok = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace(/^models\//, ''));
  model = PREFER.find(m => ok.includes(m)) || ok.find(m => /flash/.test(m) && !/tts|live|image|audio|embed|transcribe|thinking-exp/.test(m)) || '';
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
  const m = await pickModel(signal);
  const search = RESEARCH.has(mode) && !noSearch;
  const note = RESEARCH.has(mode) ? (search ? ' You may use Google Search; never search for or repeat personal data.' : ' You can\'t search the web here: answer from what you know about this car and say plainly where you are unsure.') : '';
  let body = {
    systemInstruction: { parts: [{ text: system + note + ' Answer only with JSON that matches the given schema.' }] },
    contents: [{ role: 'user', parts: parts(content) }],
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: cleanSchema(schema), thinkingConfig: { thinkingLevel: effort === 'high' ? 'HIGH' : 'MEDIUM' } },
    ...(search ? { tools: [{ googleSearch: {} }] } : {}),
  };
  onProgress?.('Gemini (' + m + ')…');
  for (let attempt = 0; ; attempt++) {
    try {
      const j = await call('models/' + m + ':generateContent', body, signal);
      const c = j.candidates?.[0];
      const q = c?.groundingMetadata?.webSearchQueries; if (q?.length) onProgress?.('Searched: ' + q.slice(0, 3).join('; ').slice(0, 120));
      if (!c || /SAFETY|BLOCKLIST|PROHIBITED|RECITATION/.test(c.finishReason || '') && !c.content) throw new Error('Gemini declined to answer (' + (c?.finishReason || j.promptFeedback?.blockReason || 'blocked') + ')');
      const text = (c.content?.parts || []).filter(p => p.text && !p.thought).map(p => p.text).join('').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
      try { return JSON.parse(text); } catch { if (attempt < 1) continue; throw new Error('Gemini\'s answer wasn\'t readable'); }
    } catch (e) {
      if (signal?.aborted) throw new Error('stopped');
      const msg = String(e.message || '');
      // Free keys have no Google Search, and older models no thinking levels: drop what was refused and ask again
      if (e.status === 400 || e.status === 403) {
        if (body.tools && /search|ground|tool/i.test(msg)) { noSearch = true; delete body.tools; body.systemInstruction.parts[0].text = system + ' You can\'t search the web here: answer from what you know about this car and say plainly where you are unsure. Answer only with JSON that matches the given schema.'; continue; }
        if (body.generationConfig.thinkingConfig && /thinking/i.test(msg)) { delete body.generationConfig.thinkingConfig; continue; }
        if (body.generationConfig.responseJsonSchema && /schema/i.test(msg)) { delete body.generationConfig.responseJsonSchema; body.contents[0].parts.push({ text: 'Reply with JSON matching this JSON Schema: ' + JSON.stringify(schema) }); continue; }
      }
      if (e.status === 404 && model) { model = ''; if (attempt < 2) return runGemini({ mode, system, schema, content }, minutes, effort, onProgress, signal); }
      if (e.status === 429) {
        const s = parseFloat(e.retry) || 0;
        if (attempt < 3 && s && s <= 90) { onProgress?.('Gemini free limit: waiting ' + Math.ceil(s) + ' s…'); await wait(s * 1000 + 500, signal); continue; }
        throw new Error('Gemini usage limit reached (free plan): try again later' + (/day/i.test(msg) ? ', after midnight Pacific time' : ''));
      }
      if ((e.status === 500 || e.status === 503) && attempt < 2) { await wait(5000 * (attempt + 1), signal); continue; }
      throw new Error('Gemini: ' + msg.slice(0, 300));
    }
  }
}
module.exports = { runGemini, geminiKey, setGeminiKey, geminiModel: () => model };
