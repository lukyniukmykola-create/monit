// ---- HTML-лист Warrio ----
const htmlEsc = s => String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function plainToHtml(text) {
  return '<div style="font-family:Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#17142b;">' +
    htmlEsc(text).replace(/\n/g, '<br>') + '</div>';
}
function buildLetterHtml(o) {
  // o: { body, demo, firstName, seed }
  const F = "font-family:'Inter','Segoe UI',Helvetica,Arial,sans-serif;";
  const demo = htmlEsc(o.demo || 'https://warrio.pp.ua/app/#demo');
  const seed = Math.abs(parseInt(o.seed, 10) || 0);
  const V = [
    { pre: 'Гарантії, облік і монтажі в одному місці: без паперів, Excel і дзвінків.',
      label: 'Для тих, хто продає й монтує обладнання',
      h1: 'Більше ніяких<br>загублених гарантій',
      sub: 'Ви продаєте, а Warrio записує, нагадує й сам віддає покупцю сертифікат. Склад, продажі, гарантії та монтажі видно на одному екрані.',
      cta: 'Подивитись демо без реєстрації' },
    { pre: 'Серійний номер на складі, PDF з QR у покупця: усе без паперів.',
      label: 'Облік гарантій без Excel і зошитів',
      h1: 'Хто, коли й що купив:<br>завжди під рукою',
      sub: 'Warrio бере облік гарантій на себе: серійні номери, продажі дилерів, монтажі й сервіс. Нічого не губиться між чатами та таблицями.',
      cta: 'Відкрити демо за 2 хвилини' },
    { pre: 'Автоматизуємо гарантії, облік і монтажі. Подивіться демо без реєстрації.',
      label: 'Автоматизація для малого бізнесу',
      h1: 'Гарантії, які<br>працюють самі',
      sub: 'Від серійного номера на складі до PDF з QR у вашого покупця. Менше рутини, більше часу на продажі та клієнтів.',
      cta: 'Спробувати демо без реєстрації' },
  ][seed % 3];
  const paras = String(o.body || '').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean)
    .map(p => `<div style="${F}font-size:16px;line-height:1.65;color:#ecebf8;padding-bottom:12px;">${htmlEsc(p).replace(/\n/g, '<br>')}</div>`).join('');
  const card = (num, title, text) => `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:10px;"><tr>
          <td style="background:#f4f3f9;border-radius:22px;padding:13px 18px;">
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr>
              <td width="36" valign="top"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" width="26" height="26" bgcolor="#ece8ff" style="background:#ece8ff;border-radius:999px;${F}font-size:13px;font-weight:700;color:#6a52f5;">${num}</td></tr></table></td>
              <td valign="top" style="${F}">
                <div style="font-size:15px;font-weight:600;color:#17142b;line-height:1.35;">${title}</div>
                <div style="font-size:13px;line-height:1.5;color:#5f5c76;padding-top:2px;">${text}</div>
              </td></tr></table>
          </td></tr></table>`;
  const tag = (label, title, text) => `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:10px;"><tr>
          <td style="background:#f4f3f9;border-radius:22px;padding:13px 18px;${F}">
            <div style="font-size:12px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:#6a52f5;">${label}</div>
            <div style="font-size:15px;font-weight:600;color:#17142b;line-height:1.35;padding-top:3px;">${title}</div>
            <div style="font-size:13px;line-height:1.5;color:#5f5c76;padding-top:2px;">${text}</div>
          </td></tr></table>`;
  const h2 = t => `<div style="${F}font-size:24px;line-height:1.2;font-weight:600;letter-spacing:-0.03em;color:#17142b;">${t}</div>`;
  const btn = t => `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#6a52f5" style="background:#6a52f5;border-radius:999px;"><a href="${demo}" target="_blank" style="display:inline-block;padding:15px 30px;${F}font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;">${t}</a></td></tr></table>`;
  const name = htmlEsc(o.firstName || 'Микола');
  return `<!DOCTYPE html>
<html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light">
<style>
body{margin:0;padding:0;background:#f4f3f9;} table{border-collapse:collapse;} img{border:0;display:block;outline:none;text-decoration:none;} a{color:#6a52f5;}
@media only screen and (max-width:620px){.wrap{width:100%!important}.px{padding-left:22px!important;padding-right:22px!important}.h1{font-size:32px!important;line-height:1.1!important}}
</style></head>
<body style="margin:0;padding:0;background:#f4f3f9;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f4f3f9;font-size:1px;line-height:1px;">${htmlEsc(V.pre)} &#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f3f9;"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;">
  <tr><td class="px" style="background:#1d1736;border-radius:24px 24px 0 0;padding:14px 40px 0 40px;">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td style="vertical-align:middle;"><img src="https://warrio.pp.ua/assets/icon-512.png" width="36" height="36" alt="" style="width:36px;height:36px;border-radius:10px;"></td>
      <td style="vertical-align:middle;padding-left:10px;${F}font-size:21px;font-weight:700;letter-spacing:-0.02em;color:#ffffff;">Warrio</td>
    </tr></table></td></tr>
  <tr><td class="px" style="background:#1d1736;padding:22px 40px 8px 40px;">${paras}</td></tr>
  <tr><td class="px" style="background:#1d1736;padding:10px 40px 22px 40px;">
    <div style="${F}font-size:13px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#b9adff;padding-bottom:8px;">${htmlEsc(V.label)}</div>
    <div class="h1" style="${F}font-size:38px;line-height:1.05;font-weight:600;letter-spacing:-0.04em;color:#ffffff;">${V.h1}</div>
    <div style="${F}font-size:17px;line-height:1.6;color:#d9d5f2;padding-top:18px;">${htmlEsc(V.sub)}</div>
    <div style="padding-top:26px;">${btn(htmlEsc(V.cta))}</div>
  </td></tr>
  <tr><td class="px" style="background:#1d1736;padding:0 40px 22px 40px;">
    <a href="${demo}" target="_blank" style="text-decoration:none;"><img src="https://warrio.pp.ua/welcome/shots/dashboard.webp" width="520" alt="Кабінет Warrio: склад, продажі та гарантії на одному екрані" style="width:100%;max-width:520px;height:auto;border-radius:18px;border:1px solid #3a3260;"></a>
  </td></tr>
  <tr><td class="px" style="background:#ffffff;padding:40px 40px 6px 40px;">${h2('Що ви отримаєте')}</td></tr>
  <tr><td class="px" style="background:#ffffff;padding:16px 40px 8px 40px;">
    ${card(1, 'Знаєте, кому і коли продали', 'Склад за серійними номерами, до 500 за раз, імпорт з Excel чи CSV. Один виріб не можна продати двічі.')}
    ${card(2, 'Покупець сам отримує гарантію', 'Гарантійний сертифікат українською з QR-кодом приходить йому на пошту автоматично. Паперові талони більше не потрібні.')}
    ${card(3, 'Монтажі під контролем', 'Призначили монтажника, бачите етап, він підтвердив — і гарантія стає повністю активною. Без дзвінків і переписок.')}
  </td></tr>
  <tr><td class="px" style="background:#ffffff;padding:22px 40px 6px 40px;">${h2('Зручно там, де ви працюєте')}</td></tr>
  <tr><td class="px" style="background:#ffffff;padding:14px 40px 8px 40px;">
    ${tag('Дашборд', 'Один екран замість купи таблиць', 'Склад, продажі, гарантії та монтажі в одному кабінеті. Є мобільна версія, світла й темна тема.')}
    ${tag('Telegram', 'Зручний Telegram-бот', 'Працюйте з Warrio прямо з месенджера, не відкриваючи кабінет. Підходить дилерам і монтажникам, які весь день у дорозі.')}
    ${tag('Сервіс і CRM', 'Звернення, клієнти й завдання', 'Миттєвий пошук за номером гарантії, телефоном чи іменем; сервісні звернення, завдання команди та звіти по продажах.')}
  </td></tr>
  <tr><td class="px" style="background:#ffffff;padding:18px 40px 6px 40px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="background:#1d1736;border-radius:22px;padding:18px 22px;${F}">
        <div style="font-size:12px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:#b9adff;">Допоможемо й з іншим</div>
        <div style="font-size:15px;font-weight:600;color:#ffffff;line-height:1.35;padding-top:3px;">Автоматизація, сайти та розробка</div>
        <div style="font-size:13px;line-height:1.55;color:#d9d5f2;padding-top:3px;">Warrio — не єдине, що ми робимо. Якщо у вас є рутина, яку хочеться віддати комп'ютеру (заявки, звіти, облік), потрібен сайт чи розробка під ваші задачі — просто напишіть у відповідь, і ми підкажемо, що можна зробити.</div>
      </td></tr></table>
  </td></tr>
  <tr><td class="px" style="background:#ffffff;padding:26px 40px 40px 40px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="background:#ece8ff;border-radius:24px;padding:28px 26px;" align="center">
        <div style="${F}font-size:22px;line-height:1.25;font-weight:600;letter-spacing:-0.03em;color:#17142b;">Подивіться самі за дві хвилини</div>
        <div style="${F}font-size:15px;line-height:1.6;color:#5f5c76;padding-top:8px;">Демо відкривається без реєстрації й без картки. Можна зареєструвати тестовий продаж і побачити, який сертифікат отримає покупець.</div>
        <div style="padding-top:20px;" align="center">${btn('Відкрити демо')}</div>
        <div style="${F}font-size:13px;line-height:1.5;color:#5f5c76;padding-top:16px;">Або просто дайте відповідь на цей лист: покажемо Warrio на ваших даних.</div>
      </td></tr></table>
    <div style="${F}font-size:16px;line-height:1.65;color:#17142b;padding-top:28px;">З повагою,<br><strong style="font-weight:600;">${name}</strong>, команда Warrio</div>
  </td></tr>
  <tr><td class="px" align="center" style="background:#0c0920;border-radius:0 0 24px 24px;padding:14px 40px;">
    <table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr>
      <td style="vertical-align:middle;"><img src="https://warrio.pp.ua/assets/icon-512.png" width="24" height="24" alt="" style="width:24px;height:24px;border-radius:7px;"></td>
      <td style="vertical-align:middle;padding-left:8px;${F}font-size:16px;font-weight:700;letter-spacing:-0.02em;color:#ffffff;">Warrio</td></tr></table>
    <div style="${F}font-size:13px;line-height:1.6;color:#9a96b8;padding-top:4px;">Гарантії, які працюють самі</div>
    <div style="${F}font-size:13px;line-height:1.6;color:#9a96b8;padding-top:6px;"><a href="https://warrio.pp.ua" target="_blank" style="color:#b9adff;text-decoration:none;">warrio.pp.ua</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="https://warrio.pp.ua/verify/" target="_blank" style="color:#b9adff;text-decoration:none;">Перевірити гарантію</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="https://warrio.pp.ua/privacy/" target="_blank" style="color:#b9adff;text-decoration:none;">Конфіденційність</a></div>
    <div style="${F}font-size:12px;line-height:1.5;color:#9a96b8;padding-top:8px;">Ви отримали цей лист, бо ваша компанія продає обладнання з гарантією. Якщо це не цікаво, дайте відповідь «Ні», і ми більше не писатимемо.</div>
  </td></tr>
</table></td></tr></table></body></html>`;
}
// ---- кінець HTML-листа ----

// ---- Коротка HTML-відповідь Warrio (для відповідей у розмові) ----
// Без шапки, переваг і рекламних блоків: лише текст, за потреби одна кнопка і акуратний підпис.
function buildReplyHtml(o) {
  const F = "font-family:'Inter','Segoe UI',Helvetica,Arial,sans-serif;";
  const esc = htmlEsc;
  const paras = String(o.body || '').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean)
    .map(p => `<div style="${F}font-size:16px;line-height:1.65;color:#17142b;padding-bottom:12px;">${esc(p).replace(/\n/g, '<br>')}</div>`).join('');
  const cta = o.cta && o.cta.url
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 10px 0;"><tr><td bgcolor="#6a52f5" style="background:#6a52f5;border-radius:999px;"><a href="${esc(o.cta.url)}" target="_blank" style="display:inline-block;padding:13px 26px;${F}font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;">${esc(o.cta.label || 'Відкрити')}</a></td></tr></table>`
    : '';
  const link = (href, t) => `<a href="${esc(href)}" target="_blank" style="color:#6a52f5;text-decoration:none;">${esc(t)}</a>`;
  const digits = String(o.phone || '').replace(/\D/g, '');
  const tg = String(o.telegram || '').trim().replace(/^@/, '').replace(/^https?:\/\/t\.me\//i, '');
  const contacts = [
    digits.length >= 10 ? link('tel:+' + digits, String(o.phone).trim()) : '',
    tg ? link('https://t.me/' + tg, 'Telegram') : '',
    link('https://warrio.pp.ua', 'warrio.pp.ua')
  ].filter(Boolean).join('&nbsp;&nbsp;·&nbsp;&nbsp;');
  return `<!DOCTYPE html>
<html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light">
<style>body{margin:0;padding:0;background:#f4f3f9;}table{border-collapse:collapse;}a{color:#6a52f5;}@media only screen and (max-width:620px){.wrap{width:100%!important}.px{padding:22px!important}}</style></head>
<body style="margin:0;padding:0;background:#f4f3f9;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f3f9;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" class="wrap" width="560" cellpadding="0" cellspacing="0" style="width:560px;max-width:560px;"><tr>
<td class="px" style="background:#ffffff;border-radius:22px;padding:30px 34px;">
${paras}${cta}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;"><tr><td style="border-top:1px solid #ece9f6;padding-top:14px;${F}">
<div style="font-size:15px;font-weight:600;color:#17142b;">${esc(o.firstName || 'Микола')}</div>
<div style="font-size:13px;line-height:1.6;color:#5f5c76;">Warrio, гарантії, які працюють самі</div>
<div style="font-size:13px;line-height:1.6;padding-top:2px;">${contacts}</div>
</td></tr></table>
</td></tr></table></td></tr></table></body></html>`;
}
