import { pbkdf2, timingSafeEqual } from 'node:crypto';

const assets = {"/index.html":{"content":"<!doctype html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"utf-8\">\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n    <meta name=\"theme-color\" content=\"#101014\">\n    <meta name=\"description\" content=\"An evolving archive of my questionable spending desires.\">\n    <title>J.WL — EARTH-616 Wishlist</title>\n    <link rel=\"stylesheet\" href=\"/styles.css\">\n    <script type=\"module\" src=\"/client/app.js\"></script>\n  </head>\n  <body>\n    <a class=\"skip-link\" href=\"#main\">Skip to content</a>\n    <div id=\"app\"></div>\n    <div id=\"announcements\" class=\"visually-hidden\" aria-live=\"polite\"></div>\n    <noscript>Enable JavaScript to view the live wishlist.</noscript>\n  </body>\n</html>\n","type":"text/html; charset=utf-8"},"/styles.css":{"content":":root {\n  color-scheme: dark;\n  --background: #101014;\n  --card: #1b1b21;\n  --accent: #ff424c;\n  --text: #f4f4f5;\n  --muted: #9999a4;\n  --border: #303038;\n  --inactive: #393940;\n  --radius: 12px;\n  --font-heading: \"Arial Black\", \"Segoe UI\", system-ui, sans-serif;\n  --font-body: \"Segoe UI\", system-ui, sans-serif;\n  --font-mono: \"Cascadia Mono\", Consolas, monospace;\n  --content-width: 960px;\n  --gutter: clamp(18px, 5vw, 48px);\n  --page-width: min(var(--content-width), calc(100% - 2 * var(--gutter)));\n  background: var(--background);\n  color: var(--text);\n  font-family: var(--font-body);\n}\n\n*, *::before, *::after { box-sizing: border-box; }\nbody { margin: 0; min-width: 280px; }\nbutton, input, textarea, select { font: inherit; color: inherit; }\nbutton, select { cursor: pointer; }\nbutton:disabled { cursor: wait; opacity: .6; }\na { color: inherit; }\nimg { max-width: 100%; }\nsvg { width: 20px; height: 20px; display: inline-block; flex: none; vertical-align: middle; }\nh1, h2, h3, p { margin: 0; }\n[hidden] { display: none !important; }\n:focus-visible { outline: 2px solid var(--accent); outline-offset: 4px; }\n::selection { background: var(--accent); color: var(--background); }\n\n.visually-hidden, .skip-link:not(:focus) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }\n.skip-link:focus { position: fixed; top: 8px; left: 8px; z-index: 10; padding: 10px; background: var(--card); }\n.muted { color: var(--muted); }\n.site-shell { position: relative; min-height: 100vh; isolation: isolate; overflow: clip; }\n.site-background {\n  position: absolute; inset: 0; z-index: -1; pointer-events: none;\n  background: var(--background-image, none) center top / cover no-repeat;\n  opacity: var(--image-opacity, .2);\n}\n.site-nav { border-bottom: 1px solid var(--border); background: color-mix(in srgb, var(--background) 88%, transparent); }\n.nav-inner, .site-content { width: var(--page-width); margin-inline: auto; }\n.nav-inner { min-height: 65px; display: flex; gap: 12px; align-items: center; justify-content: space-between; }\n.nav-end { display: flex; align-items: center; gap: 18px; }\n.wordmark { font: 700 .925rem var(--font-mono); letter-spacing: .07em; text-decoration: none; overflow-wrap: anywhere; }\n.wordmark::first-letter { color: var(--accent); }\n.connection { display: flex; align-items: center; gap: 9px; color: var(--muted); font: .75rem var(--font-mono); letter-spacing: .075em; text-transform: uppercase; }\n.connection i { height: 7px; width: 7px; border-radius: 100%; background: var(--inactive); }\n.connection[data-state=live] i { background: #54d797; }\n.connection[data-state=refreshing] i { background: #e1ae66; }\n.connection[data-state=offline] i { background: var(--accent); }\n.settings-link {\n  display: inline-grid; place-items: center; width: 42px; height: 42px; flex: none;\n  color: var(--muted); background: transparent; border: 1px solid var(--border); border-radius: 8px; text-decoration: none;\n  transition: color .15s, border-color .15s;\n}\n.settings-link:hover { border-color: var(--accent); color: var(--text); }\n.settings-link svg { width: 17px; height: 17px; }\n\n.hero {\n  position: relative; isolation: isolate; display: flex; align-items: center; min-height: 236px;\n  padding-block: 52px 49px; overflow: hidden; border-bottom: 1px solid var(--border);\n}\n.hero-copy { z-index: 1; width: 100%; }\n.theme-marker { font: 700 .81rem var(--font-mono); color: var(--accent); letter-spacing: .17em; text-transform: uppercase; margin-bottom: 13px; }\n.theme-marker > span { margin-right: .2em; }\n.hero h1, .admin-heading h1 { font: 900 clamp(2.9rem, 7.1vw, 6.1rem)/.98 var(--font-heading); letter-spacing: -.062em; overflow-wrap: anywhere; }\n.subtitle { margin-top: 16px; color: var(--muted); line-height: 1.55; font-size: 1.0625rem; overflow-wrap: anywhere; }\n.hero-geometry {\n  position: absolute; z-index: 0; pointer-events: none; inset: 0 0 0 62%; overflow: hidden;\n  opacity: .72; mask-image: linear-gradient(90deg, transparent, #000 35%);\n  background-image: radial-gradient(var(--border) 1px, transparent 1px); background-size: 19px 19px;\n}\n.hero-geometry div, .hero-geometry span {\n  position: absolute; width: 265px; height: 265px; top: -29px; right: clamp(-80px, 5vw, 37px);\n  border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);\n  border-radius: 23%; transform: rotate(42deg);\n}\n.hero-geometry div:nth-child(2) { transform: rotate(42deg) scale(.78); }\n.hero-geometry div:nth-child(3) { transform: rotate(42deg) scale(.55); }\n.hero-geometry div:nth-child(4) { transform: rotate(42deg) scale(.32); }\n.hero-geometry span { transform: rotate(42deg) scale(.10); background: color-mix(in srgb, var(--accent) 35%, transparent); }\n.personal-message {\n  margin-block: 24px 32px; display: flex; align-items: flex-start; gap: 15px; padding: 17px 19px;\n  border: 1px solid var(--border); border-inline-start: 2px solid var(--accent); border-radius: 0 var(--radius) var(--radius) 0;\n  background: color-mix(in srgb, var(--card) 72%, var(--background));\n  color: var(--muted);\n}\n.personal-message p { font-size: .976rem; line-height: 1.62; white-space: pre-line; overflow-wrap: anywhere; }\n.message-symbol { font: 700 1rem/1.55 var(--font-mono); color: var(--accent); }\n.catalog { margin-top: 27px; }\n.category-list {\n  display: flex; align-items: stretch; overflow-x: auto; gap: 4px; border-bottom: 1px solid var(--border);\n  scrollbar-width: thin; scrollbar-color: var(--inactive) transparent;\n}\n.category-list button {\n  min-height: 49px; flex: none; padding: 0 15px; border: 0; border-bottom: 2px solid transparent; background: none;\n  font: .86rem var(--font-mono); color: var(--muted); white-space: nowrap;\n}\n.category-list button:hover { color: var(--text); background: color-mix(in srgb, var(--card) 65%, transparent); }\n.category-list button[aria-pressed=true] { color: var(--text); border-bottom-color: var(--accent); }\n.category-list button:focus-visible { outline-offset: -4px; }\n.catalog-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: 74px; }\n.catalog-count { display: flex; align-items: center; gap: 9px; font: .765rem var(--font-mono); letter-spacing: .09em; color: var(--muted); }\n.catalog-count output { color: var(--text); font-weight: 700; }\n.count-slash { color: var(--accent); }\n.toolbar-controls { display: flex; gap: 8px; }\n.toolbar-control, .select-wrap { display: inline-flex; align-items: center; position: relative; min-width: 0; }\n.toolbar-control select {\n  appearance: none; min-height: 42px; border: 1px solid var(--border); border-radius: 8px;\n  padding: 0 32px 0 12px; color: var(--text); background: var(--card); font-size: .875rem;\n}\n.toolbar-control > svg:last-child, .select-wrap svg { position: absolute; right: 9px; pointer-events: none; width: 16px; height: 16px; color: var(--muted); }\n.price-control > svg:first-child { position: absolute; left: 11px; pointer-events: none; width: 16px; height: 16px; color: var(--muted); }\n.price-control select { padding-inline-start: 34px; }\n.custom-price { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 12px; margin-bottom: 14px; }\n.custom-price label { display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: .875rem; }\n.custom-price input { width: 85px; min-height: 40px; }\n.catalog-status { color: var(--accent); margin-bottom: 10px; }\n.wishlist-list { display: grid; gap: 10px; }\n.wishlist-card {\n  display: grid; grid-template-columns: 98px minmax(0, 1fr) 40px; align-items: center; gap: 17px;\n  min-height: 119px; padding: 11px 17px 11px 11px; border: 1px solid var(--border); border-radius: var(--radius);\n  color: var(--text); background: var(--card); text-decoration: none; transition: border-color .18s, background-color .18s;\n}\n.wishlist-card:hover { border-color: color-mix(in srgb, var(--accent) 65%, var(--border)); background: color-mix(in srgb, var(--card) 94%, var(--accent)); }\n.thumb {\n  display: grid; position: relative; width: 100%; aspect-ratio: 1; overflow: hidden;\n  place-items: center; border-radius: max(2px, calc(var(--radius) - 4px)); background: var(--background); border: 1px solid var(--border);\n}\n.thumb img { width: 100%; height: 100%; position: absolute; inset: 0; object-fit: cover; }\n.thumb-placeholder { display: grid; place-items: center; color: var(--muted); opacity: .65; }\n.thumb-placeholder svg { width: 23px; height: 23px; }\n.card-category { color: var(--accent); font: 700 .73rem var(--font-mono); letter-spacing: .12em; text-transform: uppercase; }\n.card-copy h3 { font-size: clamp(1rem, 2vw, 1.23rem); line-height: 1.25; margin-top: 4px; overflow-wrap: anywhere; }\n.card-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 15px; margin-top: 7px; font-size: .875rem; }\n.card-copy p { font-size: .88rem; color: var(--muted); line-height: 1.45; margin-top: 7px; white-space: pre-line; overflow-wrap: anywhere; }\n.rank, .rank-bars { display: inline-flex; align-items: center; }\n.rank { gap: 7px; font: .74rem var(--font-mono); color: var(--muted); white-space: nowrap; }\n.rank-bars { gap: 3px; }\n.rank-bars i { height: 5px; width: 10px; border-radius: 1px; background: var(--inactive); }\n.rank-bars .filled { background: var(--accent); }\n.outbound { display: grid; place-items: center; width: 40px; height: 40px; border: 1px solid var(--border); border-radius: 8px; color: var(--muted); }\n.wishlist-card:hover .outbound { color: var(--accent); border-color: var(--accent); }\n.empty-state {\n  min-height: 176px; padding: 26px 16px; display: grid; place-content: center; justify-items: center; gap: 8px; text-align: center;\n  background: var(--card); border: 1px dashed var(--border); border-radius: var(--radius);\n}\n.empty-state > svg { color: var(--accent); width: 26px; height: 26px; margin-bottom: 3px; }\n.empty-state h3 { font-size: 1.05rem; }\n.empty-state p, .wishlist-reassurance { color: var(--muted); font-size: .875rem; line-height: 1.5; }\n.empty-state .button { margin-top: 4px; }\n.wishlist-reassurance { margin-top: 13px; }\n.site-footer {\n  display: flex; align-items: flex-start; gap: 8px 20px; flex-wrap: wrap; margin-top: 39px; padding-block: 18px 31px;\n  border-top: 1px solid var(--border); color: var(--muted); font: .72rem/1.45 var(--font-mono); letter-spacing: .07em;\n}\n.site-footer span:first-child { color: var(--text); }\n.site-footer time { margin-left: auto; }\n.decor-layer { position: absolute; inset: 66px 0 0; pointer-events: none; z-index: 1; --rail: max(0px, calc((100% - var(--content-width)) / 2 - 12px)); }\n.decoration { position: absolute; width: min(var(--size), var(--rail)); height: var(--size); max-height: 14%; top: clamp(0px, calc(var(--y) - var(--size) / 2), calc(100% - var(--size))); opacity: var(--alpha); }\n.rail-left { left: min(calc(var(--cross) * .25), max(0px, calc(var(--rail) - min(var(--size), var(--rail))))); }\n.rail-right { right: min(calc(var(--cross) * .25), max(0px, calc(var(--rail) - min(var(--size), var(--rail))))); }\n.decoration img { width: 100%; height: 100%; object-fit: contain; }\n.mobile-decorations { display: none; pointer-events: none; }\n\n.button {\n  display: inline-flex; min-height: 42px; align-items: center; justify-content: center; gap: 7px;\n  border: 1px solid var(--border); border-radius: 8px; background: var(--card); padding: 7px 13px; text-decoration: none; font-size: .9rem;\n}\n.button svg { width: 17px; height: 17px; }\n.button:hover:not(:disabled) { border-color: var(--accent); }\n.button.primary { background: var(--accent); border-color: var(--accent); color: #101014; font-weight: 700; }\n.button.primary:hover:not(:disabled) { filter: brightness(1.09); }\n.button.danger { color: var(--accent); }\ninput:not([type=checkbox],[type=radio],[type=range]), textarea, .field select {\n  background: var(--background); border: 1px solid var(--border); border-radius: 8px; padding: 9px 11px; min-height: 42px;\n}\n.field select { width: 100%; appearance: none; padding-right: 29px; }\n.field input[type=color] { width: 100%; height: 44px; padding: 4px; cursor: pointer; }\n.field input[type=range], .checks input, .priority-picker input { accent-color: var(--accent); }\n.field input[type=file] { padding: 6px; max-width: 100%; font-size: .875rem; }\ninput[type=file]::file-selector-button { border: 1px solid var(--border); background: var(--card); color: var(--text); border-radius: 5px; padding: 5px 8px; margin-right: 8px; cursor: pointer; }\ntextarea { resize: vertical; min-height: 74px; }\n.standalone { max-width: 500px; margin: 52px auto; width: calc(100% - 36px); display: grid; gap: 18px; }\n.login-shell .studio-panel { margin-top: 7px; }\n.login-panel .theme-marker { margin-bottom: 0; }\n.login-panel { display: grid; gap: 16px; }\n.login-panel h1, .section-heading h2 { font-family: var(--font-heading); letter-spacing: -.035em; }\n.login-panel .muted { line-height: 1.5; }\n.back-link { color: var(--muted); text-decoration: none; overflow-wrap: anywhere; font-size: .9rem; }\n.back-link:hover { color: var(--text); text-decoration: underline; }\n.back-link svg { width: 16px; height: 16px; }\n.admin-shell { --content-width: 1120px; }\n.admin-main { width: var(--page-width); margin: 38px auto 60px; }\n.admin-heading h1 { font-size: clamp(2.6rem, 7vw, 4.6rem); }\n.admin-tabs { display: flex; gap: 7px; border-bottom: 1px solid var(--border); margin-top: 27px; overflow-x: auto; }\n.admin-tabs button { background: none; border: 0; border-bottom: 2px solid transparent; color: var(--muted); min-height: 46px; padding: 0 14px; }\n.admin-tabs button[aria-current=page] { color: var(--text); border-color: var(--accent); }\n.admin-tabs button:hover { color: var(--text); }\n.admin-tabs button:focus-visible { outline-offset: -4px; }\n.feedback { min-height: 32px; padding-block: 10px 5px; font-size: .875rem; color: var(--muted); }\n.form-status[data-kind=error], .feedback[data-kind=error] { color: var(--accent); }\n.section-heading { display: flex; justify-content: space-between; align-items: center; gap: 14px; margin-bottom: 17px; }\n.section-heading h2 { font-size: 1.65rem; }\n.section-heading p { margin-top: 5px; line-height: 1.4; }\n.studio-panel { padding: clamp(16px, 3vw, 23px); border: 1px solid var(--border); border-radius: var(--radius); background: var(--card); }\n.field { display: grid; gap: 6px; min-width: 0; font-size: .9rem; }\n.field > span:first-child, .priority-field legend { font-weight: 600; }\n.field input, .field textarea { width: 100%; min-width: 0; }\n.field small, .priority-field small { font-size: .78rem; color: var(--muted); }\n.search-field { max-width: 360px; margin-bottom: 13px; }\n.manage-list { display: grid; gap: 9px; }\n.manage-row {\n  display: flex; align-items: center; gap: 13px; padding: 11px 13px; background: var(--card);\n  border: 1px solid var(--border); border-radius: var(--radius);\n}\n.manage-row .thumb { width: 53px; flex: none; }\n.manage-copy { display: grid; gap: 3px; flex: 1; min-width: 0; overflow-wrap: anywhere; }\n.manage-copy small { color: var(--muted); }\n.sharing-panel { margin-top: 25px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }\n.sharing-panel h2 { font-size: 1.1rem; margin-bottom: 5px; }\n.form-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }\n.form-status { min-height: 1em; color: var(--muted); font-size: .875rem; }\n.form-status:empty { display: none; }\n.editor-form { display: grid; gap: 15px; }\n.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 11px; }\n.form-grid.triple { grid-template-columns: repeat(3, minmax(0, 1fr)); }\n.editor-form h3 { font-size: 1.13rem; }\ndialog {\n  width: min(650px, calc(100% - 28px)); max-height: calc(100dvh - 32px); padding: 20px; overflow-y: auto;\n  color: var(--text); border: 1px solid var(--border); border-radius: var(--radius); background: var(--card);\n}\ndialog::backdrop { background: #000a; }\n.dialog-heading { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; gap: 10px; }\n.dialog-heading h2 { font-size: 1.45rem; letter-spacing: -.035em; }\n.editor-form > .danger { justify-self: start; }\n.priority-field { padding: 0; margin: 0; border: 0; min-width: 0; }\n.priority-picker { display: flex; gap: 7px; margin: 7px 0; }\n.priority-picker label { position: relative; cursor: pointer; }\n.priority-picker input { position: absolute; opacity: 0; }\n.priority-picker span { display: grid; place-items: center; width: 43px; height: 43px; border-radius: 6px; border: 1px solid var(--border); color: var(--muted); font: .9rem var(--font-mono); }\n.priority-picker input:checked + span { border-color: var(--accent); color: var(--text); background: color-mix(in srgb, var(--accent) 22%, var(--background)); }\n.priority-picker input:focus-visible + span { outline: 2px solid var(--accent); outline-offset: 2px; }\n.image-controls { display: grid; grid-template-columns: 74px minmax(0, 1fr); gap: 12px; }\n.image-controls > div:nth-child(2) { display: grid; gap: 8px; }\n.appearance-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 19px; align-items: start; }\n.colour-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(85px, 1fr)); gap: 10px; }\n.theme-preview-wrap { position: sticky; top: 15px; display: grid; gap: 9px; }\n.theme-preview-wrap h3 { font-size: 1.05rem; }\n.theme-preview { position: relative; isolation: isolate; border: 1px solid var(--border); border-radius: var(--radius); background: var(--background); color: var(--text); overflow: hidden; }\n.preview-content { padding: 18px; }\n.theme-preview .hero { min-height: 0; padding-block: 24px; }\n.theme-preview .hero h1 { font-size: clamp(1.8rem, 4vw, 2.75rem); }\n.theme-preview .hero-geometry { display: none; }\n.theme-preview .subtitle, .theme-preview .personal-message p { font-size: .875rem; }\n.theme-preview .personal-message { margin-block: 15px; }\n.theme-preview .wishlist-card { grid-template-columns: 58px minmax(0,1fr); gap: 11px; min-height: 0; }\n.theme-preview .site-footer { margin-top: 18px; padding-block: 12px 0; }\n.position-preview {\n  margin: 8px 13px; position: relative; min-height: 174px; border: 1px solid var(--border); border-radius: 8px;\n  background: radial-gradient(var(--border) 1px, var(--background) 1px) 0 0/14px 14px;\n}\n.preview-wire { width: 58%; margin: 20px auto; display: grid; gap: 7px; opacity: .7; }\n.preview-wire div { height: 16px; border: 1px solid var(--border); border-radius: 4px; background: var(--card); }\n.preview-wire div:first-child { height: 55px; }\n.drag-decoration {\n  position: absolute; left: clamp(0px, calc(var(--x) - min(var(--size), 100px)/2), calc(100% - min(var(--size), 100px)));\n  top: clamp(0px, calc(var(--y) - min(var(--size), 100px)/2), calc(100% - min(var(--size), 100px)));\n  padding: 3px; width: min(var(--size), 100px); height: min(var(--size), 100px); border: 1px dashed var(--accent);\n  background: transparent; border-radius: 4px; cursor: grab; touch-action: none;\n}\n.drag-decoration:active { cursor: grabbing; }\n.drag-decoration img { display: block; width: 100%; height: 100%; object-fit: contain; opacity: var(--alpha); pointer-events: none; }\n.checks { display: flex; flex-direction: column; gap: 6px; justify-content: center; }\n.checks label { display: flex; align-items: center; gap: 7px; min-height: 25px; font-size: .9rem; }\n.decoration-thumbnail img { object-fit: contain; }\n\n@media (max-width: 1080px) {\n  .decor-layer { display: none; }\n  .mobile-decorations { display: flex; justify-content: flex-end; align-items: center; flex-wrap: wrap; gap: 6px 10px; padding-block: 9px; }\n  .mobile-decorations span { display: inline-flex; width: min(var(--size), 70px); height: min(var(--size), 70px); opacity: var(--alpha); }\n  .mobile-decorations img { width: 100%; height: 100%; object-fit: contain; }\n}\n@media (max-width: 650px) {\n  .hero { min-height: 199px; padding-block: 42px 37px; }\n  .hero-geometry { inset-inline-start: 58%; opacity: .42; }\n  .hero-geometry div, .hero-geometry span { right: -103px; width: 205px; height: 205px; top: 0; }\n  .personal-message { margin-block: 18px 20px; padding: 13px; gap: 10px; }\n  .personal-message p { font-size: .925rem; }\n  .category-list button { padding-inline: 12px; min-height: 46px; }\n  .appearance-grid { grid-template-columns: 1fr; }\n  .theme-preview-wrap { position: static; grid-row: 1; }\n}\n@media (max-width: 470px) {\n  .nav-inner { min-height: 58px; }\n  .nav-end { gap: 9px; }\n  .hero h1 { font-size: clamp(2.45rem, 9.5vw, 3.5rem); }\n  .catalog-toolbar { align-items: stretch; flex-direction: column; padding-block: 13px; gap: 8px; }\n  .toolbar-controls { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }\n  .toolbar-control select { width: 100%; text-overflow: ellipsis; }\n  .wishlist-card { grid-template-columns: 63px minmax(0, 1fr) 31px; padding: 8px; gap: 9px; min-height: 87px; }\n  .outbound { width: 31px; height: 34px; }\n  .card-meta { gap: 5px 9px; }\n  .card-category, .rank { font-size: .68rem; }\n  .rank-bars i { width: 8px; }\n  .site-footer { flex-direction: column; gap: 7px; }\n  .site-footer time { margin-left: 0; }\n  .section-heading { align-items: flex-start; }\n  .section-heading .button { flex: none; }\n  .section-heading .muted { font-size: .9rem; }\n  .admin-tabs button { padding: 0 8px; font-size: .86rem; }\n  .manage-row > .rank { display: none; }\n  .form-grid.triple { grid-template-columns: repeat(2, minmax(0, 1fr)); }\n  .form-grid.triple > :last-child { grid-column: span 2; }\n}\n@media (prefers-reduced-motion: reduce) {\n  *, *::before, *::after { transition: none !important; scroll-behavior: auto !important; }\n  .potential-motion { display: none !important; }\n  .mobile-decorations:not(:has(span:not(.potential-motion))) { display: none; }\n}\n","type":"text/css; charset=utf-8"},"/client/admin.js":{"content":"import { ANCHORS, DEFAULT_SITE, DEFAULT_THEME, FONT_OPTIONS, IMAGE_TYPES, MAX_IMAGE_BYTES, PRIORITIES } from '../shared/config.js';\nimport { bindDrag, DragPreview, setDragImage } from './decorations.js';\nimport { Footer, Header, PersonalMessage } from './layout.js';\nimport { ThemeProvider } from './theme.js';\nimport { announce, api, bindImageFallback, html, icon, options, status, thumbnail, withForm } from './ui.js';\nimport { priceLabel, Rank } from './wishlist.js';\n\nconst sections = ['Wishlist', 'Appearance', 'Decorations', 'Settings'];\nconst acceptedImages = IMAGE_TYPES.join(',');\nconst blankItem = { name: '', product_url: '', price: '', currency: 'CAD', category_id: '', priority: 3, notes: '', image_url: '' };\nconst blankDecoration = { name: '', anchor: 'top-right', x: 100, y: 9, size: 96, opacity: 1, visible: true, mobile_visible: false, display_order: 0 };\n\nfunction field(label, name, value, attributes = '') {\n  return `<label class=\"field\"><span>${label}</span><input name=\"${name}\" value=\"${html(value)}\" ${attributes}></label>`;\n}\n\nfunction selectField(label, name, selected, choices) {\n  return `<label class=\"field\"><span>${label}</span><span class=\"select-wrap\">\n    <select name=\"${name}\">${options(choices, selected)}</select>${icon('chevron')}</span></label>`;\n}\n\nfunction area(label, name, value, limit) {\n  return `<label class=\"field\"><span>${label}</span><textarea name=\"${name}\" rows=\"3\" maxlength=\"${limit}\">${html(value)}</textarea></label>`;\n}\n\nfunction fileField(label) {\n  return `<label class=\"field\"><span>${label}</span><input type=\"file\" name=\"file\" accept=\"${acceptedImages}\"><small>PNG, JPEG, GIF or WebP up to 8 MB</small></label>`;\n}\n\nfunction notice() {\n  return '<p class=\"form-status\" data-status aria-live=\"polite\"></p>';\n}\n\nfunction buttons(label, cancel = true) {\n  return `<div class=\"form-actions\"><button class=\"button primary\" type=\"submit\">${label}</button>\n    ${cancel ? '<button class=\"button\" type=\"button\" data-close>Cancel</button>' : ''}</div>${notice()}`;\n}\n\nfunction checked(condition) {\n  return condition ? 'checked' : '';\n}\n\nasync function sendFile(file) {\n  if (!IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES) throw new Error('Choose a PNG, JPEG, GIF or WebP image up to 8 MB.');\n  return api('/api/admin/upload', { method: 'POST', body: file, headers: { 'content-type': file.type } });\n}\n\nfunction formRecord(form) {\n  const values = Object.fromEntries(new FormData(form));\n  delete values.file;\n  return values;\n}\n\nexport async function AdminDashboard(root) {\n  document.title = 'Owner dashboard · J.WL';\n  ThemeProvider(document.documentElement, DEFAULT_THEME);\n  let data;\n  let section = 'Wishlist';\n  let search = '';\n  let feedback = '';\n  let activeTheme;\n\n  const $ = (selector) => root.querySelector(selector);\n  root.innerHTML = '<main class=\"standalone\" id=\"main\"><a class=\"wordmark\" href=\"/\">✳ / J.WL</a><p>Checking owner access…</p></main>';\n\n  async function load() {\n    try {\n      const session = await api('/api/auth/session');\n      if (session.authenticated) {\n        data = await api('/api/admin/data');\n        render();\n      } else {\n        renderLogin(session);\n      }\n    } catch (failure) {\n      $('main').innerHTML = `<a class=\"wordmark\" href=\"/\">✳ / J.WL</a><h1>Dashboard unavailable</h1>\n        <p>${html(failure.message)}</p><button class=\"button\" data-try-login>Retry</button>`;\n      $('[data-try-login]').onclick = load;\n    }\n  }\n\n  function renderLogin({ setup, verifyOwner }) {\n    const needsVerification = verifyOwner && !setup;\n    const setupContent = setup === 'code'\n      ? '<p class=\"muted\">Use the one-time setup code and choose an email and password for the dashboard.</p>'\n      : '<p class=\"muted\">Choose a password for the dashboard. Use your verified owner email when signing in again.</p>';\n    root.innerHTML = `<main id=\"main\" class=\"standalone login-shell\">\n      <a class=\"wordmark\" href=\"/\">✳ / J.WL</a>\n      ${needsVerification ? `<section class=\"studio-panel login-panel\">\n        <p class=\"theme-marker\"><span>//</span> OWNER ACCESS</p>\n        <h1>Set up owner access</h1>\n        <p class=\"muted\">Verify your site owner account to create a dashboard password.</p>\n        <a class=\"button primary\" href=\"/signin-with-chatgpt?return_to=%2Fadmin\" target=\"_top\">Verify with ChatGPT</a>\n      </section>` : `<form class=\"studio-panel login-panel\" id=\"login\">\n        <p class=\"theme-marker\"><span>//</span> OWNER ACCESS</p>\n        <h1>${setup ? 'Set up owner access' : 'Sign in'}</h1>\n        ${setup ? setupContent : ''}\n        ${setup === 'code' ? field('Setup code', 'code', '', 'type=\"password\" required autocomplete=\"off\"') : ''}\n        ${setup !== 'verified' ? field('Email', 'email', '', 'type=\"email\" required autocomplete=\"username\" maxlength=\"254\"') : ''}\n        ${field('Password', 'password', '', `type=\"password\" required maxlength=\"128\" autocomplete=\"${setup ? 'new-password' : 'current-password'}\" ${setup ? 'minlength=\"12\"' : ''}`)}\n        ${buttons(setup ? 'Create owner account' : 'Sign in', false)}\n      </form>`}\n      <a href=\"/\" class=\"back-link\">Back to the wishlist</a>\n    </main>`;\n    const form = $('#login');\n    form?.addEventListener('submit', (event) => {\n      event.preventDefault();\n      void withForm(form, async () => {\n        status(form, setup ? 'Creating owner account…' : 'Signing in…');\n        await api('/api/auth/' + (setup ? 'setup' : 'login'), { method: 'POST', body: formRecord(form) });\n        data = await api('/api/admin/data');\n        render();\n      });\n    });\n  }\n\n  function render() {\n    root.innerHTML = `<div class=\"admin-shell\">\n      <nav class=\"site-nav\" aria-label=\"Site\"><div class=\"nav-inner\">\n        <a class=\"wordmark\" href=\"/\">${html(data.appearance.site.logo_text)}</a>\n        <div class=\"nav-end\"><a class=\"back-link\" href=\"/\">View wishlist ${icon('link')}</a>\n        <button class=\"button\" data-logout>Sign out</button></div></div></nav>\n      <main class=\"admin-main\" id=\"main\">\n        <div class=\"admin-heading\"><p class=\"theme-marker\"><span>//</span> OWNER ACCESS</p><h1>Dashboard</h1></div>\n        <nav class=\"admin-tabs\" aria-label=\"Dashboard sections\">${sections.map((tab) =>\n          `<button type=\"button\" data-section=\"${tab}\" aria-current=\"${section === tab ? 'page' : 'false'}\">${tab}</button>`).join('')}</nav>\n        <p class=\"feedback\" data-status aria-live=\"polite\">${html(feedback)}</p>\n        <section id=\"admin-section\" aria-label=\"${section}\"></section>\n      </main><dialog id=\"editor\" aria-labelledby=\"editor-title\"></dialog></div>`;\n    if (section === 'Wishlist') renderWishlist();\n    if (section === 'Appearance') renderAppearance();\n    if (section === 'Decorations') renderDecorations();\n    if (section === 'Settings') renderSettings();\n  }\n\n  function renderWishlist() {\n    const panel = $('#admin-section');\n    panel.innerHTML = `<div class=\"section-heading\"><div><h2>Wishlist</h2><p class=\"muted\">Items appear on the public wishlist as soon as you save.</p></div>\n      <button class=\"button primary\" data-edit-item>${icon('plus')} Add item</button></div>\n      <label class=\"field search-field\"><span class=\"visually-hidden\">Search items</span><input type=\"search\" id=\"search-items\" placeholder=\"Search items\" value=\"${html(search)}\"></label>\n      <div class=\"manage-list\" id=\"manage-items\"></div>`;\n    const showItems = () => {\n      const query = search.trim().toLowerCase();\n      const category = new Map(data.categories.map((entry) => [entry.id, entry.name]));\n      const items = data.items.filter((item) => [item.name, item.notes, category.get(item.category_id)].some((value) => value?.toLowerCase().includes(query)));\n      $('#manage-items').innerHTML = items.length ? items.map((item) => `<div class=\"manage-row\">\n        ${thumbnail(item.image_url)}<div class=\"manage-copy\"><strong>${html(item.name)}</strong>\n        <small>${html(category.get(item.category_id) ?? 'Uncategorized')} · ${html(priceLabel(item))}</small></div>\n        ${Rank(item.priority)}<button class=\"button\" data-edit-item=\"${html(item.id)}\">Edit</button></div>`).join('')\n        : `<div class=\"studio-panel muted\">${query ? 'No matching items.' : 'Nothing on the list yet.'}</div>`;\n      bindImageFallback($('#manage-items'));\n    };\n    $('#search-items').addEventListener('input', (event) => { search = event.target.value; showItems(); });\n    showItems();\n  }\n\n  function renderSettings() {\n    $('#admin-section').innerHTML = `<div class=\"section-heading\"><div><h2>Categories</h2>\n      <p class=\"muted\">Manage the tabs visitors see above the list.</p></div><button class=\"button primary\" data-edit-category>${icon('plus')} Add category</button></div>\n      <div class=\"manage-list\">${data.categories.map((category) => `<div class=\"manage-row\"><div class=\"manage-copy\">\n        <strong>${html(category.name)}</strong><small>Order ${Number(category.display_order)}</small></div>\n        <button class=\"button\" data-edit-category=\"${html(category.id)}\">Edit</button></div>`).join('') || '<div class=\"studio-panel muted\">No categories yet.</div>'}</div>\n      <div class=\"studio-panel sharing-panel\"><div><h2>Public link</h2><a href=\"/\" class=\"back-link\">${html(location.origin)}</a></div>\n      <button class=\"button\" data-copy-url>Copy link</button></div>`;\n  }\n\n  function renderDecorations() {\n    $('#admin-section').innerHTML = `<div class=\"section-heading\"><div><h2>Decorations</h2>\n      <p class=\"muted\">Upload an image or GIF and place it around the wishlist.</p></div>\n      <button class=\"button primary\" data-edit-decoration>${icon('plus')} Add decoration</button></div>\n      <div class=\"manage-list\">${data.decorations.map((item) => `<div class=\"manage-row\">\n        ${thumbnail(item.asset_url, 'decoration-thumbnail')}<div class=\"manage-copy\"><strong>${html(item.name)}</strong>\n        <small>${html(ANCHORS[item.anchor])} · ${item.visible ? (item.mobile_visible ? 'Desktop and mobile' : 'Desktop') : 'Hidden'}</small></div>\n        <button class=\"button\" data-edit-decoration=\"${html(item.id)}\">Edit</button></div>`).join('') || '<div class=\"studio-panel muted\">No decorations yet.</div>'}</div>`;\n    bindImageFallback($('#admin-section'));\n  }\n\n  function openEditor(title, contents) {\n    const dialog = $('#editor');\n    if (dialog.open) dialog.close();\n    dialog.innerHTML = `<div class=\"dialog-heading\"><h2 id=\"editor-title\">${html(title)}</h2>\n      <button class=\"settings-link\" type=\"button\" aria-label=\"Close editor\" data-close>${icon('close')}</button></div>${contents}`;\n    dialog.showModal();\n    return dialog;\n  }\n\n  async function reload(message) {\n    try {\n      data = await api('/api/admin/data');\n      if ($('#editor').open) $('#editor').close();\n      feedback = message;\n      render();\n      announce(message);\n    } catch {\n      const dialog = $('#editor');\n      if (dialog.open) dialog.close();\n      feedback = message + ' Reload the dashboard to see the latest data.';\n      status(root, feedback);\n      announce(feedback);\n    }\n  }\n\n  function removeRecord(type, record, title) {\n    const name = record.name;\n    if (!window.confirm(type === 'categories'\n      ? `Delete “${name}”? Its items will become uncategorized.`\n      : `Delete “${name}”?`)) return;\n    const form = $('#editor form');\n    void withForm(form, async () => {\n      status(form, 'Deleting…');\n      await api(`/api/admin/${type}/${encodeURIComponent(record.id)}`, { method: 'DELETE' });\n      await reload(`${title} deleted.`);\n    });\n  }\n\n  function editItem(id) {\n    const record = data.items.find((item) => item.id === id);\n    const item = { ...(record ?? blankItem), price: record?.price == null ? '' : (record.price / 100).toFixed(2) };\n    const categories = [['', 'Uncategorized'], ...data.categories.map((category) => [category.id, category.name])];\n    const dialog = openEditor(record ? 'Edit item' : 'Add item', `<form class=\"editor-form\">\n      ${field('Product name', 'name', item.name, 'required maxlength=\"140\"')}\n      ${field('Product link', 'product_url', item.product_url, 'type=\"url\" required maxlength=\"2048\"')}\n      <div class=\"form-grid triple\">${field('Price', 'price', item.price, 'type=\"number\" inputmode=\"decimal\" min=\"0\" max=\"10000000\" step=\"0.01\"')}\n      ${field('Currency', 'currency', item.currency, 'required maxlength=\"3\" pattern=\"[A-Za-z]{3}\"')}${selectField('Category', 'category_id', item.category_id ?? '', categories)}</div>\n      <fieldset class=\"priority-field\"><legend>Desire ranking</legend>\n        <div class=\"priority-picker\">${PRIORITIES.map((name, index) => `<label title=\"${html(name)}\"><input type=\"radio\" name=\"priority\" value=\"${index + 1}\" ${checked(item.priority === index + 1)}><span>${index + 1}</span></label>`).join('')}</div>\n        <small data-priority-text>${html(PRIORITIES[item.priority - 1])}</small></fieldset>\n      <div class=\"image-controls\"><div data-image-preview>${thumbnail(item.image_url)}</div><div>\n      ${fileField('Upload product image')}${field('Or use an image link', 'image_url', item.image_url, 'maxlength=\"2048\" placeholder=\"https://\"')}</div></div>\n      ${area('Notes', 'notes', item.notes, 1600)}\n      ${buttons(record ? 'Save changes' : 'Add item')}\n      ${record ? '<button class=\"button danger\" type=\"button\" data-delete>Delete item</button>' : ''}</form>`);\n    const form = dialog.querySelector('form');\n    const file = form.elements.file;\n    const preview = form.querySelector('[data-image-preview]');\n    let temporary;\n    const updatePreview = () => {\n      if (temporary) URL.revokeObjectURL(temporary);\n      temporary = file.files[0] ? URL.createObjectURL(file.files[0]) : '';\n      preview.innerHTML = temporary ? `<span class=\"thumb\"><img src=\"${html(temporary)}\" alt=\"Product image preview\"></span>` : thumbnail(form.elements.image_url.value);\n      bindImageFallback(preview);\n    };\n    file.addEventListener('change', updatePreview);\n    form.elements.image_url.addEventListener('input', updatePreview);\n    dialog.addEventListener('close', () => { if (temporary) URL.revokeObjectURL(temporary); }, { once: true });\n    form.addEventListener('change', (event) => {\n      if (event.target.name === 'priority') form.querySelector('[data-priority-text]').textContent = PRIORITIES[event.target.value - 1];\n    });\n    dialog.querySelector('[data-delete]')?.addEventListener('click', () => removeRecord('items', record, 'Item'));\n    form.addEventListener('submit', (event) => {\n      event.preventDefault();\n      void withForm(form, async () => {\n        status(form, 'Saving item…');\n        const values = formRecord(form);\n        if (file.files[0]) {\n          const upload = await sendFile(file.files[0]);\n          form.elements.image_url.value = values.image_url = upload.url;\n          file.value = '';\n        }\n        await api('/api/admin/items' + (record ? '/' + record.id : ''), { method: record ? 'PUT' : 'POST', body: values });\n        await reload(record ? 'Item updated.' : 'Item added.');\n      });\n    });\n  }\n\n  function editCategory(id) {\n    const record = data.categories.find((entry) => entry.id === id);\n    const order = Math.min(999, Math.max(0, ...data.categories.map((entry) => entry.display_order)) + 10);\n    const dialog = openEditor(record ? 'Edit category' : 'Add category', `<form class=\"editor-form\">\n      ${field('Category name', 'name', record?.name, 'required maxlength=\"35\"')}\n      ${field('Display order', 'display_order', record?.display_order ?? order, 'type=\"number\" required min=\"0\" max=\"999\" step=\"1\"')}\n      ${buttons('Save category')}\n      ${record ? '<button class=\"button danger\" type=\"button\" data-delete>Delete category</button>' : ''}</form>`);\n    const form = dialog.querySelector('form');\n    dialog.querySelector('[data-delete]')?.addEventListener('click', () => removeRecord('categories', record, 'Category'));\n    form.addEventListener('submit', (event) => {\n      event.preventDefault();\n      void withForm(form, async () => {\n        status(form, 'Saving category…');\n        await api('/api/admin/categories' + (record ? '/' + record.id : ''), { method: record ? 'PUT' : 'POST', body: formRecord(form) });\n        await reload('Category saved.');\n      });\n    });\n  }\n\n  function renderAppearance(resetInputs = true) {\n    if (resetInputs) activeTheme = structuredClone(data.draft ?? data.appearance);\n    const { site, theme } = activeTheme;\n    const colours = { background: 'Background', card: 'Cards', accent: 'Accent', text: 'Text', muted: 'Secondary text', border: 'Borders', inactive: 'Inactive controls' };\n    const fonts = Object.entries(FONT_OPTIONS);\n    $('#admin-section').innerHTML = `<div class=\"section-heading\"><div><h2>Appearance</h2>\n      <p class=\"muted\">Preview edits and publish when they’re ready.</p></div></div>\n      <div class=\"appearance-grid\"><form id=\"appearance-form\" class=\"studio-panel editor-form\">\n      <h3>Site text</h3>${field('Website title', 'title', site.title, 'required maxlength=\"75\"')}\n      <div class=\"form-grid\">${field('Logo text', 'logo_text', site.logo_text, 'required maxlength=\"25\"')}\n      ${field('Theme name', 'theme_name', site.theme_name, 'required maxlength=\"40\"')}</div>\n      ${field('Subtitle', 'subtitle', site.subtitle, 'maxlength=\"200\"')}\n      ${area('Personal message', 'personal_message', site.personal_message, 2200)}\n      ${area('Footer text', 'footer_text', site.footer_text, 200)}\n      <h3>Theme</h3><div class=\"colour-grid\">${Object.entries(colours).map(([key, label]) =>\n        field(label, key, theme[key], 'type=\"color\"')).join('')}</div>\n      ${field('Border radius', 'radius', theme.radius, 'type=\"range\" min=\"0\" max=\"32\" step=\"1\"')}\n      <div class=\"form-grid triple\">${selectField('Heading font', 'heading_font', theme.heading_font, fonts)}\n      ${selectField('Body font', 'body_font', theme.body_font, fonts)}\n      ${selectField('Monospace font', 'mono_font', theme.mono_font, fonts)}</div>\n      ${fileField('Upload background image')}\n      ${field('Background image link', 'background_image', theme.background_image, 'placeholder=\"https://\" maxlength=\"2048\"')}\n      ${field('Background image opacity', 'background_opacity', theme.background_opacity, 'type=\"range\" min=\"0\" max=\"1\" step=\"0.05\"')}\n      <div class=\"form-actions\"><button type=\"submit\" value=\"published\" class=\"button primary\">Publish</button>\n      <button type=\"submit\" value=\"draft\" class=\"button\">Save draft</button></div>\n      <button class=\"button\" type=\"button\" data-restore-theme>Restore EARTH-616</button>${notice()}</form>\n      <div class=\"theme-preview-wrap\"><h3>Live preview</h3><div class=\"theme-preview\" data-theme-preview></div></div></div>`;\n    const form = $('#appearance-form');\n    const preview = $('[data-theme-preview]');\n    let localImage = '';\n    const readFields = () => {\n      for (const key of Object.keys(DEFAULT_SITE)) activeTheme.site[key] = form.elements[key].value;\n      for (const key of Object.keys(DEFAULT_THEME)) activeTheme.theme[key] = form.elements[key].value;\n      applyPreview();\n    };\n    function applyPreview() {\n      ThemeProvider(preview, activeTheme.theme);\n      if (localImage) preview.style.setProperty('--background-image', `url(\"${localImage}\")`);\n      preview.innerHTML = `<div class=\"site-background\"></div><div class=\"preview-content\">\n        <div class=\"wordmark\">${html(activeTheme.site.logo_text)}</div>\n        ${Header(activeTheme.site)}${PersonalMessage(activeTheme.site)}\n        <div class=\"wishlist-card preview-card\">${thumbnail('')}<div class=\"card-copy\"><div class=\"card-category\">TECH</div>\n        <h3>Product name</h3><div class=\"card-meta\">${Rank(4)}<span>$49.00 CAD</span></div></div></div>\n        ${Footer(activeTheme.site)}</div>`;\n    }\n    form.addEventListener('input', (event) => { if (event.target.name !== 'file') readFields(); });\n    form.elements.file.addEventListener('change', () => {\n      if (localImage) URL.revokeObjectURL(localImage);\n      localImage = form.elements.file.files[0] ? URL.createObjectURL(form.elements.file.files[0]) : '';\n      applyPreview();\n    });\n    $('[data-restore-theme]').addEventListener('click', () => {\n      if (localImage) URL.revokeObjectURL(localImage);\n      activeTheme = { site: { ...activeTheme.site, theme_name: DEFAULT_SITE.theme_name }, theme: { ...DEFAULT_THEME } };\n      renderAppearance(false);\n      status($('#appearance-form'), 'EARTH-616 restored in the preview. Publish to make it live.');\n    });\n    form.addEventListener('submit', (event) => {\n      event.preventDefault();\n      void withForm(form, async () => {\n        readFields();\n        status(form, 'Saving appearance…');\n        if (form.elements.file.files[0]) {\n          const uploaded = await sendFile(form.elements.file.files[0]);\n          activeTheme.theme.background_image = form.elements.background_image.value = uploaded.url;\n          form.elements.file.value = '';\n          if (localImage) URL.revokeObjectURL(localImage);\n          localImage = '';\n        }\n        const mode = event.submitter?.value || 'published';\n        await api('/api/admin/appearance/' + mode, { method: 'PUT', body: activeTheme });\n        await reload(mode === 'published' ? 'Appearance published.' : 'Private draft saved.');\n      });\n    });\n    applyPreview();\n  }\n\n  function editDecoration(id) {\n    const record = data.decorations.find((item) => item.id === id);\n    const draft = { ...(record ?? blankDecoration) };\n    const dialog = openEditor(record ? 'Edit decoration' : 'Add decoration', `<form class=\"editor-form\">\n      ${field('Name', 'name', draft.name, 'required maxlength=\"70\"')}${fileField(record ? 'Replace image' : 'Decoration image')}\n      ${DragPreview(draft)}\n      <div class=\"form-grid triple\">${selectField('Position', 'anchor', draft.anchor, Object.entries(ANCHORS))}\n      ${field('Horizontal %', 'x', draft.x, 'type=\"number\" required min=\"0\" max=\"100\" step=\"1\"')}\n      ${field('Vertical %', 'y', draft.y, 'type=\"number\" required min=\"0\" max=\"100\" step=\"1\"')}</div>\n      <small class=\"muted\">Drag to set a custom position. Decorations stay in the margins on desktop and in dedicated rows on smaller screens.</small>\n      <div class=\"form-grid\">${field('Size', 'size', draft.size, 'type=\"range\" min=\"24\" max=\"260\" step=\"1\"')}\n      ${field('Opacity', 'opacity', draft.opacity, 'type=\"range\" min=\"0\" max=\"1\" step=\"0.05\"')}</div>\n      <div class=\"form-grid\">${field('Display order', 'display_order', draft.display_order, 'type=\"number\" required min=\"0\" max=\"999\" step=\"1\"')}\n      <div class=\"checks\"><label><input name=\"visible\" type=\"checkbox\" ${checked(draft.visible)}> Visible</label>\n      <label><input name=\"mobile_visible\" type=\"checkbox\" ${checked(draft.mobile_visible)}> Show on mobile</label></div></div>\n      ${buttons('Save decoration')}\n      ${record ? '<button type=\"button\" class=\"button danger\" data-delete>Delete decoration</button>' : ''}</form>`);\n    const form = dialog.querySelector('form');\n    const preview = form.querySelector('[data-position-preview]');\n    let temporary = '';\n    const readValues = () => {\n      Object.assign(draft, formRecord(form), { visible: form.elements.visible.checked, mobile_visible: form.elements.mobile_visible.checked });\n      setDragImage(preview, draft, temporary);\n    };\n    form.addEventListener('input', (event) => {\n      if (['x', 'y'].includes(event.target.name)) form.elements.anchor.value = 'custom';\n      if (event.target.name !== 'file') readValues();\n    });\n    form.elements.file.addEventListener('change', () => {\n      if (temporary) URL.revokeObjectURL(temporary);\n      temporary = form.elements.file.files[0] ? URL.createObjectURL(form.elements.file.files[0]) : '';\n      if (form.elements.file.files[0] && !form.elements.name.value) {\n        form.elements.name.value = form.elements.file.files[0].name.replace(/\\.[^.]+$/, '').slice(0, 70);\n      }\n      readValues();\n    });\n    dialog.addEventListener('close', () => { if (temporary) URL.revokeObjectURL(temporary); }, { once: true });\n    bindDrag(preview, (x, y) => {\n      form.elements.anchor.value = 'custom';\n      form.elements.x.value = x;\n      form.elements.y.value = y;\n      readValues();\n    }, () => draft);\n    dialog.querySelector('[data-delete]')?.addEventListener('click', () => removeRecord('decorations', record, 'Decoration'));\n    form.addEventListener('submit', (event) => {\n      event.preventDefault();\n      void withForm(form, async () => {\n        readValues();\n        status(form, 'Saving decoration…');\n        if (form.elements.file.files[0]) {\n          const uploaded = await sendFile(form.elements.file.files[0]);\n          draft.asset_url = uploaded.url;\n          draft.asset_type = uploaded.type;\n          form.elements.file.value = '';\n          if (temporary) URL.revokeObjectURL(temporary);\n          temporary = '';\n          setDragImage(preview, draft);\n        }\n        if (!draft.asset_url) throw new Error('Choose a decoration image.');\n        await api('/api/admin/decorations' + (record ? '/' + record.id : ''), { method: record ? 'PUT' : 'POST', body: draft });\n        await reload('Decoration saved.');\n      });\n    });\n  }\n\n  root.addEventListener('click', async (event) => {\n    const button = event.target.closest('button');\n    if (!button) return;\n    const { dataset } = button;\n    if (dataset.section) { section = dataset.section; feedback = ''; render(); }\n    if ('editItem' in dataset) editItem(dataset.editItem);\n    if ('editCategory' in dataset) editCategory(dataset.editCategory);\n    if ('editDecoration' in dataset) editDecoration(dataset.editDecoration);\n    if ('close' in dataset) $('#editor').close();\n    if ('copyUrl' in dataset) {\n      try { await navigator.clipboard.writeText(location.origin); status(root, 'Public link copied.'); }\n      catch { status(root, 'Select the public link above to copy it manually.'); }\n    }\n    if ('logout' in dataset) {\n      button.disabled = true;\n      try {\n        await api('/api/auth/logout', { method: 'POST' });\n        data = undefined;\n        renderLogin({ setup: false });\n      } catch (failure) {\n        status(root, failure.message, 'error');\n        button.disabled = false;\n      }\n    }\n  });\n  await load();\n}\n","type":"text/javascript; charset=utf-8"},"/client/app.js":{"content":"import { DEFAULT_SITE, DEFAULT_THEME } from '../shared/config.js';\nimport { DecorationLayer } from './decorations.js';\nimport { applyLayout, Footer, Header, Navigation, PersonalMessage } from './layout.js';\nimport { ThemeProvider } from './theme.js';\nimport { announce, api, bindImageFallback, html } from './ui.js';\nimport { CategoryFilter, matchingItems, PriceFilter, SortControl, WishlistList } from './wishlist.js';\n\nconst root = document.querySelector('#app');\nif (location.pathname.startsWith('/admin')) {\n  import('./admin.js').then(({ AdminDashboard }) => AdminDashboard(root)).catch(() => {\n    root.innerHTML = '<main id=\"main\" class=\"standalone\"><h1>Dashboard unavailable</h1><a href=\"/admin\">Try again</a></main>';\n  });\n} else {\n  publicWishlist();\n}\n\nfunction publicWishlist() {\n  const defaults = { category: '', price: 'all', min: '', max: '', sort: 'most' };\n  const filters = { ...defaults };\n  const empty = { items: [], categories: [], decorations: [], appearance: { site: DEFAULT_SITE, theme: DEFAULT_THEME } };\n  let data = empty;\n  let loaded = false;\n  let fetching = false;\n  let furtherRefresh = false;\n  let connection = 'connecting';\n  let streamActive = false;\n  let streamRevision = Infinity;\n  let lastSse = 0;\n\n  root.innerHTML = `<div class=\"site-shell\"><div class=\"site-background\"></div><div id=\"decor-layer\"></div>\n    <div id=\"navigation\"></div><main class=\"site-content\" id=\"main\"><div id=\"site-header\"></div>\n    <section class=\"catalog\" aria-label=\"Wishlist items\">\n      <div id=\"categories\"></div>\n      <div class=\"catalog-toolbar\"><div class=\"catalog-count\"><span>INDEX</span><span class=\"count-slash\">/</span><output id=\"count\">—</output></div>\n        <div class=\"toolbar-controls\">${SortControl(filters.sort)}${PriceFilter(filters)}</div></div>\n      <div id=\"custom-price\" class=\"custom-price\" hidden>\n        <label>Min price <input type=\"number\" placeholder=\"0\" min=\"0\" step=\"0.01\" inputmode=\"decimal\" id=\"min-price\"></label>\n        <label>Max price <input type=\"number\" placeholder=\"Any\" min=\"0\" step=\"0.01\" inputmode=\"decimal\" id=\"max-price\"></label>\n      </div><p id=\"catalog-status\" class=\"catalog-status\" role=\"status\" hidden></p>\n      <div id=\"wishlist-list\" class=\"wishlist-list\"></div>\n      <p id=\"wishlist-reassurance\" class=\"wishlist-reassurance\" hidden>Desire ratings are just my personal preferences.</p>\n    </section><div id=\"site-footer\"></div></main></div>`;\n  const $ = (selector) => root.querySelector(selector);\n\n  function updateConnection(state) {\n    connection = state;\n    const indicator = $('[data-connection]');\n    if (!indicator) return;\n    indicator.dataset.state = state;\n    indicator.lastElementChild.textContent = { live: 'Live', refreshing: 'Syncing', connecting: 'Connecting', offline: 'Offline' }[state];\n  }\n\n  function updateSyncStatus() {\n    const synchronized = loaded && streamActive && data.revision >= streamRevision;\n    updateConnection(!navigator.onLine ? 'offline' : synchronized ? 'live' : loaded ? 'refreshing' : 'connecting');\n  }\n\n  function renderCategories() {\n    const previous = $('#categories nav');\n    const current = document.activeElement?.dataset.category;\n    const scroll = previous?.scrollLeft ?? 0;\n    $('#categories').innerHTML = CategoryFilter(data.categories, filters.category);\n    $('#categories nav').scrollLeft = scroll;\n    if (current !== undefined) {\n      [...$('#categories nav').children].find((button) => button.dataset.category === current)?.focus({ preventScroll: true });\n    }\n  }\n\n  function renderItems() {\n    const list = $('#wishlist-list');\n    const items = matchingItems(data.items, filters);\n    const categories = new Map(data.categories.map((entry) => [entry.id, entry.name]));\n    $('#count').textContent = loaded ? String(items.length).padStart(3, '0') : '—';\n    const invalidRange = filters.price === 'custom' && filters.min !== '' && filters.max !== '' && Number(filters.min) > Number(filters.max);\n    const minimum = $('#min-price');\n    const maximum = $('#max-price');\n    const invalidNumeric = filters.price === 'custom' && (!minimum.validity.valid || !maximum.validity.valid);\n    const warning = invalidRange ? 'The maximum price must be at least the minimum.' : invalidNumeric ? 'Enter valid prices of zero or more.' : '';\n    const status = $('#catalog-status');\n    status.hidden = !warning;\n    status.textContent = warning;\n    list.innerHTML = !loaded && connection === 'offline'\n      ? '<div class=\"empty-state\"><h3>Wishlist unavailable</h3><p>Check your connection and try again.</p><button class=\"button\" data-retry>Retry</button></div>'\n      : WishlistList(items.map((item) => ({ item, category: categories.get(item.category_id) })), loaded, data.items.length);\n    $('#wishlist-reassurance').hidden = !items.length;\n    bindImageFallback(list);\n  }\n\n  function render() {\n    ThemeProvider(document.documentElement, data.appearance.theme);\n    applyLayout(root, data.layout);\n    document.title = `${data.appearance.site.title} · ${data.appearance.site.theme_name}`;\n    const decorations = DecorationLayer(data.decorations);\n    $('#navigation').innerHTML = Navigation(data.appearance.site);\n    $('#site-header').innerHTML = Header(data.appearance.site) + decorations.header + PersonalMessage(data.appearance.site);\n    $('#decor-layer').innerHTML = decorations.desktop;\n    $('#site-footer').innerHTML = decorations.footer + Footer(data.appearance.site, data.updated_at);\n    if (!data.categories.some((category) => category.id === filters.category)) filters.category = '';\n    $('.price-control').title = data.items.some((item) => item.currency !== 'CAD')\n      ? 'Prices use their listed currency. Filters compare listed amounts.'\n      : '';\n    renderCategories();\n    renderItems();\n    updateConnection(connection);\n  }\n\n  async function refresh() {\n    if (fetching) { furtherRefresh = true; return; }\n    fetching = true;\n    try {\n      const fresh = await api('/api/wishlist', { signal: AbortSignal.timeout(12_000) });\n      const change = !loaded || data.revision !== fresh.revision;\n      data = fresh;\n      loaded = true;\n      updateSyncStatus();\n      if (change) render();\n    } catch {\n      updateConnection('offline');\n      if (!loaded) renderItems();\n    } finally {\n      fetching = false;\n      if (furtherRefresh) { furtherRefresh = false; void refresh(); }\n    }\n  }\n\n  root.addEventListener('click', (event) => {\n    const category = event.target.closest('[data-category]');\n    if (category) {\n      filters.category = category.dataset.category;\n      renderCategories();\n      renderItems();\n      announce(`${Number($('#count').textContent)} matching items`);\n    } else if (event.target.closest('[data-clear-filters]')) {\n      Object.assign(filters, defaults);\n      $('#sort-control').value = filters.sort;\n      $('#price-control').value = filters.price;\n      $('#custom-price').hidden = true;\n      $('#min-price').value = '';\n      $('#max-price').value = '';\n      renderCategories();\n      renderItems();\n      $('[data-category=\"\"]').focus();\n    } else if (event.target.closest('[data-retry]')) {\n      void refresh();\n    }\n  });\n  root.addEventListener('change', (event) => {\n    if (event.target.id === 'price-control') {\n      filters.price = event.target.value;\n      $('#custom-price').hidden = filters.price !== 'custom';\n      renderItems();\n    } else if (event.target.id === 'sort-control') {\n      filters.sort = event.target.value;\n      renderItems();\n    }\n  });\n  root.addEventListener('input', (event) => {\n    if (event.target.id === 'min-price' || event.target.id === 'max-price') {\n      filters[event.target.id.split('-')[0]] = event.target.value;\n      renderItems();\n    }\n  });\n  render();\n  void refresh();\n  const live = new EventSource('/api/events');\n  function onSignal() {\n    lastSse = Date.now();\n    streamActive = true;\n    updateSyncStatus();\n    if (!loaded || data.revision < streamRevision) void refresh();\n  }\n  live.addEventListener('heartbeat', onSignal);\n  live.addEventListener('revision', (event) => {\n    streamRevision = Number(event.data);\n    onSignal();\n  });\n  live.onerror = () => {\n    streamActive = false;\n    if (navigator.onLine) { updateConnection('refreshing'); void refresh(); }\n    else updateConnection('offline');\n  };\n  setInterval(() => {\n    if (Date.now() - lastSse > 15_000) {\n      streamActive = false;\n      if (document.visibilityState === 'visible') void refresh();\n    }\n  }, 7_000);\n  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); });\n  window.addEventListener('online', () => void refresh());\n  window.addEventListener('offline', () => {\n    streamActive = false;\n    updateConnection('offline');\n  });\n}\n","type":"text/javascript; charset=utf-8"},"/client/decorations.js":{"content":"import { ANCHORS, mediaUrl } from '../shared/config.js';\nimport { html } from './ui.js';\n\nconst anchorCoordinates = {\n  'top-left': [0, 9], 'top-right': [100, 9], 'bottom-left': [0, 92], 'bottom-right': [100, 92],\n  header: [100, 22], footer: [0, 98],\n};\n\nexport function coordinates(decoration) {\n  return anchorCoordinates[decoration.anchor] ?? [Number(decoration.x), Number(decoration.y)];\n}\n\nfunction decorationImage(decoration) {\n  return `<img src=\"${html(mediaUrl(decoration.asset_url))}\" alt=\"\" draggable=\"false\">`;\n}\n\nexport function DecorationLayer(decorations) {\n  const visible = decorations.filter((item) => item.visible && mediaUrl(item.asset_url));\n  const images = visible.map((item) => {\n    const [x, y] = coordinates(item);\n    const left = x < 50;\n    const desktopCross = left ? x * 2 : (100 - x) * 2;\n    const motion = ['image/gif', 'image/webp', 'image/png'].includes(item.asset_type) ? 'potential-motion' : '';\n    return `<div class=\"decoration ${left ? 'rail-left' : 'rail-right'} ${motion}\"\n      style=\"--cross:${desktopCross}%;--y:${y}%;--size:${Number(item.size)}px;--alpha:${Number(item.opacity)}\">\n      ${decorationImage(item)}</div>`;\n  });\n  const mobile = (top) => visible.filter((item) => item.mobile_visible && (coordinates(item)[1] < 50) === top)\n    .map((item) => `<span class=\"${item.asset_type === 'image/jpeg' ? '' : 'potential-motion'}\"\n      style=\"--size:${Number(item.size)}px;--alpha:${Number(item.opacity)}\">${decorationImage(item)}</span>`).join('');\n  const upper = mobile(true);\n  const lower = mobile(false);\n  return {\n    desktop: images.length ? `<div class=\"decor-layer\" aria-hidden=\"true\">${images.join('')}</div>` : '',\n    header: upper ? `<div class=\"mobile-decorations\" aria-hidden=\"true\">${upper}</div>` : '',\n    footer: lower ? `<div class=\"mobile-decorations\" aria-hidden=\"true\">${lower}</div>` : '',\n  };\n}\n\nexport function DragPreview(decoration) {\n  const [x, y] = coordinates(decoration);\n  return `<div class=\"position-preview\" data-position-preview>\n    <div class=\"preview-wire\" aria-hidden=\"true\"><div></div><div></div><div></div><div></div></div>\n    <button type=\"button\" class=\"drag-decoration\" data-drag aria-label=\"Move decoration. Use arrow keys or drag.\"\n      style=\"--x:${x}%;--y:${y}%;--size:${Number(decoration.size)}px;--alpha:${Number(decoration.opacity)}\"\n      ${decoration.asset_url ? '' : 'hidden'}>${decoration.asset_url ? decorationImage(decoration) : ''}</button>\n  </div>`;\n}\n\nexport function setDragImage(preview, decoration, temporary = '') {\n  const button = preview.querySelector('[data-drag]');\n  const [x, y] = coordinates(decoration);\n  const source = temporary || mediaUrl(decoration.asset_url);\n  button.hidden = !source;\n  if (button.querySelector('img')?.getAttribute('src') !== source) {\n    button.innerHTML = source ? `<img src=\"${html(source)}\" alt=\"\" draggable=\"false\">` : '';\n  }\n  button.style.setProperty('--x', x + '%');\n  button.style.setProperty('--y', y + '%');\n  button.style.setProperty('--size', Number(decoration.size) + 'px');\n  button.style.setProperty('--alpha', Number(decoration.opacity));\n}\n\nexport function bindDrag(preview, change, getDecoration) {\n  const button = preview.querySelector('[data-drag]');\n  const clamp = (value) => Math.max(0, Math.min(100, Math.round(value)));\n  let pointer;\n  const move = (event) => {\n    if (event.pointerId !== pointer) return;\n    const box = preview.getBoundingClientRect();\n    change(clamp((event.clientX - box.left) / box.width * 100), clamp((event.clientY - box.top) / box.height * 100));\n  };\n  button.addEventListener('pointerdown', (event) => {\n    pointer = event.pointerId;\n    button.setPointerCapture(pointer);\n  });\n  button.addEventListener('pointermove', move);\n  button.addEventListener('pointerup', () => { pointer = undefined; });\n  button.addEventListener('lostpointercapture', () => { pointer = undefined; });\n  button.addEventListener('keydown', (event) => {\n    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];\n    if (!direction) return;\n    event.preventDefault();\n    const [x, y] = coordinates(getDecoration());\n    change(clamp(x + direction[0] * 2), clamp(y + direction[1] * 2));\n  });\n}\n","type":"text/javascript; charset=utf-8"},"/client/layout.js":{"content":"import { DEFAULT_LAYOUT } from '../shared/config.js';\nimport { html, icon } from './ui.js';\n\nexport function Navigation(site) {\n  return `<nav class=\"site-nav\" aria-label=\"Site\"><div class=\"nav-inner\">\n    <a class=\"wordmark\" href=\"/\">${html(site.logo_text)}</a>\n    <div class=\"nav-end\"><span class=\"connection\" data-connection data-state=\"connecting\"><i></i><span>Connecting</span></span>\n      <a class=\"settings-link\" href=\"/admin\" aria-label=\"Owner settings\" title=\"Owner settings\">${icon('settings')}</a></div>\n  </div></nav>`;\n}\n\nexport function Header(site) {\n  return `<header class=\"hero\">\n    <div class=\"hero-copy\">\n      <p class=\"theme-marker\"><span>//</span> ${html(site.theme_name)}</p>\n      <h1>${html(site.title)}</h1>\n      ${site.subtitle ? `<p class=\"subtitle\">${html(site.subtitle)}</p>` : ''}\n    </div><div class=\"hero-geometry\" aria-hidden=\"true\"><div></div><div></div><div></div><div></div><span></span></div>\n  </header>`;\n}\n\nexport function PersonalMessage(site) {\n  return site.personal_message ? `<aside class=\"personal-message\" aria-label=\"Personal message\">\n    <span class=\"message-symbol\" aria-hidden=\"true\">✳</span><p>${html(site.personal_message)}</p></aside>` : '';\n}\n\nexport function Footer(site, updatedAt) {\n  let displayedDate = '';\n  if (updatedAt) {\n    displayedDate = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeZone: 'America/Edmonton' }).format(new Date(updatedAt));\n  }\n  return `<footer class=\"site-footer\">${html(site.footer_text).split('\\n').map((line) => `<span>${line}</span>`).join('')}\n    ${displayedDate ? `<time datetime=\"${html(updatedAt)}\">Updated ${html(displayedDate)}</time>` : ''}</footer>`;\n}\n\nexport function applyLayout(root, configuration) {\n  const width = Number(configuration?.content_width);\n  root.style.setProperty('--content-width', `${width >= 600 && width <= 1300 ? width : DEFAULT_LAYOUT.content_width}px`);\n}\n","type":"text/javascript; charset=utf-8"},"/client/theme.js":{"content":"import { DEFAULT_THEME, mediaUrl } from '../shared/config.js';\n\nconst fonts = {\n  system: '',\n  geometric: 'Avenir Next, Century Gothic, system-ui, sans-serif',\n  condensed: 'Impact, Haettenschweiler, Arial Narrow, sans-serif',\n  serif: 'Georgia, Cambria, serif',\n  console: 'Consolas, Monaco, monospace',\n  courier: 'Courier New, monospace',\n};\nconst fallback = {\n  heading: '\"Arial Black\", \"Segoe UI\", system-ui, sans-serif',\n  body: '\"Segoe UI\", system-ui, sans-serif',\n  mono: '\"Cascadia Mono\", Consolas, monospace',\n};\n\nexport function ThemeProvider(target, configuration) {\n  const theme = { ...DEFAULT_THEME, ...configuration };\n  for (const name of ['background', 'card', 'accent', 'text', 'muted', 'border', 'inactive']) {\n    const color = /^#[0-9a-f]{6}$/i.test(theme[name]) ? theme[name] : DEFAULT_THEME[name];\n    target.style.setProperty(`--${name}`, color);\n  }\n  for (const name of ['heading', 'body', 'mono']) {\n    target.style.setProperty(`--font-${name}`, fonts[theme[`${name}_font`]] || fallback[name]);\n  }\n  target.style.setProperty('--radius', `${Number(theme.radius)}px`);\n  target.style.setProperty('--image-opacity', String(theme.background_opacity));\n  const source = mediaUrl(theme.background_image);\n  target.style.setProperty('--background-image', source ? `url(\"${source.replaceAll('\"', '%22')}\")` : 'none');\n}\n","type":"text/javascript; charset=utf-8"},"/client/ui.js":{"content":"import { mediaUrl } from '../shared/config.js';\n\nexport function html(value) {\n  return String(value ?? '').replace(/[&<>\"']/g, (character) => ({\n    '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', \"'\": '&#39;',\n  })[character]);\n}\n\nconst icons = {\n  settings: '<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.54V21a2 2 0 0 1-4 0v-.08A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.63 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 0 1 0-4h.08A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.63a1.7 1.7 0 0 0 1-1.55V3a2 2 0 0 1 4 0v.08A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.52 1H21a2 2 0 0 1 0 4h-.08A1.7 1.7 0 0 0 19.4 15Z\"/>',\n  link: '<path d=\"M7 17 17 7M7 7h10v10\"/>',\n  image: '<rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"m3 16 5-5 4 4 3-3 6 6\"/><circle cx=\"15\" cy=\"8\" r=\"1\"/>',\n  filter: '<path d=\"M4 7h16M7 12h10m-7 5h4\"/><circle cx=\"8\" cy=\"7\" r=\"1.5\"/><circle cx=\"15\" cy=\"12\" r=\"1.5\"/>',\n  chevron: '<path d=\"m7 10 5 5 5-5\"/>',\n  layers: '<path d=\"m12 3 9 4.5-9 4.5-9-4.5L12 3Zm-9 9 9 4.5 9-4.5m-18 4.5 9 4.5 9-4.5\"/>',\n  plus: '<path d=\"M12 5v14M5 12h14\"/>',\n  close: '<path d=\"m6 6 12 12M6 18 18 6\"/>',\n};\n\nexport function icon(name) {\n  return `<svg aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\"\n    stroke-width=\"1.55\" stroke-linecap=\"round\" stroke-linejoin=\"round\">${icons[name] ?? ''}</svg>`;\n}\n\nexport function announce(message) {\n  document.querySelector('#announcements').textContent = message;\n}\n\nexport function status(root, message, kind = '') {\n  const line = root.querySelector('[data-status]');\n  if (!line) return;\n  line.textContent = message;\n  line.dataset.kind = kind;\n}\n\nexport async function api(path, options = {}) {\n  const headers = { ...options.headers };\n  let body = options.body;\n  if (body && !(body instanceof File)) {\n    headers['content-type'] = 'application/json';\n    body = JSON.stringify(body);\n  }\n  const response = await fetch(path, { ...options, credentials: 'same-origin', headers, body });\n  const result = await response.json().catch(() => ({}));\n  if (!response.ok) throw Object.assign(new Error(result.error ?? 'The server is temporarily unavailable.'), { status: response.status });\n  return result;\n}\n\nexport function bindImageFallback(root) {\n  for (const image of root.querySelectorAll('img[data-fallback]')) {\n    const showPlaceholder = () => {\n      image.hidden = true;\n      image.previousElementSibling.hidden = false;\n    };\n    image.addEventListener('error', showPlaceholder, { once: true });\n    if (image.complete && !image.naturalWidth) showPlaceholder();\n  }\n}\n\nexport function thumbnail(url, className = '') {\n  const source = mediaUrl(url);\n  return `<span class=\"thumb ${className}\"><span class=\"thumb-placeholder\" ${source ? 'hidden' : ''}>${icon('image')}</span>\n    ${source ? `<img data-fallback src=\"${html(source)}\" alt=\"\" loading=\"lazy\" decoding=\"async\">` : ''}</span>`;\n}\n\nexport function options(list, selected) {\n  return list.map(([value, label]) => `<option value=\"${html(value)}\" ${String(selected) === String(value) ? 'selected' : ''}>${html(label)}</option>`).join('');\n}\n\nexport async function withForm(form, operation) {\n  if (form.dataset.busy) return;\n  form.dataset.busy = 'true';\n  const buttons = [...form.querySelectorAll('button:not([disabled])')];\n  buttons.forEach((button) => { button.disabled = true; });\n  try {\n    await operation();\n  } catch (failure) {\n    status(form, failure.message, 'error');\n  } finally {\n    delete form.dataset.busy;\n    buttons.forEach((button) => { button.disabled = false; });\n  }\n}\n","type":"text/javascript; charset=utf-8"},"/client/wishlist.js":{"content":"import { PRIORITIES, safeUrl } from '../shared/config.js';\nimport { html, icon, options, thumbnail } from './ui.js';\n\nexport const SORTS = [\n  ['most', 'Most wanted'], ['least', 'Least wanted'], ['low', 'Lowest price'],\n  ['high', 'Highest price'], ['new', 'Recently added'],\n];\nexport const PRICES = [\n  ['all', 'All prices'], ['under25', 'Under $25'], ['25to50', '$25–$50'],\n  ['50to100', '$50–$100'], ['100to200', '$100–$200'], ['over200', 'Over $200'], ['custom', 'Custom price range'],\n];\n\nconst bounds = {\n  under25: [0, 2499], '25to50': [2500, 4999], '50to100': [5000, 9999],\n  '100to200': [10000, 20000], over200: [20001, Infinity],\n};\nconst currencyFormats = new Map();\n\nexport function priceLabel(item) {\n  if (item.price === null || item.price === undefined) return 'Price not listed';\n  if (!currencyFormats.has(item.currency)) {\n    currencyFormats.set(item.currency, new Intl.NumberFormat('en-CA', {\n      style: 'currency', currency: item.currency, currencyDisplay: 'narrowSymbol',\n      minimumFractionDigits: 2, maximumFractionDigits: 2,\n    }));\n  }\n  return `${currencyFormats.get(item.currency).format(item.price / 100)} ${item.currency}`;\n}\n\nexport function matchingItems(items, filters) {\n  const selectedRange = bounds[filters.price] ?? [\n    filters.min === '' ? 0 : Math.round(Number(filters.min) * 100),\n    filters.max === '' ? Infinity : Math.round(Number(filters.max) * 100),\n  ];\n  return items.filter((item) => {\n    if (filters.category && item.category_id !== filters.category) return false;\n    return filters.price === 'all' || (item.price !== null && item.price >= selectedRange[0] && item.price <= selectedRange[1]);\n  }).sort((left, right) => {\n    const recent = right.created_at.localeCompare(left.created_at) || left.id.localeCompare(right.id);\n    if (filters.sort === 'low' || filters.sort === 'high') {\n      if (left.price === null) return right.price === null ? recent : 1;\n      if (right.price === null) return -1;\n      return (filters.sort === 'low' ? left.price - right.price : right.price - left.price) || recent;\n    }\n    if (filters.sort === 'new') return recent;\n    return (filters.sort === 'least' ? left.priority - right.priority : right.priority - left.priority) || recent;\n  });\n}\n\nexport function CategoryFilter(categories, selected) {\n  const choices = [{ id: '', name: 'All items' }, ...categories];\n  return `<nav class=\"category-list\" aria-label=\"Wishlist categories\">\n    ${choices.map((category) => `<button type=\"button\" data-category=\"${html(category.id)}\" aria-pressed=\"${category.id === selected}\">\n      ${html(category.name)}</button>`).join('')}\n  </nav>`;\n}\n\nexport function SortControl(selected) {\n  return `<label class=\"toolbar-control\"><span class=\"visually-hidden\">Sort by</span><select id=\"sort-control\">\n    ${options(SORTS, selected)}</select>${icon('chevron')}</label>`;\n}\n\nexport function PriceFilter(filters) {\n  return `<label class=\"toolbar-control price-control\">${icon('filter')}<span class=\"visually-hidden\">Price filter</span>\n    <select id=\"price-control\">${options(PRICES, filters.price)}</select>${icon('chevron')}</label>`;\n}\n\nexport function Rank(rank) {\n  const value = Number(rank);\n  return `<span class=\"rank\" aria-label=\"${value} out of 5. ${html(PRIORITIES[value - 1])}\" title=\"${html(PRIORITIES[value - 1])}\">\n    <span class=\"rank-bars\" aria-hidden=\"true\">${Array.from({ length: 5 }, (_, index) => `<i ${index < value ? 'class=\"filled\"' : ''}></i>`).join('')}</span>\n    <span aria-hidden=\"true\">${value}/5</span></span>`;\n}\n\nexport function WishlistCard(item, category) {\n  const href = safeUrl(item.product_url);\n  return `<a class=\"wishlist-card\" href=\"${html(href)}\" target=\"_blank\" rel=\"noopener noreferrer\">\n    ${thumbnail(item.image_url)}\n    <div class=\"card-copy\">\n      <div class=\"card-category\">${html(category ?? 'Uncategorized')}</div>\n      <h3>${html(item.name)}</h3>\n      <div class=\"card-meta\">${Rank(item.priority)}<span class=\"card-price\">${html(priceLabel(item))}</span></div>\n      ${item.notes ? `<p>${html(item.notes)}</p>` : ''}\n    </div>\n    <span class=\"outbound\">${icon('link')}<span class=\"visually-hidden\">Open product in a new tab</span></span>\n  </a>`;\n}\n\nexport function WishlistList(items, dataAvailable, totalItems) {\n  if (!dataAvailable) return `<div class=\"empty-state\" role=\"status\">${icon('layers')}<h3>Connecting to the wishlist</h3><p>Loading the latest items.</p></div>`;\n  if (!items.length) {\n    return `<div class=\"empty-state\">${icon('layers')}<h3>${totalItems ? 'No matching items' : 'Nothing on the list yet'}</h3>\n      <p>${totalItems ? 'Try a different category or price range.' : 'New finds will appear here.'}</p>\n      ${totalItems ? '<button type=\"button\" class=\"button\" data-clear-filters>Clear filters</button>' : ''}</div>`;\n  }\n  return items.map(({ item, category }) => WishlistCard(item, category)).join('');\n}\n","type":"text/javascript; charset=utf-8"},"/shared/config.js":{"content":"export const DEFAULT_SITE = Object.freeze({\n  logo_text: '✳ / J.WL',\n  theme_name: 'EARTH-616',\n  title: 'THE WISHLIST.',\n  subtitle: 'An evolving archive of my questionable spending desires.',\n  personal_message: \"Please don't ever feel obligated to get me anything!! I'd genuinely appreciate literally anything, and you don't even need to get me anything at all. I mostly made this website for fun and so you guys have something to reference in the future.\",\n  footer_text: 'EARTH-616 // BUILD 1.0\\nEND OF TRANSMISSION.',\n});\n\nexport const DEFAULT_THEME = Object.freeze({\n  background: '#101014',\n  card: '#1B1B21',\n  accent: '#FF424C',\n  text: '#F4F4F5',\n  muted: '#9999A4',\n  border: '#303038',\n  inactive: '#393940',\n  radius: 12,\n  heading_font: 'system',\n  body_font: 'system',\n  mono_font: 'system',\n  background_image: '',\n  background_opacity: 0.2,\n});\n\nexport const DEFAULT_LAYOUT = Object.freeze({ content_width: 960, card_layout: 'horizontal' });\nexport const DEFAULT_CATEGORIES = ['Tech', 'Clothing', 'Collectibles', 'Music', 'Experiences', 'Other'];\nexport const PRIORITIES = ['A little something', 'Would be cool', 'Would love', 'Really want', 'Currently obsessed'];\nexport const ANCHORS = Object.freeze({\n  'top-left': 'Top left', 'top-right': 'Top right', 'bottom-left': 'Bottom left',\n  'bottom-right': 'Bottom right', header: 'Header', footer: 'Footer', custom: 'Custom position',\n});\nexport const FONT_OPTIONS = Object.freeze({\n  system: 'System', geometric: 'Geometric', condensed: 'Condensed', serif: 'Serif',\n  console: 'Console', courier: 'Courier',\n});\nexport const MAX_IMAGE_BYTES = 8 * 1024 * 1024;\nexport const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];\nexport const MEDIA_PATH = /^\\/media\\/[a-f0-9-]{36}\\.(png|jpg|gif|webp)$/;\n\nexport function safeUrl(value) {\n  if (typeof value !== 'string' || !value || value.length > 2048) return '';\n  try {\n    const url = new URL(value);\n    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';\n  } catch {\n    return '';\n  }\n}\n\nexport function mediaUrl(value) {\n  return MEDIA_PATH.test(value ?? '') ? value : safeUrl(value);\n}\n","type":"text/javascript; charset=utf-8"}};

const modules_config = (() => {
const DEFAULT_SITE = Object.freeze({
  logo_text: '✳ / J.WL',
  theme_name: 'EARTH-616',
  title: 'THE WISHLIST.',
  subtitle: 'An evolving archive of my questionable spending desires.',
  personal_message: "Please don't ever feel obligated to get me anything!! I'd genuinely appreciate literally anything, and you don't even need to get me anything at all. I mostly made this website for fun and so you guys have something to reference in the future.",
  footer_text: 'EARTH-616 // BUILD 1.0\nEND OF TRANSMISSION.',
});

const DEFAULT_THEME = Object.freeze({
  background: '#101014',
  card: '#1B1B21',
  accent: '#FF424C',
  text: '#F4F4F5',
  muted: '#9999A4',
  border: '#303038',
  inactive: '#393940',
  radius: 12,
  heading_font: 'system',
  body_font: 'system',
  mono_font: 'system',
  background_image: '',
  background_opacity: 0.2,
});

const DEFAULT_LAYOUT = Object.freeze({ content_width: 960, card_layout: 'horizontal' });
const DEFAULT_CATEGORIES = ['Tech', 'Clothing', 'Collectibles', 'Music', 'Experiences', 'Other'];
const PRIORITIES = ['A little something', 'Would be cool', 'Would love', 'Really want', 'Currently obsessed'];
const ANCHORS = Object.freeze({
  'top-left': 'Top left', 'top-right': 'Top right', 'bottom-left': 'Bottom left',
  'bottom-right': 'Bottom right', header: 'Header', footer: 'Footer', custom: 'Custom position',
});
const FONT_OPTIONS = Object.freeze({
  system: 'System', geometric: 'Geometric', condensed: 'Condensed', serif: 'Serif',
  console: 'Console', courier: 'Courier',
});
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const MEDIA_PATH = /^\/media\/[a-f0-9-]{36}\.(png|jpg|gif|webp)$/;

function safeUrl(value) {
  if (typeof value !== 'string' || !value || value.length > 2048) return '';
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

function mediaUrl(value) {
  return MEDIA_PATH.test(value ?? '') ? value : safeUrl(value);
}

return { DEFAULT_SITE, DEFAULT_THEME, DEFAULT_LAYOUT, DEFAULT_CATEGORIES, PRIORITIES, ANCHORS, FONT_OPTIONS, MAX_IMAGE_BYTES, IMAGE_TYPES, MEDIA_PATH, safeUrl, mediaUrl };
})();

const modules_http = (() => {
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(value, status = 200, headers = {}) {
  return Response.json(value, {
    status,
    headers: {
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...headers,
    },
  });
}

function error(status, message) {
  throw new HttpError(status, message);
}

async function readBytes(request, limit, message) {
  if (Number(request.headers.get('content-length')) > limit) error(413, message);
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel().catch(() => {});
        error(413, message);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

async function body(request) {
  const content = await readBytes(request, 25_000, 'This form is too large.');
  let value;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(content));
  } catch {
    error(400, 'The form could not be read.');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) error(400, 'Invalid form.');
  return value;
}

function requireSameOrigin(request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    error(403, 'Open the dashboard directly to make changes.');
  }
}

return { HttpError, json, error, readBytes, body, requireSameOrigin };
})();

const modules_validation = (() => {
const { ANCHORS, DEFAULT_SITE, DEFAULT_THEME, FONT_OPTIONS, IMAGE_TYPES, MEDIA_PATH, mediaUrl, safeUrl } = modules_config;
const { error } = modules_http;

function text(value, label, limit, required = false) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (clean.length > limit || (required && !clean) || /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(clean)) {
    error(400, `${label} ${required ? 'must contain 1 to' : 'can contain up to'} ${limit} characters.`);
  }
  return clean;
}

function number(value, label, min, max, integer = false) {
  if (value === '' || value === null || typeof value === 'boolean' || !Number.isFinite(Number(value))) {
    error(400, `${label} is required.`);
  }
  const result = Number(value);
  if (result < min || result > max || (integer && !Number.isInteger(result))) {
    error(400, `${label} must be between ${min} and ${max}.`);
  }
  return result;
}

function image(value) {
  const normalized = mediaUrl(value);
  if (value && !normalized) error(400, 'Use a valid HTTP or HTTPS image link.');
  return normalized;
}

function item(input) {
  const productUrl = safeUrl(typeof input.product_url === 'string' ? input.product_url.trim() : '');
  if (!productUrl) error(400, 'Use a valid HTTP or HTTPS product link.');
  const currency = text(input.currency || 'CAD', 'Currency', 3, true).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) error(400, 'Use a three-letter currency code such as CAD.');
  const price = input.price === '' || input.price == null ? null : number(input.price, 'Price', 0, 10_000_000);
  return [
    text(input.name, 'Product name', 140, true), productUrl, image(input.image_url) || null,
    price === null ? null : Math.round(price * 100), currency, input.category_id || null,
    number(input.priority, 'Desire ranking', 1, 5, true), text(input.notes, 'Notes', 1600),
  ];
}

function category(input) {
  return [text(input.name, 'Category name', 35, true), number(input.display_order, 'Order', 0, 999, true)];
}

function appearance(input) {
  const site = {};
  for (const key of Object.keys(DEFAULT_SITE)) {
    const limit = { logo_text: 25, theme_name: 40, title: 75, subtitle: 200, personal_message: 2200, footer_text: 200 }[key];
    site[key] = text(input.site?.[key], key.replaceAll('_', ' '), limit, ['title', 'logo_text', 'theme_name'].includes(key));
  }
  const theme = { ...DEFAULT_THEME };
  for (const key of ['background', 'card', 'accent', 'text', 'muted', 'border', 'inactive']) {
    const color = input.theme?.[key];
    if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) error(400, 'Choose valid theme colours.');
    theme[key] = color;
  }
  for (const key of ['heading_font', 'body_font', 'mono_font']) {
    const font = input.theme?.[key];
    if (!Object.hasOwn(FONT_OPTIONS, font)) error(400, 'Choose a font from the menu.');
    theme[key] = font;
  }
  theme.radius = number(input.theme?.radius, 'Border radius', 0, 32, true);
  theme.background_image = image(input.theme?.background_image);
  theme.background_opacity = number(input.theme?.background_opacity, 'Background opacity', 0, 1);
  return { site, theme };
}

function decoration(input) {
  if (!MEDIA_PATH.test(input.asset_url ?? '') || !IMAGE_TYPES.includes(input.asset_type)) error(400, 'Upload a valid decoration image.');
  if (!Object.hasOwn(ANCHORS, input.anchor)) error(400, 'Choose a valid position.');
  return [
    input.asset_url, input.asset_type, text(input.name, 'Decoration name', 70, true), input.anchor,
    number(input.x, 'Horizontal position', 0, 100), number(input.y, 'Vertical position', 0, 100),
    number(input.size, 'Size', 24, 260, true), number(input.opacity, 'Opacity', 0, 1),
    Number(input.visible === true || input.visible === 1), Number(input.mobile_visible === true || input.mobile_visible === 1),
    number(input.display_order, 'Order', 0, 999, true),
  ];
}

return { text, item, category, appearance, decoration };
})();

const modules_auth = (() => {
const { body, error, json } = modules_http;

const encoder = new TextEncoder();
const SESSION_AGE = 60 * 60 * 24 * 14;
const SALT_PATTERN = /^[0-9a-f]{32}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function hostedOwner(request, env) {
  const email = env.SITES_OWNER_EMAIL?.trim().toLowerCase();
  if (!email || !request.headers.get('oai-authenticated-user-id')) return null;
  return request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase() === email ? email : null;
}

function managedConfiguration(env) {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_OWNER_ID } = env;
  if (!SUPABASE_URL && !SUPABASE_PUBLISHABLE_KEY && !SUPABASE_OWNER_ID) return null;
  const project = /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/i.test(SUPABASE_URL ?? '');
  const owner = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(SUPABASE_OWNER_ID ?? '');
  if (!project || !owner || !SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')) {
    error(503, 'Owner access is awaiting authentication configuration.');
  }
  return { url: SUPABASE_URL, key: SUPABASE_PUBLISHABLE_KEY, ownerId: SUPABASE_OWNER_ID.toLowerCase() };
}

async function verifyManagedOwner(config, email, password) {
  let response;
  try {
    const endpoint = new URL('/auth/v1/token?grant_type=password', config.url);
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { apikey: config.key, 'content-type': 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ email, password }),
    });
  } catch {
    error(503, 'The sign-in service is temporarily unavailable.');
  }
  if (response.status === 429) error(429, 'Too many attempts. Try again later.');
  if (response.status >= 500) error(503, 'The sign-in service is temporarily unavailable.');
  const result = response.ok ? await response.json() : null;
  if (result?.user?.id !== config.ownerId) error(401, 'Email or password is incorrect.');
}

function hex(bytes) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function fromHex(value) {
  return Uint8Array.from(value.match(/../g), (byte) => Number.parseInt(byte, 16));
}

function randomHex(bytes) {
  return hex(crypto.getRandomValues(new Uint8Array(bytes)));
}

async function digest(value) {
  return hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

function passwordHash(password, salt) {
  return new Promise((resolve, reject) => {
    pbkdf2(password, fromHex(salt), 600_000, 32, 'sha256', (failure, hash) => {
      if (failure) reject(failure);
      else resolve(hex(hash));
    });
  });
}

function matches(left, right) {
  return left.length === right.length && timingSafeEqual(encoder.encode(left), encoder.encode(right));
}

function cookieName(request) {
  return new URL(request.url).protocol === 'https:' ? '__Host-jwl_session' : 'jwl_local_session';
}

function cookie(request, token, age) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${cookieName(request)}=${token}; Max-Age=${age}; Path=/; HttpOnly; SameSite=Strict${secure}`;
}

async function sessionHash(request, env) {
  const prefix = cookieName(request) + '=';
  const token = (request.headers.get('cookie') ?? '').split(';').map((part) => part.trim())
    .find((part) => part.startsWith(prefix))?.slice(prefix.length);
  return token && /^[0-9a-f]{64}$/.test(token) && env.SESSION_SECRET
    ? digest(`${env.SESSION_SECRET}:${token}`)
    : null;
}

async function isOwner(request, env) {
  const token = await sessionHash(request, env);
  if (!token) return false;
  return Boolean(await env.DB.prepare('SELECT 1 FROM sessions WHERE token_hash=? AND expires_at>?')
    .bind(token, Math.floor(Date.now() / 1000)).first());
}

async function issueSession(request, env) {
  const token = randomHex(32);
  const secretHash = await digest(`${env.SESSION_SECRET}:${token}`);
  const now = Math.floor(Date.now() / 1000);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(now),
    env.DB.prepare('INSERT INTO sessions(token_hash,expires_at) VALUES(?,?)').bind(secretHash, now + SESSION_AGE),
  ]);
  return json({ authenticated: true }, 200, { 'set-cookie': cookie(request, token, SESSION_AGE) });
}

async function throttle(request, env, route) {
  const client = request.headers.get('cf-connecting-ip') ?? 'local';
  const scope = await digest(`${env.SESSION_SECRET}:${route}:${client}`);
  const now = Math.floor(Date.now() / 1000);
  const [, result] = await env.DB.batch([
    env.DB.prepare('DELETE FROM auth_attempts WHERE window_until<=?').bind(now),
    env.DB.prepare(`INSERT INTO auth_attempts(scope,count,window_until) VALUES(?,1,?)
      ON CONFLICT(scope) DO UPDATE SET count=MIN(count+1,9) RETURNING count`).bind(scope, now + 900),
  ]);
  if (result.results[0].count > 8) error(429, 'Too many attempts. Try again in 15 minutes.');
  return scope;
}

async function authRoute(route, request, env) {
  if (route === 'session' && request.method === 'GET') {
    if (managedConfiguration(env)) return json({ authenticated: await isOwner(request, env), setup: false });
    const owner = await env.DB.prepare('SELECT id FROM owner WHERE id=1').first();
    const authenticated = await isOwner(request, env);
    if (owner) return json({ authenticated, setup: false });
    if (env.SITES_OWNER_EMAIL) {
      return json({ authenticated, setup: hostedOwner(request, env) ? 'verified' : false, verifyOwner: true });
    }
    return json({ authenticated, setup: env.OWNER_SETUP_CODE ? 'code' : false });
  }
  if (request.method !== 'POST') error(405, 'Method unavailable.');
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) error(503, 'Owner access is awaiting configuration.');
  if (route === 'logout') {
    const token = await sessionHash(request, env);
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(token).run();
    return json({ authenticated: false }, 200, { 'set-cookie': cookie(request, '', 0) });
  }
  if (route !== 'login' && route !== 'setup') error(404, 'Page not found.');
  const managed = managedConfiguration(env);
  if (managed && route === 'setup') error(403, 'Owner setup is closed.');
  const verifiedEmail = route === 'setup' && env.SITES_OWNER_EMAIL ? hostedOwner(request, env) : null;
  if (route === 'setup' && env.SITES_OWNER_EMAIL && !verifiedEmail) error(403, 'Verify the site owner first.');
  const attempt = await throttle(request, env, route);
  const input = await body(request);
  const email = verifiedEmail ?? (typeof input.email === 'string' ? input.email.trim().toLowerCase() : '');
  const password = typeof input.password === 'string' ? input.password : '';
  if (email.length > 254 || !emailPattern.test(email) || !password || password.length > 128) {
    error(400, 'Enter a valid email and password.');
  }
  if (managed) {
    await verifyManagedOwner(managed, email, password);
    await env.DB.prepare('DELETE FROM auth_attempts WHERE scope=?').bind(attempt).run();
    return issueSession(request, env);
  }
  const owner = await env.DB.prepare('SELECT * FROM owner WHERE id=1').first();
  if (route === 'setup') {
    if (owner || (!verifiedEmail && !env.OWNER_SETUP_CODE)) error(403, 'Owner setup is closed.');
    if (!verifiedEmail) {
      const setupCode = typeof input.code === 'string' ? input.code.trim() : '';
      if (!matches(await digest(setupCode), await digest(env.OWNER_SETUP_CODE))) error(403, 'The setup code is incorrect.');
    }
    if (password.length < 12) error(400, 'Use a password of at least 12 characters.');
    const salt = randomHex(16);
    const hash = await passwordHash(password, salt);
    const result = await env.DB.prepare('INSERT OR IGNORE INTO owner VALUES(1,?,?,?)').bind(email, salt, hash).run();
    if (!result.meta.changes) error(409, 'Owner setup already completed. Sign in instead.');
  } else {
    const salt = owner && SALT_PATTERN.test(owner.password_salt) ? owner.password_salt : '0'.repeat(32);
    const hash = await passwordHash(password, salt);
    if (!owner || !matches(hash, owner.password_hash) || email !== owner.email) error(401, 'Email or password is incorrect.');
  }
  await env.DB.prepare('DELETE FROM auth_attempts WHERE scope=?').bind(attempt).run();
  return issueSession(request, env);
}

return { isOwner, authRoute };
})();

const modules_data = (() => {
const { DEFAULT_CATEGORIES, DEFAULT_LAYOUT, DEFAULT_SITE, DEFAULT_THEME, IMAGE_TYPES, MAX_IMAGE_BYTES, MEDIA_PATH } = modules_config;
const { body, error, json, readBytes } = modules_http;
const validate = modules_validation;

const ID = /^[a-f0-9-]{36}$/;

async function initialize(db) {
  const current = await db.prepare('SELECT updated_at FROM public_revision WHERE id=1').first();
  if (current) {
    if (!current.updated_at) {
      await db.prepare("UPDATE public_revision SET updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=1 AND updated_at IS NULL").run();
    }
    return;
  }
  await db.batch([
    ...DEFAULT_CATEGORIES.map((name, index) => db.prepare(`INSERT OR IGNORE INTO categories(id,name,display_order)
      SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM public_revision WHERE id=1)`)
      .bind(name.toLowerCase(), name, (index + 1) * 10)),
    db.prepare('INSERT OR IGNORE INTO layout_settings VALUES(1,?)').bind(JSON.stringify(DEFAULT_LAYOUT)),
    db.prepare("INSERT OR IGNORE INTO public_revision(id,updated_at) VALUES(1,strftime('%Y-%m-%dT%H:%M:%fZ','now'))"),
  ]);
}

async function snapshot(db, owner = false) {
  const results = await db.batch([
    db.prepare('SELECT * FROM wishlist_items ORDER BY created_at DESC,id'),
    db.prepare('SELECT * FROM categories ORDER BY display_order,name'),
    db.prepare(owner ? 'SELECT * FROM appearance' : "SELECT * FROM appearance WHERE id='published'"),
    db.prepare(owner ? 'SELECT * FROM decorations ORDER BY display_order,id' : 'SELECT * FROM decorations WHERE visible=1 ORDER BY display_order,id'),
    db.prepare('SELECT layout_configuration FROM layout_settings WHERE id=1'),
    db.prepare('SELECT revision,updated_at FROM public_revision WHERE id=1'),
  ]);
  const appearanceById = Object.fromEntries(results[2].results.map((row) => [
    row.id, { site: JSON.parse(row.site_settings), theme: JSON.parse(row.theme_settings) },
  ]));
  return {
    items: results[0].results,
    categories: results[1].results,
    appearance: appearanceById.published ?? { site: DEFAULT_SITE, theme: DEFAULT_THEME },
    ...(owner ? { draft: appearanceById.draft ?? null } : {}),
    decorations: results[3].results,
    layout: JSON.parse(results[4].results[0].layout_configuration),
    ...results[5].results[0],
  };
}

function events(db) {
  const encoder = new TextEncoder();
  let cancelled = false;
  let timer;
  let resume;
  const stream = new ReadableStream({
    async start(controller) {
      let last;
      let heartbeat = 0;
      const deadline = Date.now() + 55_000;
      try {
        while (!cancelled && Date.now() < deadline) {
          const { revision } = await db.prepare('SELECT revision FROM public_revision WHERE id=1').first();
          if (cancelled) return;
          if (revision !== last) {
            controller.enqueue(encoder.encode(`retry: 1500\nevent: revision\ndata: ${revision}\n\n`));
            last = revision;
            heartbeat = Date.now();
          } else if (Date.now() - heartbeat >= 10_000) {
            controller.enqueue(encoder.encode('event: heartbeat\ndata: 1\n\n'));
            heartbeat = Date.now();
          }
          await new Promise((resolve) => {
            resume = resolve;
            timer = setTimeout(resolve, 2_000);
          });
        }
        if (!cancelled) controller.close();
      } catch (failure) {
        if (!cancelled) controller.error(failure);
      }
    },
    cancel() {
      cancelled = true;
      clearTimeout(timer);
      resume?.();
    },
  });
  return new Response(stream, { headers: {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-cache, no-store, no-transform',
    'x-accel-buffering': 'no',
  } });
}

async function removeOrphan(env, url) {
  if (!MEDIA_PATH.test(url ?? '')) return;
  // Retire the URL in the same database statement that checks its references.
  // This prevents another editor from reusing it while the bucket deletion runs.
  const retired = await env.DB.prepare(`INSERT INTO retired_media(url) SELECT ? WHERE NOT EXISTS (
    SELECT 1 FROM wishlist_items WHERE image_url=?
    UNION ALL SELECT 1 FROM decorations WHERE asset_url=?
    UNION ALL SELECT 1 FROM appearance WHERE json_extract(theme_settings,'$.background_image')=?
  ) ON CONFLICT DO NOTHING RETURNING url`).bind(url, url, url, url).first();
  if (retired) await env.BUCKET.delete(url.slice(7));
}

async function cleanup(env, url) {
  try {
    await removeOrphan(env, url);
  } catch (failure) {
    console.error('Media cleanup failed', failure.message);
  }
}

async function requireStoredImage(env, url, expectedType) {
  if (!MEDIA_PATH.test(url ?? '')) return;
  const object = await env.BUCKET.head(url.slice(7));
  if (!object || (expectedType && object.httpMetadata?.contentType !== expectedType)) {
    error(400, 'This upload is unavailable. Choose the image again.');
  }
}

async function manageItems(request, env, id, input) {
  const db = env.DB;
  const previous = id ? await db.prepare('SELECT * FROM wishlist_items WHERE id=?').bind(id).first() : null;
  if (id && !previous) error(404, 'This item was already removed.');
  if (request.method === 'DELETE') {
    await db.prepare('DELETE FROM wishlist_items WHERE id=?').bind(id).run();
    await cleanup(env, previous.image_url);
    return json({ id });
  }
  const values = validate.item(input);
  await requireStoredImage(env, values[2]);
  if (input.category_id && !await db.prepare('SELECT 1 FROM categories WHERE id=?').bind(input.category_id).first()) {
    error(400, 'Choose an existing category.');
  }
  const itemId = id ?? crypto.randomUUID();
  if (previous) {
    const result = await db.prepare(`UPDATE wishlist_items SET name=?,product_url=?,image_url=?,price=?,
      currency=?,category_id=?,priority=?,notes=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
      WHERE id=? RETURNING id`).bind(...values, itemId).first();
    if (!result) error(404, 'This item was already removed.');
    if (previous.image_url !== values[2]) await cleanup(env, previous.image_url);
  } else {
    await db.prepare(`INSERT INTO wishlist_items(name,product_url,image_url,price,currency,category_id,priority,notes,id)
      VALUES(?,?,?,?,?,?,?,?,?)`).bind(...values, itemId).run();
  }
  return json({ id: itemId });
}

async function manageCategories(request, db, id, input) {
  if (request.method === 'DELETE') {
    await db.prepare('DELETE FROM categories WHERE id=?').bind(id).run();
    return json({ id });
  }
  const values = validate.category(input);
  const categoryId = id ?? crypto.randomUUID();
  try {
    if (id) {
      const result = await db.prepare('UPDATE categories SET name=?,display_order=? WHERE id=? RETURNING id')
        .bind(...values, id).first();
      if (!result) error(404, 'This category was already removed.');
    } else {
      await db.prepare('INSERT INTO categories(name,display_order,id) VALUES(?,?,?)').bind(...values, categoryId).run();
    }
  } catch (failure) {
    if (failure.message.includes('UNIQUE constraint failed')) error(409, 'A category with that name already exists.');
    throw failure;
  }
  return json({ id: categoryId });
}

async function manageAppearance(request, env, mode) {
  const { site, theme } = validate.appearance(await body(request));
  await requireStoredImage(env, theme.background_image);
  const db = env.DB;
  const previous = await db.prepare("SELECT json_extract(theme_settings,'$.background_image') AS url FROM appearance WHERE id=? OR (?='published' AND id='draft')")
    .bind(mode, mode).all();
  const save = db.prepare(`INSERT INTO appearance(id,site_settings,theme_settings) VALUES(?,?,?)
    ON CONFLICT(id) DO UPDATE SET site_settings=excluded.site_settings,theme_settings=excluded.theme_settings,
    updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`).bind(mode, JSON.stringify(site), JSON.stringify(theme));
  if (mode === 'published') await db.batch([save, db.prepare("DELETE FROM appearance WHERE id='draft'")]);
  else await save.run();
  for (const { url } of previous.results) {
    if (theme.background_image !== url) await cleanup(env, url);
  }
  return json({ appearance: { site, theme } });
}

async function manageDecorations(request, env, id, input) {
  const db = env.DB;
  const previous = id ? await db.prepare('SELECT * FROM decorations WHERE id=?').bind(id).first() : null;
  if (id && !previous) error(404, 'This decoration was already removed.');
  if (request.method === 'DELETE') {
    await db.prepare('DELETE FROM decorations WHERE id=?').bind(id).run();
    await cleanup(env, previous.asset_url);
    return json({ id });
  }
  const decorationId = id ?? crypto.randomUUID();
  const values = validate.decoration(input);
  await requireStoredImage(env, input.asset_url, input.asset_type);
  if (previous) {
    const result = await db.prepare(`UPDATE decorations SET asset_url=?,asset_type=?,name=?,anchor=?,x=?,y=?,
      size=?,opacity=?,visible=?,mobile_visible=?,display_order=? WHERE id=? RETURNING id`).bind(...values, id).first();
    if (!result) error(404, 'This decoration was already removed.');
    if (previous.asset_url !== input.asset_url) await cleanup(env, previous.asset_url);
  } else {
    await db.prepare(`INSERT INTO decorations(asset_url,asset_type,name,anchor,x,y,size,opacity,visible,mobile_visible,display_order,id)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).bind(...values, decorationId).run();
  }
  return json({ id: decorationId });
}

function imageType(bytes) {
  const at = (start, count) => String.fromCharCode(...bytes.slice(start, start + count));
  if (bytes.length < 16) return '';
  if (at(0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png';
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if (['GIF87a', 'GIF89a'].includes(at(0, 6))) return 'image/gif';
  if (at(0, 4) === 'RIFF' && at(8, 4) === 'WEBP') return 'image/webp';
  return '';
}

async function upload(request, env) {
  const type = request.headers.get('content-type');
  if (!IMAGE_TYPES.includes(type)) error(415, 'Use a PNG, JPEG, GIF or WebP image.');
  const bytes = await readBytes(request, MAX_IMAGE_BYTES, 'Upload an image up to 8 MB.');
  if (!bytes.length) error(400, 'Choose an image to upload.');
  if (imageType(bytes) !== type) error(415, 'The file does not match a supported image format.');
  const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' }[type];
  const key = `${crypto.randomUUID()}.${extension}`;
  await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: type } });
  return json({ url: `/media/${key}`, type }, 201);
}

async function serveMedia(request, env, path, authorized) {
  if (!MEDIA_PATH.test(path)) error(404, 'Image not found.');
  const published = await env.DB.prepare(`SELECT 1 FROM wishlist_items WHERE image_url=?
    UNION ALL SELECT 1 FROM decorations WHERE asset_url=? AND visible=1
    UNION ALL SELECT 1 FROM appearance WHERE id='published' AND json_extract(theme_settings,'$.background_image')=?
    LIMIT 1`).bind(path, path, path).first();
  if (!published && !await authorized()) error(404, 'Image not found.');
  const object = await env.BUCKET.get(path.slice(7));
  if (!object) error(404, 'Image not found.');
  return new Response(request.method === 'HEAD' ? null : object.body, { headers: {
    'content-type': object.httpMetadata.contentType,
    'cache-control': published ? 'public, max-age=60' : 'private, no-store',
    'x-content-type-options': 'nosniff',
    'cross-origin-resource-policy': 'same-origin',
  } });
}

async function adminData(path, request, env) {
  const [, , , section, id] = path.split('/');
  const method = request.method;
  if (section === 'data' && !id && method === 'GET') return json(await snapshot(env.DB, true));
  if (section === 'upload' && !id && method === 'POST') return upload(request, env);
  if (section === 'appearance' && ['draft', 'published'].includes(id) && method === 'PUT') return manageAppearance(request, env, id);
  const handlers = {
    items: (input) => manageItems(request, env, id, input),
    categories: (input) => manageCategories(request, env.DB, id, input),
    decorations: (input) => manageDecorations(request, env, id, input),
  };
  if (!Object.hasOwn(handlers, section)) error(404, 'Page not found.');
  if (id && !ID.test(id) && !(section === 'categories' && DEFAULT_CATEGORIES.some((name) => name.toLowerCase() === id))) error(404, 'Record not found.');
  if ((id && ['PUT', 'DELETE'].includes(method)) || (!id && method === 'POST')) {
    return handlers[section](method === 'DELETE' ? null : await body(request));
  }
  error(405, 'Method unavailable.');
}

return { initialize, snapshot, events, serveMedia, adminData };
})();

const modules_entrypoint = (() => {
const { authRoute, isOwner } = modules_auth;
const { adminData, events, initialize, serveMedia, snapshot } = modules_data;
const { HttpError, error, json, requireSameOrigin } = modules_http;

const pageHeaders = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-cache',
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: http: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'",
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};

function staticResponse(asset, method) {
  return new Response(method === 'HEAD' ? null : asset.content, { headers: {
    ...pageHeaders, 'content-type': asset.type,
  } });
}

return {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const method = request.method;
    const read = method === 'GET' || method === 'HEAD';
    try {
      if (read && Object.hasOwn(assets, pathname)) return staticResponse(assets[pathname], method);
      if (read && ['/', '/admin', '/admin/'].includes(pathname)) return staticResponse(assets['/index.html'], method);
      if (!pathname.startsWith('/api/') && !pathname.startsWith('/media/')) error(404, 'Page not found.');
      if (!read) requireSameOrigin(request);
      if (!env.DB || !env.BUCKET) error(503, 'The wishlist is awaiting storage configuration.');
      if (read && pathname.startsWith('/media/')) return await serveMedia(request, env, pathname, () => isOwner(request, env));
      if (pathname.startsWith('/api/auth/')) return await authRoute(pathname.slice(10), request, env);
      if (pathname.startsWith('/api/admin/') && !await isOwner(request, env)) error(401, 'Sign in to manage the wishlist.');
      await initialize(env.DB);
      if (method === 'GET' && pathname === '/api/wishlist') return json(await snapshot(env.DB));
      if (method === 'GET' && pathname === '/api/events') return events(env.DB);
      if (pathname.startsWith('/api/admin/')) return await adminData(pathname, request, env);
      error(404, 'Page not found.');
    } catch (failure) {
      if (failure instanceof HttpError) return json({ error: failure.message }, failure.status);
      if (failure.message?.includes('JWL_RETIRED_MEDIA')) return json({ error: 'This image was removed in another edit. Upload it again.' }, 409);
      console.error('Wishlist request failed', failure.message);
      return json({ error: 'The wishlist could not complete this request. Try again shortly.' }, 503);
    }
  },
};


})();

export default modules_entrypoint;