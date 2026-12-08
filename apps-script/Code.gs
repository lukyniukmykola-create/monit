/**
 * Warrio бот-панель, версія 2: міст між панеллю та цією Google-таблицею (і вашою поштою Gmail).
 *
 * Як підключити:
 *  1. Розширення -> Apps Script, видаліть увесь код і вставте цей.
 *  2. У рядку KEY нижче замініть текст на свій довгий випадковий ключ.
 *  3. Розгорнути -> Нове розгортання -> Веб-застосунок: виконувати від мене, доступ - усі.
 *  4. Дозвольте доступ (таблиця, Gmail). URL (закінчується на /exec) і ключ вставте в панель.
 * Якщо змінюєте код пізніше: Розгорнути -> Керувати розгортаннями -> Редагувати -> Нова версія.
 */
const KEY = 'ЗАМІНІТЬ-НА-ВАШ-ДОВГИЙ-КЛЮЧ';
const VERSION = 2;
const SHEET_LEADS = 'Ліди';
const SHEET_SETTINGS = 'Налаштування';
const SHEET_TEMPLATES = 'Шаблони';
const SHEET_JOURNAL = 'Журнал панелі';
const TZ = 'Europe/Kyiv';
const EXTRA_LEAD_COLS = ['Запланувати на', 'Інструкція'];
const EDITABLE = ['Компанія', 'Ніша', 'Пріоритет', 'Email', 'Сайт', 'Телефон', 'Адреса', 'Нотатки', 'Статус', 'Тема', 'Текст', 'Запланувати на', 'Інструкція'];
const TPL_HEAD = ['id', 'Назва', 'Тип', 'Тема', 'Текст', 'Оновлено'];

function reply_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

function sheet_(name, head) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh && head) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, head.length).setValues([head]);
  }
  if (!sh) throw new Error('Немає аркуша «' + name + '»');
  return sh;
}
function table_(name, head) {
  const sh = sheet_(name, head);
  const v = sh.getDataRange().getDisplayValues();
  return { sh: sh, head: v[0].map(String), rows: v.slice(1) };
}
function toObj_(head, row) {
  const o = {};
  head.forEach(function (h, i) { o[h] = row[i] === undefined ? '' : String(row[i]); });
  return o;
}
// додає в «Ліди» службові колонки панелі, якщо їх ще немає
function ensureLeads_() {
  const sh = sheet_(SHEET_LEADS);
  const head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getDisplayValues()[0].map(String);
  EXTRA_LEAD_COLS.forEach(function (c) {
    if (head.indexOf(c) < 0) {
      head.push(c);
      sh.getRange(1, head.length).setValue(c);
    }
  });
  return table_(SHEET_LEADS);
}
function journal_(action, details) {
  try {
    const sh = sheet_(SHEET_JOURNAL, ['Час', 'Дія', 'Деталі']);
    const r = sh.getLastRow() + 1;
    const rg = sh.getRange(r, 1, 1, 3);
    rg.setNumberFormat('@');
    rg.setValues([[now_(), action, String(details || '').slice(0, 500)]]);
  } catch (e) {}
}
function setText_(range, value) {
  range.setNumberFormat('@');
  range.setValue(String(value));
}

function doGet(e) {
  try {
    if (!e || !e.parameter || e.parameter.key !== KEY) return reply_({ ok: false, error: 'Невірний ключ' });
    const L = ensureLeads_();
    const S = table_(SHEET_SETTINGS);
    const T = table_(SHEET_TEMPLATES, TPL_HEAD);
    const J = table_(SHEET_JOURNAL, ['Час', 'Дія', 'Деталі']);
    let me = '';
    try { me = Session.getEffectiveUser().getEmail(); } catch (x) {}
    return reply_({
      ok: true, version: VERSION, me: me, today: today_(),
      leads: L.rows.map(function (r) { return toObj_(L.head, r); }).filter(function (o) { return o['id'] || o['Компанія']; }),
      settings: S.rows.map(function (r) { return toObj_(S.head, r); }).filter(function (o) { return o['Ключ']; }),
      templates: T.rows.map(function (r) { return toObj_(T.head, r); }).filter(function (o) { return o['id']; }),
      journal: J.rows.slice(-80).reverse().map(function (r) { return toObj_(J.head, r); })
    });
  } catch (err) {
    return reply_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const b = JSON.parse(e.postData.contents);
    if (b.key !== KEY) return reply_({ ok: false, error: 'Невірний ключ' });
    lock.waitLock(25000);
    const a = b.action;
    if (a === 'addLeads') return reply_(addLeads_(b.leads || []));
    if (a === 'updateLeads') return reply_(updateLeads_(b.ids || [], b.fields || {}));
    if (a === 'deleteLeads') return reply_(deleteLeads_(b.ids || []));
    if (a === 'retryLeads') return reply_(retryLeads_(b.ids || []));
    if (a === 'setSetting') return reply_(setSetting_(b.name, b.value, b.explain));
    if (a === 'saveTemplate') return reply_(saveTemplate_(b.tpl || {}));
    if (a === 'deleteTemplate') return reply_(deleteTemplate_(b.id));
    if (a === 'getThread') return reply_(getThread_(b.threadId));
    if (a === 'draftReply') return reply_(sendOrDraft_(b.threadId, b.body, false));
    if (a === 'sendReply') return reply_(sendOrDraft_(b.threadId, b.body, true));
    return reply_({ ok: false, error: 'Невідома дія' });
  } catch (err) {
    return reply_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

/* ---------- ліди ---------- */
function addLeads_(leads) {
  const T = ensureLeads_();
  const iId = T.head.indexOf('id');
  let max = 0;
  T.rows.forEach(function (r) { const n = Number(r[iId]); if (n > max && n < 900) max = n; });
  const clean = leads.filter(function (l) { return String(l['Компанія'] || '').trim(); });
  if (!clean.length) return { ok: false, error: 'Потрібна назва компанії' };
  const ids = [];
  const rows = clean.map(function (lead) {
    max++; ids.push(max);
    return T.head.map(function (h) {
      if (h === 'id') return max;
      if (h === 'Статус') return lead['Статус'] || 'Новий';
      if (h === 'Джерело') return 'Додано в панелі';
      return EDITABLE.indexOf(h) >= 0 && lead[h] !== undefined ? String(lead[h]) : '';
    });
  });
  const start = T.sh.getLastRow() + 1;
  const range = T.sh.getRange(start, 1, rows.length, T.head.length);
  range.setNumberFormat('@');
  range.setValues(rows);
  if (iId >= 0) T.sh.getRange(start, iId + 1, rows.length, 1).setNumberFormat('0').setValues(ids.map(function (i) { return [i]; }));
  journal_('Додано лідів', clean.map(function (l) { return l['Компанія']; }).join(', '));
  return { ok: true, ids: ids, id: ids[0] };
}

function updateLeads_(ids, fields) {
  const T = ensureLeads_();
  const iId = T.head.indexOf('id');
  const want = {};
  ids.forEach(function (i) { want[String(i)] = true; });
  let n = 0;
  T.rows.forEach(function (r, idx) {
    if (!want[String(r[iId])]) return;
    Object.keys(fields).forEach(function (k) {
      const c = T.head.indexOf(k);
      if (c < 0 || EDITABLE.indexOf(k) < 0) return;
      setText_(T.sh.getRange(idx + 2, c + 1), fields[k]);
    });
    n++;
  });
  if (!n) return { ok: false, error: 'Ліда не знайдено' };
  journal_('Змінено лідів: ' + n, 'id ' + ids.join(',') + ': ' + Object.keys(fields).join(', '));
  return { ok: true, count: n };
}

function retryLeads_(ids) {
  const T = ensureLeads_();
  const iId = T.head.indexOf('id'), iSt = T.head.indexOf('Статус'), iLog = T.head.indexOf('Лог бота');
  const want = {};
  ids.forEach(function (i) { want[String(i)] = true; });
  let n = 0;
  T.rows.forEach(function (r, idx) {
    if (!want[String(r[iId])]) return;
    setText_(T.sh.getRange(idx + 2, iSt + 1), 'Новий');
    if (iLog >= 0) setText_(T.sh.getRange(idx + 2, iLog + 1), today_() + ': повторено з панелі');
    n++;
  });
  if (!n) return { ok: false, error: 'Ліда не знайдено' };
  journal_('Повтор розсилки: ' + n, 'id ' + ids.join(','));
  return { ok: true, count: n };
}

function deleteLeads_(ids) {
  const T = ensureLeads_();
  const iId = T.head.indexOf('id');
  const want = {};
  ids.forEach(function (i) { want[String(i)] = true; });
  const rowsToDel = [];
  const names = [];
  T.rows.forEach(function (r, idx) {
    if (want[String(r[iId])]) { rowsToDel.push(idx + 2); names.push(r[T.head.indexOf('Компанія')]); }
  });
  if (!rowsToDel.length) return { ok: false, error: 'Ліда не знайдено' };
  rowsToDel.sort(function (a, b) { return b - a; }).forEach(function (r) { T.sh.deleteRow(r); });
  journal_('Видалено лідів: ' + rowsToDel.length, names.join(', '));
  return { ok: true, count: rowsToDel.length };
}

/* ---------- налаштування і шаблони ---------- */
function setSetting_(name, value, explain) {
  if (!name) return { ok: false, error: 'Немає назви налаштування' };
  const T = table_(SHEET_SETTINGS);
  const iK = T.head.indexOf('Ключ'), iV = T.head.indexOf('Значення'), iE = T.head.indexOf('Пояснення');
  const idx = T.rows.findIndex(function (r) { return String(r[iK]) === String(name); });
  if (idx < 0) {
    const row = T.head.map(function (h, i) { return i === iK ? name : i === iV ? String(value) : i === iE ? String(explain || '') : ''; });
    const rg = T.sh.getRange(T.sh.getLastRow() + 1, 1, 1, T.head.length);
    rg.setNumberFormat('@');
    rg.setValues([row]);
  } else {
    setText_(T.sh.getRange(idx + 2, iV + 1), value);
  }
  journal_('Налаштування', name + ' = ' + String(value).slice(0, 120));
  return { ok: true };
}

function saveTemplate_(tpl) {
  const T = table_(SHEET_TEMPLATES, TPL_HEAD);
  if (!String(tpl['Назва'] || '').trim()) return { ok: false, error: 'Потрібна назва шаблону' };
  const iId = T.head.indexOf('id');
  let id = String(tpl.id || '');
  let idx = id ? T.rows.findIndex(function (r) { return String(r[iId]) === id; }) : -1;
  if (idx < 0) {
    let max = 0;
    T.rows.forEach(function (r) { const n = Number(r[iId]); if (n > max) max = n; });
    id = String(max + 1);
  }
  const row = T.head.map(function (h) {
    if (h === 'id') return id;
    if (h === 'Оновлено') return today_();
    return tpl[h] === undefined ? '' : String(tpl[h]);
  });
  const r = idx < 0 ? T.sh.getLastRow() + 1 : idx + 2;
  const rg = T.sh.getRange(r, 1, 1, T.head.length);
  rg.setNumberFormat('@');
  rg.setValues([row]);
  journal_('Шаблон збережено', tpl['Назва']);
  return { ok: true, id: id };
}

function deleteTemplate_(id) {
  const T = table_(SHEET_TEMPLATES, TPL_HEAD);
  const iId = T.head.indexOf('id');
  const idx = T.rows.findIndex(function (r) { return String(r[iId]) === String(id); });
  if (idx < 0) return { ok: false, error: 'Шаблон не знайдено' };
  const name = T.rows[idx][T.head.indexOf('Назва')];
  T.sh.deleteRow(idx + 2);
  journal_('Шаблон видалено', name);
  return { ok: true };
}

/* ---------- Gmail ---------- */
function myEmail_() {
  try { return Session.getEffectiveUser().getEmail().toLowerCase(); } catch (e) { return ''; }
}
function getThread_(threadId) {
  if (!threadId) return { ok: false, error: 'У ліда немає Thread ID' };
  const th = GmailApp.getThreadById(threadId);
  if (!th) return { ok: false, error: 'Розмову не знайдено в Gmail' };
  const me = myEmail_();
  const msgs = th.getMessages().map(function (m) {
    const from = m.getFrom();
    return {
      id: m.getId(), from: from, to: m.getTo(), date: Utilities.formatDate(m.getDate(), TZ, 'yyyy-MM-dd HH:mm'),
      subject: m.getSubject(), body: String(m.getPlainBody() || '').slice(0, 5000),
      mine: !!me && from.toLowerCase().indexOf(me) >= 0
    };
  });
  return { ok: true, messages: msgs, subject: th.getFirstMessageSubject() };
}
function lastIncoming_(th) {
  const me = myEmail_();
  const msgs = th.getMessages();
  for (let i = msgs.length - 1; i >= 0; i--) {
    if (!me || msgs[i].getFrom().toLowerCase().indexOf(me) < 0) return msgs[i];
  }
  return null;
}
function sendOrDraft_(threadId, body, send) {
  body = String(body || '').trim();
  if (!threadId) return { ok: false, error: 'У ліда немає Thread ID' };
  if (body.length < 2) return { ok: false, error: 'Порожній текст відповіді' };
  const th = GmailApp.getThreadById(threadId);
  if (!th) return { ok: false, error: 'Розмову не знайдено в Gmail' };
  const m = lastIncoming_(th);
  if (!m) return { ok: false, error: 'У розмові немає вхідного листа, на який можна відповісти' };
  if (send) m.reply(body); else m.createDraftReply(body);
  journal_(send ? 'Відповідь надіслано' : 'Чернетку відповіді створено', m.getFrom() + ' · ' + m.getSubject());
  return { ok: true };
}
