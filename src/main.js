const { app, BrowserWindow, WebContentsView, ipcMain, session, shell, clipboard, dialog, Menu, safeStorage, Notification } = require('electron');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const { runAI, stopAI, aiHealth, aiConfig, setAiConfig, aiUsage } = require('./ai');
const fillScript = require('./fill');

// A separate profile for tests, so they never touch the real data.
// "npm test": the advert readers on saved pages, in a hidden window with its own empty profile
const SELFTEST = process.argv.includes('--selftest');
if (SELFTEST) app.setPath('userData', path.join(app.getPath('temp'), 'vincheck-selftest'));
else if (process.env.VINCHECK_USERDATA) app.setPath('userData', process.env.VINCHECK_USERDATA);
app.setAppUserModelId('zorox.vincheck');

const SITES = 'persist:sites'; // logins on the checked sites (autoplius etc.) are kept here
const FETCH_HOSTS = new Set(['vpic.nhtsa.dot.gov', 'api.nhtsa.gov', 'autoplius.lt']);
const IMAGE_HOSTS = new Set(['autoplius-img.dgn.lt']);
const isWeb = u => { try { return /^https?:$/.test(new URL(u).protocol); } catch { return false; } };

// Started by the nightly scheduled task: search in a hidden window, then quit
const NIGHT = process.argv.includes('--night');
let win, site = null, siteBounds = { x: 0, y: 0, width: 0, height: 0 };

const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function loadState() { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch { return {}; } }
function saveState() {
  try { fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() })); } catch {}
}

function onScreen(s) {
  const { screen } = require('electron');
  return s.width && screen.getAllDisplays().some(d => s.x < d.workArea.x + d.workArea.width - 100 && s.x + s.width > d.workArea.x + 100 && s.y >= d.workArea.y - 20 && s.y < d.workArea.y + d.workArea.height - 100);
}

function createWindow() {
  const s = loadState(), keep = onScreen(s);
  win = new BrowserWindow({
    width: keep ? s.width : 1440, height: keep ? s.height : 900, ...(keep ? { x: s.x, y: s.y } : {}),
    minWidth: 900, minHeight: 600, show: false, title: 'VIN Check', icon: path.join(__dirname, '../assets/icon.ico'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, spellcheck: false },
  });
  if (s.max) win.maximize();
  if (!NIGHT) win.once('ready-to-show', () => win.show());
  win.on('close', () => { if (win.isVisible()) saveState(); });
  win.on('closed', () => { win = null; site = null; });
  win.webContents.setWindowOpenHandler(({ url }) => { if (isWeb(url)) openSite(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadFile(path.join(__dirname, '../renderer/index.html'), NIGHT ? { search: 'night=1' } : {});
}

// The site viewer on the right: an ordinary browser view with no access to the app.
function makeSite() {
  site = new WebContentsView({ webPreferences: { partition: SITES, sandbox: true, contextIsolation: true } });
  site.setBackgroundColor('#ffffff');
  win.contentView.addChildView(site);
  site.setBounds(siteBounds);
  const wc = site.webContents;
  wc.setWindowOpenHandler(({ url }) => { if (isWeb(url)) wc.loadURL(url).catch(() => {}); return { action: 'deny' }; });
  wc.on('will-navigate', (e, url) => { if (!isWeb(url)) e.preventDefault(); });
  const state = extra => {
    if (!win || !site) return;
    win.webContents.send('site-state', { open: true, url: wc.getURL(), title: wc.getTitle(), loading: wc.isLoading(), canBack: wc.navigationHistory.canGoBack(), ...extra });
  };
  for (const ev of ['did-start-loading', 'did-stop-loading', 'did-navigate', 'did-navigate-in-page', 'page-title-updated']) wc.on(ev, () => state());
  wc.on('did-fail-load', (_e, code, desc, url, main) => { if (main && code !== -3) state({ error: desc || String(code) }); });
  // Many of these pages fill in their results late, so read the text a few times.
  let timers = [];
  const read = () => { timers.forEach(clearTimeout); timers = [300, 1500, 4000, 9000].map(t => setTimeout(sendPage, t)); };
  wc.on('did-stop-loading', read);
  wc.on('did-navigate-in-page', read);
  wc.on('destroyed', () => timers.forEach(clearTimeout));
}
// gate: Cloudflare's "checking you are human" page is showing instead of the site
async function pageNow() {
  if (!win || !site) return null;
  const wc = site.webContents, url = wc.getURL();
  const r = await wc.executeJavaScript('({text:document.body?document.body.innerText.slice(0,200000):"",gate:!!window._cf_chl_opt})');
  return win && site && wc.getURL() === url ? { url, title: wc.getTitle(), ...r } : null;
}
async function sendPage() {
  try { const p = await pageNow(); if (p) win.webContents.send('site-page', p); } catch {}
}
function openSite(url) {
  if (!win || !isWeb(url)) return;
  if (!site) makeSite();
  site.webContents.loadURL(url).catch(() => {});
}
function closeSite() {
  if (!site) return;
  const s = site; site = null;
  win.contentView.removeChildView(s);
  s.webContents.close();
  win.webContents.send('site-state', { open: false });
}

async function get(url, hosts) {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !hosts.has(u.hostname)) throw new Error('address not allowed');
  let r;
  try { r = await session.fromPartition(SITES).fetch(u.href, { signal: AbortSignal.timeout(25000) }); }
  catch (e) { throw new Error(e.name === 'TimeoutError' ? 'the site took too long to answer' : 'no connection to ' + u.hostname); }
  if (!r.ok) throw new Error(u.hostname + ' answered with error ' + r.status);
  return r;
}
async function fetchImage(url) {
  const r = await get(url, IMAGE_HOSTS), type = (r.headers.get('content-type') || '').split(';')[0];
  if (!/^image\/(jpeg|png|webp)$/.test(type)) throw new Error('not a picture');
  const b = Buffer.from(await r.arrayBuffer());
  if (b.length > 4.5e6) throw new Error('picture too large');
  return { type, data: b.toString('base64') };
}
async function pickPdf() {
  const r = await dialog.showOpenDialog(win, { title: 'Open a vehicle report', filters: [{ name: 'PDF', extensions: ['pdf'] }], properties: ['openFile'] });
  if (r.canceled) return null;
  const f = r.filePaths[0];
  if (fs.statSync(f).size > 20e6) throw new Error('that PDF is larger than 20 MB');
  return { name: path.basename(f), data: fs.readFileSync(f).toString('base64') };
}
const safe = fn => async (...a) => { try { return { ok: await fn(...a) }; } catch (e) { return { error: e.message }; } };

// Only our own page may call these.
const handle = (ch, fn) => ipcMain.handle(ch, (e, ...a) => {
  if (!win || e.sender !== win.webContents) throw new Error('refused');
  return fn(...a);
});
handle('fetch-text', safe(async url => (await get(url, FETCH_HOSTS)).text()));
handle('fetch-image', safe(fetchImage));
handle('pick-pdf', safe(pickPdf));
handle('ai', safe(job => runAI(job, t => win?.webContents.send('ai-progress', { mode: job.mode, text: t }))));
handle('ai-stop', stopAI);
handle('ai-health', () => aiHealth());
handle('ai-config', () => aiConfig());
handle('ai-usage', () => aiUsage());
handle('ai-config-set', safe(async c => setAiConfig({ engine: c?.engine, key: typeof c?.key === 'string' ? c.key : undefined })));
// The viewing pack: our own HTML printed to a PDF in Documents\VIN Check, in a window that runs no scripts
const PACKS = () => path.join(app.getPath('documents'), 'VIN Check');
handle('pdf', safe(async (html, name, open = true) => {
  const w = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true } });
  try {
    await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(String(html)));
    const pdf = await w.webContents.printToPDF({ pageSize: 'A4', printBackground: true, margins: { marginType: 'none' } });
    const dir = path.join(app.getPath('documents'), 'VIN Check');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, String(name).replace(/[^\w .-]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) + ' viewing pack.pdf');
    fs.writeFileSync(file, pdf);
    if (open) shell.openPath(file);
    return file;
  } finally { w.destroy(); }
}));
// A Windows notification: health alerts reach the user even when the app ran hidden at night
handle('notify', (title, body) => { if (Notification.isSupported()) new Notification({ title: String(title).slice(0, 100), body: String(body).slice(0, 300) }).show(); });
// Search results on the open page that mention the VIN
handle('site-links', safe(async v => {
  if (!site || !/^[A-HJ-NPR-Z0-9]{17}$/.test(v)) return [];
  return site.webContents.executeJavaScript(`[...document.querySelectorAll('a[href] h3')].map(h => {
    let b = h.closest('a'); const href = b.href;
    for (let i = 0; i < 6 && b.parentElement && !b.innerText.toUpperCase().includes('${v}'); i++) { if (b.parentElement.querySelectorAll('a[href] h3').length > 1) break; b = b.parentElement; }
    return { href, title: h.innerText.slice(0, 120), site: (b.querySelector('cite')?.innerText || '').split(/[ ›]/)[0], hit: b.innerText.toUpperCase().includes('${v}') };
  }).filter(x => x.hit && /^https:/.test(x.href)).slice(0, 10)`);
}));
// The larger pictures already shown on the open page
handle('site-images', safe(async () => !site ? [] : site.webContents.executeJavaScript(`[...document.images].filter(i => i.naturalWidth >= 240 && i.naturalHeight >= 180 && i.naturalWidth / i.naturalHeight < 2.2).slice(0, 12).map(i => {
  try { const c = document.createElement('canvas'), k = Math.min(1, 800 / i.naturalWidth); c.width = i.naturalWidth * k; c.height = i.naturalHeight * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .8).split(',')[1]; } catch { return ''; }
}).filter(Boolean).slice(0, 4)`)));
handle('site-fill', safe(async o => {
  if (!site || !/^[A-HJ-NPR-Z0-9]{17}$/.test(o.vin) || !/^[A-Z0-9]{0,10}$/.test(o.plate || '') || !/^[A-Z0-9]{0,12}$/.test(o.doc || '')) return null;
  return site.webContents.executeJavaScript(fillScript(o));
}));
handle('site-read', safe(pageNow));
// autoplius shows a listing's VIN to logged-in users through its own button; press it once per page
handle('site-show-vin', safe(async () => {
  if (!site || !/(^|\.)autoplius\.lt$/.test(new URL(site.webContents.getURL()).hostname)) return false;
  return site.webContents.executeJavaScript(`(() => { const b = document.querySelector('.js-show-vin'); if (!b || window.__vcVin || /revealed|js-loading/.test(b.className)) return false; window.__vcVin = 1; b.click(); return true; })()`);
}));
// ---------- logins on autoplius are session cookies, which a restart (and every night run) would lose:
// keep the user's own autoplius cookies for 30 days instead. They stay in this app's profile only.
const KEEP = /(^|\.)autoplius\.lt$/;
function keepLogins() {
  const ses = session.fromPartition(SITES);
  let busy = false;
  const keep = async () => {
    if (busy) return; busy = true;
    try {
      for (const c of await ses.cookies.get({})) {
        if (!c.session || !KEEP.test(c.domain.replace(/^\./, ''))) continue;
        await ses.cookies.set({ url: 'https://' + c.domain.replace(/^\./, '') + c.path, name: c.name, value: c.value, domain: c.hostOnly ? undefined : c.domain, path: c.path,
          secure: c.secure, httpOnly: c.httpOnly, sameSite: c.sameSite, expirationDate: Date.now() / 1000 + 30 * 86400 }).catch(() => {});
      }
      await ses.cookies.flushStore();
    } finally { busy = false; }
  };
  let t; ses.cookies.on('changed', (_e, c, _cause, removed) => { if (!removed && c.session && KEEP.test(c.domain.replace(/^\./, ''))) { clearTimeout(t); t = setTimeout(keep, 1500); } });
  keep();
}
// A viewing pack from Documents\VIN Check, uploaded to Notion and added to a car's page (Notion's file upload API)
handle('notion-attach', safe(async (pageId, file) => {
  if (!/^[0-9a-f-]{32,36}$/i.test(String(pageId))) throw new Error('bad page');
  const f = path.resolve(String(file));
  if (path.dirname(f) !== path.resolve(PACKS()) || !/\.pdf$/i.test(f)) throw new Error('only viewing packs');
  const t = notionToken(); if (!t) throw new Error('no Notion secret saved');
  const ses = session.fromPartition('notion-api'), H = { Authorization: 'Bearer ' + t, 'Notion-Version': '2022-06-28' };
  const call = async (u, o) => { const r = await ses.fetch('https://api.notion.com/v1/' + u, o); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || 'Notion error ' + r.status); return j; };
  const name = path.basename(f), up = await call('file_uploads', { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ filename: name, content_type: 'application/pdf' }) });
  const bd = '----vincheck' + Date.now(), body = Buffer.concat([
    Buffer.from('--' + bd + '\r\nContent-Disposition: form-data; name="file"; filename="' + name.replace(/"/g, '') + '"\r\nContent-Type: application/pdf\r\n\r\n'),
    fs.readFileSync(f), Buffer.from('\r\n--' + bd + '--\r\n')]);
  await call('file_uploads/' + up.id + '/send', { method: 'POST', headers: { ...H, 'Content-Type': 'multipart/form-data; boundary=' + bd }, body });
  await call('blocks/' + pageId + '/children', { method: 'PATCH', headers: { ...H, 'Content-Type': 'application/json' },
    body: JSON.stringify({ children: [{ object: 'block', type: 'heading_2', heading_2: { rich_text: [{ type: 'text', text: { content: 'Viewing pack' } }] } }, { object: 'block', type: 'pdf', pdf: { type: 'file_upload', file_upload: { id: up.id } } }] }) });
  return up.id;
}));
// Is the site viewer logged in to autoplius? false when the advert's photos are locked behind "log in", else unknown
handle('site-logged-in', safe(async () => {
  if (!site || !/(^|\.)autoplius\.lt$/.test(new URL(site.webContents.getURL()).hostname)) return null;
  return site.webContents.executeJavaScript(`document.querySelector('.js-photo-lock-login') ? false : null`);
}));
// ---------- Notion: the secret stays in the main process, encrypted with Windows' user key
const notionFile = () => path.join(app.getPath('userData'), 'notion.bin');
function notionToken() { try { return safeStorage.decryptString(fs.readFileSync(notionFile())); } catch { return ''; } }
const NOTION_PATH = /^(pages|databases|blocks)(\/[0-9a-f-]{32,36}(\/(children|query))?)?(\?[a-z_]+=[A-Za-z0-9-]+(&[a-z_]+=[A-Za-z0-9-]+)*)?$/;
async function notion({ method, path: p, body }) {
  if (!['GET', 'POST', 'PATCH'].includes(method) || !NOTION_PATH.test(String(p))) throw new Error('Notion request not allowed');
  const t = notionToken();
  if (!t) throw new Error('no Notion secret saved');
  let r;
  try {
    // Chromium's network stack (Windows certificates and proxy, like the rest of the app); Node's own fetch fails on this PC
    r = await session.fromPartition('notion-api').fetch('https://api.notion.com/v1/' + p, { method, headers: { Authorization: 'Bearer ' + t, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30000) });
  } catch (e) { throw new Error('no connection to Notion (' + (e.cause?.code || e.message) + ')'); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error('Notion refused the secret');
  if (r.status === 404) throw new Error('not found: share your Notion page with the connection');
  if (!r.ok) throw new Error('Notion error ' + r.status + (j.message ? ': ' + j.message : ''));
  return j;
}
handle('notion', safe(notion));
handle('notion-has', safe(async () => !!notionToken()));
handle('notion-set', safe(async t => {
  t = String(t || '').trim();
  if (!t) { fs.rmSync(notionFile(), { force: true }); return false; }
  if (!/^(secret_|ntn_)[A-Za-z0-9]{20,90}$/.test(t)) throw new Error('That doesn\'t look like a Notion secret (it starts with ntn_ or secret_).');
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows can\'t encrypt the secret here');
  fs.writeFileSync(notionFile(), safeStorage.encryptString(t));
  return true;
}));

// ---------- the nightly search, as a Windows scheduled task for this user
const TASK = 'VIN Check night search';
function ps(cmd) {
  return new Promise((res, rej) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true, timeout: 30000 },
    (e, out, err) => e ? rej(new Error(String(err || e.message).trim().split(/\r?\n/)[0])) : res(String(out).trim())));
}
async function nightTask(on) {
  if (!app.isPackaged) throw new Error('Only the installed app can search at night.');
  const exe = process.execPath.replace(/'/g, "''");
  if (on === true) await ps(`$a = New-ScheduledTaskAction -Execute '${exe}' -Argument '--night'; $t = @((New-ScheduledTaskTrigger -Daily -At 03:30), (New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\\$env:USERNAME")); $t[1].Delay = 'PT3M'; $s = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 2); Register-ScheduledTask -TaskName '${TASK}' -Description 'Searches autoplius for cars and checks watched adverts' -Action $a -Trigger $t -Settings $s -Force | Out-Null`);
  if (on === false) await ps(`Unregister-ScheduledTask -TaskName '${TASK}' -Confirm:$false -ErrorAction SilentlyContinue`);
  return (await ps(`if (Get-ScheduledTask -TaskName '${TASK}' -ErrorAction SilentlyContinue) { 'yes' }`)) === 'yes';
}
handle('night-task', safe(nightTask));
handle('night-done', () => { if (NIGHT && win && !win.isVisible()) app.quit(); });

handle('paste', async () => String(await clipboard.readText() || '').slice(0, 200000));
handle('copy', t => clipboard.writeText(String(t)));
handle('external', u => { if (isWeb(u)) return shell.openExternal(u); });
handle('site-open', openSite);
handle('site-close', closeSite);
handle('site-back', () => { const h = site?.webContents.navigationHistory; if (h?.canGoBack()) h.goBack(); });
handle('site-reload', () => site?.webContents.reload());
handle('site-html', async () => site ? { url: site.webContents.getURL(), html: await site.webContents.executeJavaScript('document.documentElement.outerHTML') } : null);
ipcMain.on('site-bounds', (e, r) => {
  if (!win || e.sender !== win.webContents) return;
  siteBounds = { x: Math.round(r.x), y: Math.round(r.y), width: Math.max(0, Math.round(r.width)), height: Math.max(0, Math.round(r.height)) };
  site?.setBounds(siteBounds);
});

if (SELFTEST) app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true } });
  await w.loadFile(path.join(__dirname, '../renderer/index.html'));
  const fxDir = path.join(__dirname, '../tests/fixtures');
  if (!fs.existsSync(path.join(fxDir, 'listing.html'))) { console.log('Offline self-test skipped: no saved pages in tests/fixtures (see README).'); app.exit(0); return; }
  const fx = n => fs.readFileSync(path.join(fxDir, n + '.html'), 'utf8');
  let fails;
  try { fails = await w.webContents.executeJavaScript('selfTest(' + JSON.stringify({ search: fx('search'), listing: fx('listing'), tax: fx('tax'), units: 1 }) + ')'); }
  catch (e) { fails = ['the page did not load: ' + e.message]; }
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'All self-tests passed.');
  app.exit(fails.length ? 1 : 0);
});
else if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_e, argv) => {
    if (!win) return;
    if (argv.includes('--night')) return win.webContents.send('night');
    if (!win.isVisible()) win.show();
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  // Searching plus a few deep scans (30-40 minutes each); a safety net if something hangs
  if (NIGHT) setTimeout(() => { if (win && !win.isVisible()) app.quit(); }, 6 * 3600e3);
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    session.fromPartition(SITES).setPermissionRequestHandler((_wc, _p, cb) => cb(false));
    keepLogins();
    createWindow();
  });
  app.on('window-all-closed', () => { stopAI(); app.quit(); });
}
