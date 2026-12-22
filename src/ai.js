// Runs the user's own Claude Code for the AI checks. It gets text and pictures on stdin and returns JSON.
// Listings and web pages are untrusted, so it never gets file or command tools; only the deep check may search the web.
const { spawn, execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { app } = require('electron');
const { runGemini, geminiKey, setGeminiKey, geminiModel, geminiUsage } = require('./gemini');

// Which AI does the checks: the user's Claude Code (default) or Gemini with the user's own key (free tier works)
const cfgFile = () => path.join(app.getPath('userData'), 'ai.json');
function aiConfig() { let c = {}; try { c = JSON.parse(fs.readFileSync(cfgFile(), 'utf8')); } catch {} return { engine: c.engine === 'gemini' ? 'gemini' : 'claude', hasKey: !!geminiKey(), model: geminiModel() }; }
function setAiConfig({ engine, key } = {}) {
  if (key !== undefined && key !== null) setGeminiKey(key);
  if (engine) fs.writeFileSync(cfgFile(), JSON.stringify({ engine: engine === 'gemini' ? 'gemini' : 'claude' }));
  Object.assign(health, { signin: null, at: '' });
  return aiConfig();
}
const aborts = new Set();

// Claude's plan limits aren't published to apps, so VIN Check keeps its own log: each run's mode and cost
// (Claude Code reports a cost even on Pro and Max, in API dollars), and what had been used when a limit was hit
const logFile = () => path.join(app.getPath('userData'), 'claude-usage.json');
let log = null;
function claudeLog() {
  if (!log) try { log = JSON.parse(fs.readFileSync(logFile(), 'utf8')); } catch { log = {}; }
  log.runs = (log.runs || []).filter(r => r.t > Date.now() - 7 * 864e5); return log;
}
const saveLog = () => { try { fs.writeFileSync(logFile(), JSON.stringify(log)); } catch {} };
const H5 = 5 * 3600e3;
function logRun(mode, cost) { claudeLog().runs.push({ t: Date.now(), mode, cost: +cost || 0 }); saveLog(); }
function logLimit() {
  const l = claudeLog(), w = l.runs.filter(r => r.t > Date.now() - H5);
  if (w.length) { l.limit = { at: new Date().toISOString(), runs: w.length, cost: w.reduce((s, r) => s + r.cost, 0) }; saveLog(); }
}
async function aiUsage() {
  const l = claudeLog(), now = Date.now(), w = l.runs.filter(r => r.t > now - H5), day = new Date().toDateString();
  const avg = {};
  for (const r of l.runs) if (r.cost) (avg[r.mode] = avg[r.mode] || []).push(r.cost);
  for (const k in avg) avg[k] = avg[k].reduce((s, x) => s + x, 0) / avg[k].length;
  return {
    engine: aiConfig().engine,
    claude: { runs5h: w.length, cost5h: w.reduce((s, r) => s + r.cost, 0), today: l.runs.filter(r => new Date(r.t).toDateString() === day).length, avg, limit: l.limit || null },
    gemini: await geminiUsage(),
  };
}


const MODES = {
  plate: { minutes: 3, tools: '' },
  quick: { minutes: 10, tools: '' },
  report: { minutes: 8, tools: '' },
  deep: { minutes: 25, tools: 'WebSearch,WebFetch', effort: 'high' },
  screen: { minutes: 5, tools: '' },
  years: { minutes: 4, tools: '' },
  // A tiny run at the start of each night: finds an expired or expiring Claude sign-in early
  ping: { minutes: 2, tools: '', model: 'haiku' },
  drift: { minutes: 20, tools: 'WebSearch,WebFetch', effort: 'high' },
  // Writes to the user's Notion through Claude's own Notion connection, so VIN Check needs no Notion secret
  notion: { minutes: 10, notion: true },
};
// Claude's connectors load on demand (ToolSearch), which an explicit --tools list turns off, so built-in tools are blocked by name instead
const NOTION_TOOLS = ['fetch', 'search', 'query-data-sources', 'create-pages', 'update-page'].map(t => 'mcp__claude_ai_Notion__notion-' + t).join(',');
const BLOCKED = 'Bash,PowerShell,Read,Write,Edit,MultiEdit,Glob,Grep,LS,WebFetch,WebSearch,NotebookEdit,NotebookRead,Task,Agent,TodoWrite,Skill,SlashCommand,KillShell,BashOutput,ExitPlanMode,' +
  'CronCreate,CronDelete,CronList,DesignSync,EnterWorktree,ExitWorktree,ListAgents,PushNotification,RemoteTrigger,ReportFindings,ScheduleWakeup,SendMessage';
const running = new Set();
// The Claude sign-in as the last runs saw it: null (fine), expiring (with dates) or expired
const health = { signin: null, at: '' };
const AUTH_FAIL = /failed to authenticate|oauth session expired|claude auth login|not logged in|invalid api key|please run \/login|authentication_error/i;

async function findClaude() {
  const own = path.join(os.homedir(), '.local', 'bin', 'claude.exe');
  if (fs.existsSync(own)) return own;
  return new Promise(res => execFile('where.exe', ['claude.exe'], { windowsHide: true }, (e, out) => res(e ? '' : out.split(/\r?\n/)[0].trim())));
}

async function runAI(job, onProgress) {
  const m = MODES[job.mode];
  if (!m) throw new Error('unknown check');
  if (aiConfig().engine === 'gemini') {
    if (m.notion) throw new Error('Notion updates through the AI need Claude: add a Notion secret instead');
    if (job.mode === 'deep') throw new Error('The deep check needs Claude (a Claude Pro or Max plan): it searches the web, which the free Gemini plan can\'t');
    const ac = new AbortController(); aborts.add(ac);
    // The free plan queues requests: answers take from seconds to minutes, so Gemini gets three times as long
    const timer = setTimeout(() => ac.abort(), m.minutes * 3 * 60000);
    try {
      const out = await runGemini(job, m.minutes, m.effort, onProgress, ac.signal);
      Object.assign(health, { signin: null, at: new Date().toISOString() });
      return out;
    } catch (e) {
      if (/API key not valid|API_KEY_INVALID|PERMISSION_DENIED|No Gemini key/i.test(e.message)) Object.assign(health, { signin: { state: 'expired' }, at: new Date().toISOString() });
      if (ac.signal.aborted && !ac.stopped) throw new Error('Gemini took longer than ' + m.minutes * 3 + ' minutes');
      throw e;
    } finally { clearTimeout(timer); aborts.delete(ac); }
  }
  try { const out = await runClaude(job, m, onProgress); return out; }
  catch (e) { if (/usage limit|limit reached|rate limit|hit your limit/i.test(e.message)) logLimit(); throw e; }
}

// Every run is a separate claude.exe sharing one sign-in file. When the access token is stale, two runs starting together both
// refresh it, the second refresh invalidates the first, and a good sign-in shows as "expired". So runs start one at a time until
// the first has had an answer (token refreshed), and a sign-in failure is retried once before it is reported.
let startGate = Promise.resolve();
async function runClaude(job, m, onProgress) {
  try { return await runClaudeOnce(job, m, onProgress, false); }
  catch (e) {
    if (!e || !e.authFail) throw e;
    await new Promise(r => setTimeout(r, 5000));
    return runClaudeOnce(job, m, onProgress, true);
  }
}
async function runClaudeOnce({ mode, system, schema, content }, m, onProgress, retried) {
  const prev = startGate; let release = () => {}; startGate = new Promise(r => { release = r; });
  let gateTimer; const open = () => { clearTimeout(gateTimer); release(); };
  await prev;
  gateTimer = setTimeout(open, 90000);
  const exe = await findClaude();
  if (!exe) { open(); throw new Error('Claude Code isn\'t installed on this PC'); }
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k === 'CLAUDE_CODE_OAUTH_TOKEN' || !/^(CLAUDE|ANTHROPIC|ELECTRON)/i.test(k)));
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'vincheck-'));
  const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--model', m.model || 'sonnet',
    ...(m.notion ? ['--disallowedTools', BLOCKED, '--allowedTools', NOTION_TOOLS] : ['--tools', m.tools, '--strict-mcp-config']),
    '--setting-sources', '', '--disable-slash-commands', '--no-session-persistence',
    // The Notion mode keeps Claude's own prompt, which lists the on-demand connector tools
    m.notion ? '--append-system-prompt' : '--system-prompt', m.notion ? 'The Notion tools load on demand: before anything else, call ToolSearch with the query "select:' + NOTION_TOOLS + '" to load them. ' + system : system, '--json-schema', JSON.stringify(schema)];
  if (m.tools) args.push('--allowedTools', m.tools);
  if (m.effort) args.push('--effort', m.effort);
  return new Promise((resolve, reject) => {
    const p = spawn(exe, args, { env, cwd, windowsHide: true });
    running.add(p);
    let buf = '', err = '', result = null, timedOut = false;
    const timer = setTimeout(() => { timedOut = true; p.kill(); }, m.minutes * 60000);
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', d => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        let j; try { j = JSON.parse(line); } catch { continue; }
        if (j.type === 'result') { result = j; open(); }
        if (j.type === 'assistant') open();
        if (j.type === 'assistant') for (const b of j.message?.content || []) {
          if (b.type === 'tool_use' && b.name === 'WebSearch') onProgress('Searching: ' + String(b.input?.query || '').slice(0, 120));
          if (b.type === 'tool_use' && b.name === 'WebFetch') { try { onProgress('Reading: ' + new URL(b.input.url).hostname); } catch {} }
        }
      }
    });
    p.stderr.on('data', d => {
      err = (err + d).slice(-500);
      const w = String(d).match(/sign-in ends between (\d{4}-\d\d-\d\d) and (\d{4}-\d\d-\d\d)/);
      if (w) p.expiring = { state: 'expiring', from: w[1], to: w[2] };
    });
    p.on('error', e => { err = e.message; open(); });
    p.stdin.on('error', () => {});
    p.on('close', () => {
      clearTimeout(timer); running.delete(p); open();
      fs.rm(cwd, { recursive: true, force: true }, () => {});
      if (p.stopped) return reject(new Error('stopped'));
      const said = err + ' ' + String(result?.result || '');
      if (AUTH_FAIL.test(said) && (!result || result.is_error)) {
        if (!retried && !p.stopped && !timedOut) return reject(Object.assign(new Error('Claude sign-in failed, retrying'), { authFail: true }));
        Object.assign(health, { signin: { state: 'expired' }, at: new Date().toISOString() });
      }
      else if (result && !result.is_error) Object.assign(health, { signin: p.expiring || null, at: new Date().toISOString() });
      if (timedOut) return reject(new Error('Claude took longer than ' + m.minutes + ' minutes'));
      if (!result) return reject(new Error(err.trim() || 'Claude Code closed without an answer'));
      if (result.is_error) return reject(new Error(String(result.result || 'Claude returned an error').slice(0, 300)));
      logRun(mode, result.total_cost_usd);
      try { resolve(result.structured_output || JSON.parse(result.result)); }
      catch { reject(new Error('Claude\'s answer wasn\'t readable')); }
    });
    p.stdin.end(JSON.stringify({ type: 'user', message: { role: 'user', content } }) + '\n');
  });
}
function stopAI() { for (const p of running) { p.stopped = true; p.kill(); } for (const a of aborts) { a.stopped = true; a.abort(); } }
module.exports = { runAI, stopAI, aiHealth: () => ({ ...health, engine: aiConfig().engine }), aiConfig, setAiConfig, aiUsage };
