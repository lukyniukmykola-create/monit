/**
 * Warrio бот-панель, версія 4: міст між панеллю та цією Google-таблицею (і вашою поштою Gmail).
 *
 * Як підключити:
 *  1. Розширення -> Apps Script, видаліть увесь код і вставте цей.
 *  2. У рядку KEY нижче замініть текст на свій довгий випадковий ключ.
 *  3. Розгорнути -> Нове розгортання -> Веб-застосунок: виконувати від мене, доступ - усі.
 *  4. Дозвольте доступ (таблиця, Gmail, перегляд сайтів). URL (закінчується на /exec) і ключ вставте в панель.
 * Якщо змінюєте код пізніше: Розгорнути -> Керувати розгортаннями -> Редагувати -> Нова версія.
 */
const KEY = 'ЗАМІНІТЬ-НА-ВАШ-ДОВГИЙ-КЛЮЧ';
const VERSION = 4;
const SHEET_LEADS = 'Ліди';
const SHEET_SETTINGS = 'Налаштування';
const SHEET_TEMPLATES = 'Шаблони';
const SHEET_JOURNAL = 'Журнал панелі';
const SHEET_HISTORY = 'Історія контактів';
const HIST_HEAD = ['Час', 'id', 'Тип', 'Текст'];
const TZ = 'Europe/Kyiv';
const EXTRA_LEAD_COLS = ['Запланувати на', 'Інструкція', 'Теги', 'Шаблон'];
const EDITABLE = ['Компанія', 'Ніша', 'Пріоритет', 'Email', 'Сайт', 'Телефон', 'Адреса', 'Нотатки', 'Статус', 'Тема', 'Текст', 'Запланувати на', 'Інструкція', 'Теги'];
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
    const H = table_(SHEET_HISTORY, HIST_HEAD);
    let me = '';
    try { me = Session.getEffectiveUser().getEmail(); } catch (x) {}
    return reply_({
      ok: true, version: VERSION, me: me, today: today_(),
      leads: L.rows.map(function (r) { return toObj_(L.head, r); }).filter(function (o) { return o['id'] || o['Компанія']; }),
      settings: S.rows.map(function (r) { return toObj_(S.head, r); }).filter(function (o) { return o['Ключ']; }),
      templates: T.rows.map(function (r) { return toObj_(T.head, r); }).filter(function (o) { return o['id']; }),
      journal: J.rows.slice(-80).reverse().map(function (r) { return toObj_(J.head, r); }),
      history: H.rows.slice(-600).reverse().map(function (r) { return toObj_(H.head, r); }),
      sentToday: manualSentToday_(), sendMax: sendMax_()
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
    const a = b.action;
    if (a === 'scanSite') return reply_(scanSite_(b.url));
    lock.waitLock(25000);
    if (a === 'addLeads') return reply_(addLeads_(b.leads || []));
    if (a === 'updateLeads') return reply_(updateLeads_(b.ids || [], b.fields || {}));
    if (a === 'deleteLeads') return reply_(deleteLeads_(b.ids || []));
    if (a === 'retryLeads') return reply_(retryLeads_(b.ids || []));
    if (a === 'setSetting') return reply_(setSetting_(b.name, b.value, b.explain));
    if (a === 'saveTemplate') return reply_(saveTemplate_(b.tpl || {}));
    if (a === 'deleteTemplate') return reply_(deleteTemplate_(b.id));
    if (a === 'getThread') return reply_(getThread_(b.threadId));
    if (a === 'draftReply') return reply_(sendOrDraft_(b.threadId, b.body, false, b.html));
    if (a === 'sendReply') return reply_(sendOrDraft_(b.threadId, b.body, true, b.html));
    if (a === 'sendLead') return reply_(sendLead_(b.id, b.subject, b.body, !!b.send, b.tpl, b.html, !!b.force));
    if (a === 'remindLead') return reply_(remindLead_(b.id, b.body, !!b.send, b.tpl));
    if (a === 'addNote') return reply_(addNote_(b.id, b.type, b.text));
    if (a === 'tgStatus') return reply_(tgStatus_());
    if (a === 'tgPairStart') return reply_(tgPairStart_());
    if (a === 'tgPairCheck') return reply_(tgPairCheck_());
    if (a === 'tgTest') return reply_(tgTest_());
    if (a === 'tgEnable') return reply_(tgEnable_(!!b.on));
    if (a === 'tagLeads') return reply_(tagLeads_(b.ids || [], b.add || [], b.remove || []));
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
  if (fields['Статус'] !== undefined) ids.forEach(function (i) { hist_(i, 'Статус', 'Статус змінено на «' + fields['Статус'] + '»'); });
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
function sendOrDraft_(threadId, body, send, html) {
  body = String(body || '').trim();
  if (!threadId) return { ok: false, error: 'У ліда немає Thread ID' };
  if (body.length < 2) return { ok: false, error: 'Порожній текст відповіді' };
  const th = GmailApp.getThreadById(threadId);
  if (!th) return { ok: false, error: 'Розмову не знайдено в Gmail' };
  const m = lastIncoming_(th);
  if (!m) return { ok: false, error: 'У розмові немає вхідного листа, на який можна відповісти' };
  html = String(html || '').replace(/<script[\s\S]*?<\/script>/gi, '');
  if (html.length > 150000) return { ok: false, error: 'HTML-відповідь завелика' };
  const opt = html ? { htmlBody: html } : null;
  if (send) { opt ? m.reply(body, opt) : m.reply(body); } else { opt ? m.createDraftReply(body, opt) : m.createDraftReply(body); }
  journal_(send ? 'Відповідь надіслано' : 'Чернетку відповіді створено', m.getFrom() + ' · ' + m.getSubject());
  return { ok: true };
}

/* ---------- v3: лист з картки ліда і пошук контактів на сайті ---------- */
// Страховка: скільки листів максимум можна надіслати з панелі за добу (на випадок витоку ключа).
const MANUAL_SEND_MAX = 40;
// Ліміт можна змінити в панелі: Налаштування → «Ліміт листів з панелі на добу» (ключ ЛІМІТ_З_ПАНЕЛІ).
function sendMax_() {
  try {
    const T = table_(SHEET_SETTINGS);
    const iK = T.head.indexOf('Ключ'), iV = T.head.indexOf('Значення');
    const r = T.rows.filter(function (x) { return String(x[iK]) === 'ЛІМІТ_З_ПАНЕЛІ'; })[0];
    const n = r ? parseInt(String(r[iV]), 10) : NaN;
    if (n > 0 && n <= 500) return n;
  } catch (e) {}
  return MANUAL_SEND_MAX;
}
// Історія контактів по ліду: окремий аркуш, щоб не чіпати колонки основної таблиці.
function hist_(id, type, text) {
  try {
    const sh = sheet_(SHEET_HISTORY, HIST_HEAD);
    const rg = sh.getRange(sh.getLastRow() + 1, 1, 1, 4);
    rg.setNumberFormat('@');
    rg.setValues([[now_(), String(id), type, String(text || '').slice(0, 1500)]]);
  } catch (e) {}
}

// ====== Telegram-сповіщення ТІЛЬКИ власнику (окремий бот, не пов'язаний з ботом n8n) ======
// Токен бота зберігається лише у «Властивостях скрипта» (TG_TOKEN), у таблиці й панелі його немає.
// Бот нічого не приймає й ні на що не реагує: лише надсилає вам повідомлення в один чат (TG_CHAT).
const SHEET_SNAP = 'Службове';
function tgConf_() {
  const p = PropertiesService.getScriptProperties();
  return { token: p.getProperty('TG_TOKEN') || '', chat: p.getProperty('TG_CHAT') || '' };
}
function tgCall_(method, payload) {
  const c = tgConf_();
  if (!c.token) return { ok: false, description: 'Не задано TG_TOKEN у властивостях скрипта' };
  try {
    const r = UrlFetchApp.fetch('https://api.telegram.org/bot' + c.token + '/' + method, {
      method: 'post', contentType: 'application/json', payload: JSON.stringify(payload || {}), muteHttpExceptions: true
    });
    return JSON.parse(r.getContentText());
  } catch (e) {
    return { ok: false, description: String(e).split(c.token).join('***').slice(0, 160) };
  }
}
function tgSend_(text) {
  const c = tgConf_();
  if (!c.chat) return { ok: false, description: 'Чат ще не підключено' };
  return tgCall_('sendMessage', { chat_id: c.chat, text: String(text).slice(0, 3800), disable_web_page_preview: true });
}
function tgHasTrigger_() {
  return ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'notifyTick'; });
}
function tgStatus_() {
  const c = tgConf_();
  let bot = '';
  if (c.token) { const me = tgCall_('getMe', {}); bot = me.ok ? me.result.username : ''; }
  let trig = false;
  try { trig = tgHasTrigger_(); } catch (e) {}
  return { ok: true, hasToken: !!c.token, tokenOk: !!bot, bot: bot, linked: !!c.chat, enabled: trig };
}
function tgPairStart_() {
  const c = tgConf_();
  if (!c.token) return { ok: false, error: 'Спершу додайте TG_TOKEN у властивості скрипта (Налаштування проєкту → Властивості скрипта)' };
  const me = tgCall_('getMe', {});
  if (!me.ok) return { ok: false, error: 'Telegram не прийняв токен: ' + (me.description || '') };
  const code = String(Math.floor(100000 + Math.random() * 900000));
  PropertiesService.getScriptProperties().setProperty('TG_PAIR', code + '|' + (new Date().getTime() + 10 * 60 * 1000));
  return { ok: true, code: code, bot: me.result.username };
}
function tgPairCheck_() {
  const p = PropertiesService.getScriptProperties();
  const pair = String(p.getProperty('TG_PAIR') || '').split('|');
  if (pair.length < 2 || new Date().getTime() > Number(pair[1])) return { ok: false, error: 'Код підключення застарів. Натисніть «Підключити чат» ще раз' };
  const up = tgCall_('getUpdates', { limit: 50, timeout: 0 });
  if (!up.ok) return { ok: false, error: 'Telegram: ' + (up.description || 'помилка getUpdates') };
  const hit = (up.result || []).filter(function (u) {
    return u.message && u.message.chat && u.message.chat.type === 'private' && String(u.message.text || '').trim() === '/start ' + pair[0];
  }).pop();
  if (!hit) return { ok: false, error: 'Ще не бачу вашого натискання Start. Відкрийте посилання, натисніть Start у Telegram і повторіть' };
  p.setProperty('TG_CHAT', String(hit.message.chat.id));
  p.deleteProperty('TG_PAIR');
  tgSend_('✅ Warrio: сповіщення підключено. Тут будуть відповіді лідів, помилки та підсумки. Цей бот лише повідомляє вас і команд не приймає.');
  journal_('Telegram підключено', 'чат власника');
  return { ok: true };
}
function tgTest_() {
  const r = tgSend_('🔔 Тест: сповіщення Warrio працюють. ' + now_());
  return r.ok ? { ok: true } : { ok: false, error: r.description || 'Не вдалося надіслати' };
}
function tgEnable_(on) {
  try {
    ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'notifyTick') ScriptApp.deleteTrigger(t); });
    if (on) {
      if (!tgConf_().chat) return { ok: false, error: 'Спершу підключіть чат' };
      notifyTick(true, true); // перший знімок без сповіщень (замок уже тримає doPost)
      ScriptApp.newTrigger('notifyTick').timeBased().everyMinutes(5).create();
    }
    journal_(on ? 'Сповіщення Telegram увімкнено' : 'Сповіщення Telegram вимкнено', '');
    return { ok: true, enabled: !!on };
  } catch (e) {
    return { ok: false, error: 'Скрипту потрібен дозвіл керувати тригерами. Відкрийте Apps Script, виберіть функцію setupTelegramTrigger, натисніть «Виконати» й погодьтесь на доступ. Деталі: ' + String(e).slice(0, 100) };
  }
}
// Запускається з редактора Apps Script вручну, якщо панель не змогла створити тригер.
function setupTelegramTrigger() { Logger.log(JSON.stringify(tgEnable_(true))); }
function setting_(name, def) {
  try {
    const T = table_(SHEET_SETTINGS);
    const iK = T.head.indexOf('Ключ'), iV = T.head.indexOf('Значення');
    const r = T.rows.filter(function (x) { return String(x[iK]) === name; })[0];
    if (r && String(r[iV]).trim() !== '') return String(r[iV]).trim();
  } catch (e) {}
  return def;
}
const tgOn_ = function (name) { return !/^(ні|no|false|0|off)/i.test(setting_(name, 'так')); };
// Раз на 5 хвилин порівнює таблицю зі знімком і шле один підсумок власнику.
function notifyTick(silent, holdsLock) {
  const own = holdsLock !== true;
  const lock = LockService.getScriptLock();
  if (own && !lock.tryLock(5000)) return;
  try {
    const T = table_(SHEET_LEADS);
    const H = T.head, iId = H.indexOf('id');
    if (iId < 0) return;
    const col = function (n) { return H.indexOf(n); };
    const snapSh = sheet_(SHEET_SNAP, ['id', 'Статус', 'Відповідь', 'Лог']);
    const old = {};
    const hadSnap = snapSh.getLastRow() > 1;
    if (hadSnap) snapSh.getRange(2, 1, snapSh.getLastRow() - 1, 4).getDisplayValues().forEach(function (r) { old[r[0]] = r; });
    const fresh = [], replies = [], errors = [];
    let sent = 0, drafts = 0;
    const out = [];
    T.rows.forEach(function (r) {
      const id = String(r[iId]);
      if (!id || id === '999') return;
      const name = r[col('Компанія')] || id;
      const st = String(r[col('Статус')] || ''), rep = String(r[col('Підсумок відповіді')] || ''), log = String(r[col('Лог бота')] || '');
      out.push([id, st, rep.slice(0, 200), log.slice(0, 200)]);
      const p = old[id];
      if (!p) { fresh.push(name + (r[col('Ніша')] ? ' · ' + r[col('Ніша')] : '')); return; }
      if (rep && rep.slice(0, 200) !== p[2]) replies.push('💬 ' + name + ': ' + rep.replace(/\s+/g, ' ').slice(0, 220));
      if (st !== p[1]) {
        if (st === 'Помилка') errors.push('⚠️ ' + name + (log ? ': ' + log.replace(/\s+/g, ' ').slice(0, 140) : ''));
        else if (st === 'Надіслано' && log.indexOf('з панелі') < 0) sent++;
        else if (/^чернет/i.test(st) && log.indexOf('з панелі') < 0) drafts++;
      }
    });
    if (out.length) {
      snapSh.getRange(2, 1, Math.max(snapSh.getLastRow(), 2), 4).clearContent();
      const rg = snapSh.getRange(2, 1, out.length, 4);
      rg.setNumberFormat('@');
      rg.setValues(out);
    }
    if (silent === true || !hadSnap || !tgConf_().chat) return;
    const parts = [];
    if (tgOn_('TG_ВІДПОВІДІ') && replies.length) parts.push(replies.slice(0, 6).join('\n') + (replies.length > 6 ? '\n…і ще відповідей: ' + (replies.length - 6) : ''));
    if (tgOn_('TG_ПОМИЛКИ') && errors.length) parts.push(errors.slice(0, 5).join('\n') + (errors.length > 5 ? '\n…і ще помилок: ' + (errors.length - 5) : ''));
    if (tgOn_('TG_НОВІ_ЛІДИ') && fresh.length) parts.push('➕ Нових лідів: ' + fresh.length + '\n' + fresh.slice(0, 5).join('\n') + (fresh.length > 5 ? '\n…' : ''));
    if (tgOn_('TG_ЛИСТИ') && (sent || drafts)) parts.push('✉️ Бот: надіслано листів ' + sent + ', чернеток ' + drafts);
    if (parts.length) tgSend_('Warrio\n\n' + parts.join('\n\n'));
  } catch (e) {
    journal_('Помилка сповіщень', String(e).slice(0, 150));
  } finally {
    if (own) lock.releaseLock();
  }
}

// Теги (списки лідів): додає й прибирає мітки одразу для багатьох лідів.
function tagLeads_(ids, add, remove) {
  const T = ensureLeads_();
  const iId = T.head.indexOf('id'), iT = T.head.indexOf('Теги');
  if (iT < 0) return { ok: false, error: 'Немає колонки «Теги»' };
  const want = {};
  ids.forEach(function (i) { want[String(i)] = true; });
  const clean = function (arr) { return (arr || []).map(function (x) { return String(x).trim().replace(/[,;]/g, ' ').slice(0, 30); }).filter(Boolean); };
  const A = clean(add), R = clean(remove).map(function (x) { return x.toLowerCase(); });
  let n = 0;
  T.rows.forEach(function (r, idx) {
    if (!want[String(r[iId])]) return;
    let cur = String(r[iT] || '').split(/[,;]/).map(function (x) { return x.trim(); }).filter(Boolean);
    cur = cur.filter(function (t) { return R.indexOf(t.toLowerCase()) < 0; });
    A.forEach(function (x) { if (!cur.some(function (t) { return t.toLowerCase() === x.toLowerCase(); })) cur.push(x); });
    setText_(T.sh.getRange(idx + 2, iT + 1), cur.join(', '));
    n++;
  });
  if (!n) return { ok: false, error: 'Ліда не знайдено' };
  journal_('Теги: ' + n + ' лід(ів)', (A.length ? '+' + A.join(', ') : '') + (R.length ? ' −' + R.join(', ') : ''));
  return { ok: true, count: n };
}
function addNote_(id, type, text) {
  text = String(text || '').trim();
  if (!text) return { ok: false, error: 'Порожня нотатка' };
  const T = ensureLeads_();
  const idx = T.rows.findIndex(function (r) { return String(r[T.head.indexOf('id')]) === String(id); });
  if (idx < 0) return { ok: false, error: 'Ліда не знайдено' };
  const allowed = ['Нотатка', 'Дзвінок', 'Зустріч', 'Лист вручну', 'Месенджер'];
  hist_(id, allowed.indexOf(type) >= 0 ? type : 'Нотатка', text);
  journal_('Нотатка в історії', T.rows[idx][T.head.indexOf('Компанія')] + ': ' + text.slice(0, 80));
  return { ok: true };
}

function validEmail_(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || '').trim()); }

function manualSentToday_() {
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName(SHEET_JOURNAL);
    if (!sh || sh.getLastRow() < 2) return 0;
    const n = Math.min(sh.getLastRow() - 1, 300);
    const v = sh.getRange(sh.getLastRow() - n + 1, 1, n, 2).getDisplayValues();
    const t = today_();
    let c = 0;
    v.forEach(function (r) { if (String(r[0]).indexOf(t) === 0 && String(r[1]).indexOf('Лист надіслано') === 0) c++; });
    return c;
  } catch (e) { return 0; }
}

// Адреса одержувача береться з таблиці, а не з запиту: навіть з ключем не можна написати довільній людині.
function sendLead_(id, subject, body, send, tpl, html, force) {
  subject = String(subject || '').trim();
  body = String(body || '').trim();
  if (!subject) return { ok: false, error: 'Порожня тема листа' };
  if (body.length < 10) return { ok: false, error: 'Занадто короткий текст листа' };
  const T = ensureLeads_();
  const iId = T.head.indexOf('id');
  const idx = T.rows.findIndex(function (r) { return String(r[iId]) === String(id); });
  if (idx < 0) return { ok: false, error: 'Ліда не знайдено' };
  const o = toObj_(T.head, T.rows[idx]);
  const to = String(o['Email'] || '').trim();
  if (!validEmail_(to)) return { ok: false, error: 'У ліда немає коректного email' };
  const st = String(o['Статус'] || '').trim();
  const protectedSt = (st === 'Не писати' || st === 'Відповів');
  if (protectedSt && !force) return { ok: false, error: 'Лід зі статусом «' + st + '»: підтвердіть, що все одно хочете написати' };
  if (send && manualSentToday_() >= sendMax_()) {
    return { ok: false, error: 'Досягнуто ліміт ' + sendMax_() + ' листів на добу з панелі (змінити: Налаштування → ліміт з панелі)' };
  }
  // стара чернетка бота для цього ліда більше не потрібна
  if (/^чернет/i.test(st) && o['Тема']) {
    try {
      GmailApp.getDrafts().forEach(function (d) {
        try {
          const dm = d.getMessage();
          if (dm.getTo().toLowerCase().indexOf(to.toLowerCase()) >= 0 && dm.getSubject() === o['Тема']) d.deleteDraft();
        } catch (e) {}
      });
    } catch (e) {}
  }
  // HTML-оформлення (необов'язково): текст лишається запасним варіантом для клієнтів без HTML
  html = String(html || '');
  if (html.length > 150000) return { ok: false, error: 'HTML-лист завеликий' };
  html = html.replace(/<script[\s\S]*?<\/script>/gi, '');
  const draft = html ? GmailApp.createDraft(to, subject, body, { htmlBody: html }) : GmailApp.createDraft(to, subject, body);
  const msg = send ? draft.send() : draft.getMessage();
  const th = msg.getThread();
  const set = {
    'Статус': protectedSt ? st : (send ? 'Надіслано' : 'Чернетка'),
    'Тема': subject,
    'Текст': body,
    'Дата листа': today_(),
    'Message ID': msg.getId(),
    'Thread ID': th.getId(),
    'Лог бота': today_() + (send ? ': надіслано з панелі' : ': чернетку створено з панелі'),
    'Шаблон': String(tpl || '').slice(0, 80)
  };
  Object.keys(set).forEach(function (k) {
    const c = T.head.indexOf(k);
    if (c >= 0) setText_(T.sh.getRange(idx + 2, c + 1), set[k]);
  });
  journal_(send ? 'Лист надіслано' : 'Чернетку створено', (o['Компанія'] || '') + ' · ' + to + ' · ' + subject);
  hist_(id, send ? 'Лист' : 'Чернетка', (html ? '[HTML] ' : '') + subject + '\n\n' + body.slice(0, 600));
  return { ok: true, status: set['Статус'], threadId: th.getId(), messageId: msg.getId(), sentToday: manualSentToday_(), sendMax: sendMax_() };
}

// Нагадування: окремий лист «Re: тема» тому самому одержувачу (Gmail зазвичай складає його в ту саму розмову).
function remindLead_(id, body, send, tpl) {
  body = String(body || '').trim();
  if (body.length < 10) return { ok: false, error: 'Занадто короткий текст нагадування' };
  const T = ensureLeads_();
  const iId = T.head.indexOf('id');
  const idx = T.rows.findIndex(function (r) { return String(r[iId]) === String(id); });
  if (idx < 0) return { ok: false, error: 'Ліда не знайдено' };
  const o = toObj_(T.head, T.rows[idx]);
  const to = String(o['Email'] || '').trim();
  if (!validEmail_(to)) return { ok: false, error: 'У ліда немає коректного email' };
  const st = String(o['Статус'] || '').trim();
  if (st === 'Не писати' || st === 'Відповів') return { ok: false, error: 'Цьому ліду нагадувати не можна: статус «' + st + '»' };
  if (!o['Тема']) return { ok: false, error: 'У ліда немає початкового листа' };
  if (send && manualSentToday_() >= sendMax_()) return { ok: false, error: 'Досягнуто ліміт ' + sendMax_() + ' листів на добу з панелі' };
  const subject = /^re:/i.test(o['Тема']) ? o['Тема'] : 'Re: ' + o['Тема'];
  if (send) GmailApp.sendEmail(to, subject, body); else GmailApp.createDraft(to, subject, body);
  const set = {
    'Статус': send ? 'Нагадування надіслано' : st,
    'Нагадування': today_() + (send ? ': надіслано з панелі' : ': чернетку створено з панелі'),
    'Лог бота': today_() + (send ? ': нагадування з панелі' : ': чернетку нагадування з панелі')
  };
  Object.keys(set).forEach(function (k) {
    const c = T.head.indexOf(k);
    if (c >= 0) setText_(T.sh.getRange(idx + 2, c + 1), set[k]);
  });
  journal_(send ? 'Лист надіслано (нагадування)' : 'Чернетку створено (нагадування)', (o['Компанія'] || '') + ' · ' + to);
  hist_(id, send ? 'Нагадування' : 'Чернетка нагадування', body.slice(0, 600));
  return { ok: true, status: set['Статус'], sentToday: manualSentToday_(), sendMax: sendMax_() };
}

function normUrl_(u) {
  u = String(u || '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  return u.replace(/#.*$/, '');
}
function hostOf_(u) {
  const m = String(u).match(/^https?:\/\/([^\/?:#]+)/i);
  return m ? m[1].toLowerCase() : '';
}
function badHost_(h) {
  return !h || h.indexOf('.') < 0 || /^(localhost|.*\.local|.*\.internal)$/.test(h) || /^\d{1,3}(\.\d{1,3}){3}$/.test(h);
}
function cfDecode_(hex) {
  try {
    const k = parseInt(hex.substr(0, 2), 16);
    let s = '';
    for (let i = 2; i < hex.length; i += 2) s += String.fromCharCode(parseInt(hex.substr(i, 2), 16) ^ k);
    return s;
  } catch (e) { return ''; }
}
function cleanTitle_(t) {
  t = String(t || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/\s+/g, ' ').trim();
  const part = t.split(/\s[|–—\-:]{1,2}\s|\s\|\s/)[0].trim();
  return (part || t).slice(0, 80);
}

// Читає головну й сторінки контактів сайту, повертає email і телефони. Нічого не записує.
function scanSite_(url) {
  url = normUrl_(url);
  const host = hostOf_(url);
  if (badHost_(host)) return { ok: false, error: 'Некоректна адреса сайту' };
  const base = url.match(/^https?:\/\/[^\/?#]+/i)[0];
  const list = [url];
  ['/contacts', '/contact', '/kontakty', '/kontakti', '/about', '/pro-nas'].forEach(function (p) {
    if (list.indexOf(base + p) < 0) list.push(base + p);
  });
  const reqs = list.map(function (u) {
    return { url: u, muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; WarrioBot/1.0)' } };
  });
  let res = [];
  const t0 = new Date().getTime();
  try { res = UrlFetchApp.fetchAll(reqs); } catch (e) {
    // fetchAll падає цілком, якщо хоч одна адреса не резолвиться: пробуємо хоча б головну сторінку окремо
    try {
      res = [UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true, headers: reqs[0].headers })];
      list.length = 1;
    } catch (e2) { return { ok: false, error: 'Сайт не відповідає: ' + String(e2).slice(0, 120) }; }
  }
  const emails = {}, phones = {};
  let title = '', pages = 0;
  const trace = [];
  res.forEach(function (r, ri) {
    let code = 0, html = '';
    const path = list[ri].replace(base, '') || '/';
    try { code = r.getResponseCode(); html = r.getContentText() || ''; } catch (e) { trace.push({ u: path, code: 0 }); return; }
    trace.push({ u: path, code: code });
    if (code !== 200 || !html) return;
    pages++;
    html = html.slice(0, 400000);
    if (!title) {
      const og = html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i);
      const tt = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      title = cleanTitle_(og ? og[1] : (tt ? tt[1] : ''));
    }
    const found = [];
    (html.match(/mailto:([^"'?\s>]+)/gi) || []).forEach(function (m) { found.push(decodeURIComponent(m.slice(7))); });
    (html.match(/data-cfemail=["']([0-9a-f]+)["']/gi) || []).forEach(function (m) {
      found.push(cfDecode_(m.replace(/data-cfemail=["']/i, '').replace(/["']/g, '')));
    });
    const text = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
    (text.match(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g) || []).forEach(function (m) { found.push(m); });
    found.forEach(function (e) {
      e = String(e).toLowerCase().replace(/[.,;:]+$/, '').trim();
      if (!validEmail_(e)) return;
      if (/\.(png|jpe?g|gif|webp|svg|css|js|ico|woff2?)$/.test(e)) return;
      if (/(sentry|wixpress|example\.|domain\.com|email\.com|yourdomain|your-domain|test\.com|schema\.org|w3\.org)/.test(e)) return;
      emails[e] = true;
    });
    (html.match(/tel:([+\d()\-\s.]+)/gi) || []).concat(text.match(/(?:\+?38)?[\s\-.(]*0[\d\s\-.()]{8,14}\d/g) || []).forEach(function (m) {
      let d = String(m).replace(/\D/g, '');
      if (d.length === 12 && d.indexOf('380') === 0) d = d.slice(2);
      if (d.length === 10 && d.charAt(0) === '0') phones['+38' + d] = true;
    });
  });
  const root = host.replace(/^www\./, '');
  const rank = function (e) {
    const d = e.split('@')[1];
    let s = (d === root || root.indexOf(d) >= 0 || d.indexOf(root) >= 0) ? 0 : 10;
    if (/^(info|office|sales|zakaz|contact|mail|hello|market)/.test(e)) s -= 1;
    return s;
  };
  const em = Object.keys(emails).sort(function (a, b) { return rank(a) - rank(b); }).slice(0, 6);
  const ph = Object.keys(phones).slice(0, 4);
  const ms = new Date().getTime() - t0;
  if (!pages) return { ok: false, error: 'Сайт недоступний або не відкрився (' + trace.map(function (x) { return x.u + ' ' + x.code; }).join(', ') + ')' };
  return { ok: true, url: url, host: root, title: title, emails: em, phones: ph, pages: pages, trace: trace, ms: ms };
}
