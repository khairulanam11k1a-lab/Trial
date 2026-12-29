// DocDeck File Transfer: keeps files in YOUR Google Drive for 3 minutes.
const FOLDER = 'DocDeck Transfer';
const LIFE = 3 * 60 * 1000;
const MAX = 20 * 1024 * 1024;   // per file
const MAX_FILES = 20;           // at the same time
const MAX_WRONG = 30;           // wrong codes per minute, to stop guessing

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

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const q = JSON.parse(e.postData.contents);
    const props = PropertiesService.getScriptProperties();
    cleanup();
    if (q.op === 'send') {
      const bytes = Utilities.base64Decode(q.data);
      if (bytes.length > MAX) return reply({ error: 'big' });
      if (props.getKeys().length >= MAX_FILES) return reply({ error: 'full' });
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
    const row = JSON.parse(props.getProperty(String(q.code)) || 'null');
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
  Object.keys(all).forEach(code => {
    const row = JSON.parse(all[code]);
    if (row.expires < Date.now()) { remove(row.id); props.deleteProperty(code); }
  });
}
