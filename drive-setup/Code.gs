// DocDeck File Transfer: keeps files in YOUR Google Drive for 3 minutes.
const FOLDER = 'DocDeck Transfer';
const LIFE = 3 * 60 * 1000;
const MAX = 20 * 1024 * 1024;   // per file
const MAX_FILES = 20;           // at the same time
const MAX_WRONG = 30;           // wrong codes per minute, to stop guessing
const AI_PER_DAY = 200;         // Translate / Summarize requests from all visitors together
const AI_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];
const isCode = k => /^\d{6}$/.test(k);   // file entries only, not GEMINI_KEY or counters

// Run this once by hand.
function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('cleanup').timeBased().everyMinutes(1).create();
  folder();
}
function folder() {
  const it = DriveApp.getFoldersByName(FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER);
}
function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function doGet() { return reply({ ok: true }); }

// Translate and Summarize. The key stays in Project Settings > Script properties.
function ai(q) {
  const props = PropertiesService.getScriptProperties();
  const key = props.getProperty('GEMINI_KEY');
  if (!key) return { error: 'nokey' };
  const prompt = String(q.prompt || '');
  if (!prompt || prompt.length > 60000) return { error: 'big' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const today = new Date().toDateString();
    const used = JSON.parse(props.getProperty('AI_USED') || '{}');
    const n = used.day === today ? used.n : 0;
    if (n >= AI_PER_DAY) return { error: 'limit' };
    props.setProperty('AI_USED', JSON.stringify({ day: today, n: n + 1 }));
  } finally {
    lock.releaseLock();
  }
  const body = { contents: [{ parts: [{ text: prompt }] }] };
  if (q.json) body.generationConfig = { responseMimeType: 'application/json' };
  let status = 0;
  for (const model of AI_MODELS) {
    const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
      { method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key }, payload: JSON.stringify(body), muteHttpExceptions: true });
    status = r.getResponseCode();
    if (status === 200) {
      const c = (JSON.parse(r.getContentText()).candidates || [])[0] || {};
      const text = ((c.content || {}).parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
      return text ? { text: text, truncated: c.finishReason === 'MAX_TOKENS' } : { error: 'empty' };
    }
    if ([404, 429, 503].indexOf(status) < 0) break;
  }
  return { error: status === 429 ? 'limit' : [400, 401, 403].indexOf(status) >= 0 ? 'badkey' : 'down' };
}

function doPost(e) {
  const first = JSON.parse(e.postData.contents);
  if (first.op === 'ai') return reply(ai(first));   // outside the lock, so transfers do not wait
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const q = JSON.parse(e.postData.contents);
    const props = PropertiesService.getScriptProperties();
    cleanup();
    if (q.op === 'send') {
      const bytes = Utilities.base64Decode(q.data);
      if (bytes.length > MAX) return reply({ error: 'big' });
      if (props.getKeys().filter(isCode).length >= MAX_FILES) return reply({ error: 'full' });
      let code;
      do { code = String(Math.floor(100000 + Math.random() * 900000)); } while (props.getProperty(code));
      const type = q.type || 'application/octet-stream';
      const file = folder().createFile(Utilities.newBlob(bytes, type, q.name));
      props.setProperty(code, JSON.stringify({ id: file.getId(), name: q.name, type: type, expires: Date.now() + LIFE }));
      return reply({ code: code, life: LIFE });
    }
    const cache = CacheService.getScriptCache();
    const wrong = Number(cache.get('wrong') || 0);
    if (wrong >= MAX_WRONG) return reply({ error: 'slow' });
    const row = isCode(String(q.code)) ? JSON.parse(props.getProperty(String(q.code)) || 'null') : null;
    if (!row) {
      cache.put('wrong', String(wrong + 1), 60);
      return reply({ error: 'none' });
    }
    if (q.op === 'delete') {
      remove(row.id);
      props.deleteProperty(String(q.code));
      return reply({ ok: true });
    }
    const blob = DriveApp.getFileById(row.id).getBlob();
    return reply({ name: row.name, type: row.type, data: Utilities.base64Encode(blob.getBytes()) });
  } finally {
    lock.releaseLock();
  }
}

// Deletes for good (needs the Drive API service); otherwise moves to the bin.
function remove(id) {
  try { Drive.Files.remove(id); }
  catch (err) { try { DriveApp.getFileById(id).setTrashed(true); } catch (gone) {} }
}
function cleanup() {
  const props = PropertiesService.getScriptProperties();
  const all = props.getProperties();
  Object.keys(all).filter(isCode).forEach(code => {
    const row = JSON.parse(all[code]);
    if (row.expires < Date.now()) { remove(row.id); props.deleteProperty(code); }
  });
}
