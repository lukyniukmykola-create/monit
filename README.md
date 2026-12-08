# Warrio бот-панель

`index.html` — готова панель (один файл, відкривається як є, також працює на GitHub Pages / Cloudflare Pages).

- `apps-script/Code.gs` — скрипт для Google-таблиці (міст панель ↔ таблиця ↔ Gmail). У рядку `KEY` поставте свій ключ **лише у своїй копії в Apps Script**, не в репозиторії.
- `src/panel-src.html` + `src/build.py` — джерело панелі; `python3 build.py` вбудовує скрипт і збирає `index.html`.
- `n8n/letter-html-builder.js` — генератор HTML-листа, вставлений у вузол «Розібрати лист» workflow 1.

Ключ скрипта й адреса веб-застосунку зберігаються лише в браузері (localStorage), у файлах репозиторію їх немає.
