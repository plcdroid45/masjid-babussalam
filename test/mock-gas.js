// Tiruan minimal layanan Google Apps Script untuk uji lokal (bukan untuk produksi).
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path');

function makeSheet(name) {
  const rows = [];
  const sh = {
    name, rows,
    getLastRow: () => { let n = rows.length; while (n > 0 && rows[n - 1].every(v => v === '' || v == null)) n--; return n; },
    getRange(a, b, c, d) {
      if (typeof a === 'string') return { setNumberFormat() { return this; } };
      const r0 = a - 1, c0 = b - 1, nr = c || 1, nc = d || 1;
      const ensure = () => { while (rows.length < r0 + nr) rows.push([]); };
      return {
        getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = rows[r0 + i] || []; const o = []; for (let j = 0; j < nc; j++) o.push(row[c0 + j] == null ? '' : row[c0 + j]); out.push(o); } return out; },
        setValues(v) { ensure(); for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) rows[r0 + i][c0 + j] = v[i][j]; return this; },
        clearContent() { for (let i = 0; i < nr; i++) if (rows[r0 + i]) for (let j = 0; j < nc; j++) rows[r0 + i][c0 + j] = ''; return this; },
        setValue(v) { ensure(); rows[r0][c0] = v; return this; },
        setFontWeight() { return this; }, setNumberFormat() { return this; }
      };
    },
    appendRow(r) { rows.length = sh.getLastRow(); rows.push(r.slice()); },
    deleteRow(i) { rows.splice(i - 1, 1); },
    setFrozenRows() {}
  };
  return sh;
}

function createContext() {
  const sheets = {};
  const cache = {};
  const ss = {
    getSheetByName: n => sheets[n] || null,
    insertSheet: n => (sheets[n] = makeSheet(n))
  };
  const files = {}, props = {};
  let fid = 0;
  const mkFile = (blob) => { const id = 'F' + (++fid); files[id] = { blob, trashed: false }; return { getId: () => id }; };
  const ctx = {
    console,
    __files: files,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    DriveApp: {
      createFolder: () => ({ getId: () => 'FOLDER', createFile: mkFile }),
      getFolderById: () => ({ createFile: mkFile }),
      getFileById: id => {
        const f = files[id]; if (!f) throw new Error('no file');
        return { setTrashed: v => { f.trashed = v; }, getBlob: () => f.blob };
      }
    },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ content: s, setMimeType() { return this; } }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      getUuid: () => crypto.randomUUID(),
      base64Decode: s => Array.from(Buffer.from(s, 'base64')),
      base64Encode: b => Buffer.from(b.map(x => x & 255)).toString('base64'),
      newBlob: (bytes, mime, name) => ({ getBytes: () => bytes, getContentType: () => mime, getName: () => name }),
      sleep() {},
      computeDigest: (alg, s) => Array.from(crypto.createHash('sha256').update(s, 'utf8').digest()).map(b => (b > 127 ? b - 256 : b)),
      formatDate(d, tz, fmt) {
        const j = new Date(d.getTime() + 7 * 3600e3), p = n => String(n).padStart(2, '0');
        return fmt.replace('yyyy', j.getUTCFullYear()).replace('MM', p(j.getUTCMonth() + 1)).replace('dd', p(j.getUTCDate()))
          .replace('HH', p(j.getUTCHours())).replace('mm', p(j.getUTCMinutes())).replace('ss', p(j.getUTCSeconds()))
          .replace(/^M$/, String(j.getUTCMonth() + 1));
      }
    },
    __sheets: sheets
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Code.gs'), 'utf8'), ctx);
  return ctx;
}

function call(ctx, body) {
  return JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).content);
}

module.exports = { createContext, call };
