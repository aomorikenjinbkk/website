#!/usr/bin/env node
/* src/ から docs/ を生成する。実行: node build.js
   docs/ は自動生成物なので直接編集しない（次のビルドで上書きされる）。 */
const fs = require("fs"), path = require("path");
const SRC = path.join(__dirname, "src"), OUT = path.join(__dirname, "docs");
const cfg = JSON.parse(fs.readFileSync(path.join(SRC, "config.json"), "utf8"));
const LANGS = ["ja", "th", "en"], LABEL = { ja: "日本語", th: "ไทย", en: "EN" };
const PAGES = [
  { id: "home",    dir: "",         title: null,       desc: "home.desc" },
  { id: "nebuta",  dir: "nebuta/",  title: "nav.nebuta", desc: "nb.desc" },
  { id: "privacy", dir: "privacy/", title: "pv.title",  desc: "pv.intro" },
];
const dict = {};
for (const l of LANGS) dict[l] = JSON.parse(fs.readFileSync(path.join(SRC, "i18n", l + ".json"), "utf8"));
const keys = Object.keys(dict.ja);
for (const l of LANGS) for (const k of keys) if (dict[l][k] == null) throw new Error(`i18n: ${l}.json に "${k}" がありません`);

const strip = s => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const attr = s => strip(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;");

function nav(page, t, home, nebuta) {
  if (page.id === "nebuta") return `
      <a href="${home}">${t["nav.home"]}</a>
      <a href="#about">${t["nb.about.title"]}</a>
      <a href="#roadmap">${t["nav.road"]}</a>
      <a href="#join">${t["nav.join"]}</a>
      <a href="#news">${t["nav.updates"]}</a>`;
  const h = page.id === "home" ? "" : home;
  return `
      <a href="${h}#about">${t["nav.about"]}</a>
      <a href="${h}#news">${t["nav.news"]}</a>
      <a href="${nebuta}">${t["nav.nebuta"]}</a>
      <a href="${h}#contact">${t["nav.contact"]}</a>`;
}

function formButton(kind, lang, t) {
  const url = (cfg.forms[kind] || {})[lang] || (cfg.forms[kind] || {}).en || (cfg.forms[kind] || {}).ja || "";
  const label = t[kind === "sponsor" ? "nb.join.sp.btn" : "nb.join.vo.btn"];
  if (url) return `<a class="btn" href="${url}" target="_blank" rel="noopener">${label}</a>`;
  return `<p class="pending">${t["nb.join.pending"]}</p><a class="btn" href="mailto:${cfg.email}?subject=${encodeURIComponent(strip(label))}">${label}</a>`;
}

function render(page, lang) {
  const t = dict[lang];
  const depth = page.dir ? 2 : 1, root = "../".repeat(depth);
  const home = page.dir ? "../" : "./";
  const nebuta = home + "nebuta/", privacy = home + "privacy/";
  const url = l => `${cfg.siteUrl}/${l}/${page.dir}`;
  const title = page.title ? `${strip(t[page.title])} | ${t["site.name"]}` : t["site.name"];
  let body = fs.readFileSync(path.join(SRC, "pages", page.id + ".html"), "utf8");
  body = body.replace(/\{\{@form:(\w+)\}\}/g, (_, k) => formButton(k, lang, t))
    .replace(/\{\{@(\w+)\}\}/g, (_, k) => {
      const v = { assets: root + "assets", home, nebuta, privacy, email: cfg.email }[k];
      if (v == null) throw new Error(`${page.id}.html: 不明な {{@${k}}}`);
      return v;
    })
    .replace(/\{\{([\w.]+)\}\}/g, (_, k) => {
      if (t[k] == null) throw new Error(`${page.id}.html: i18n キー "${k}" がありません`);
      return t[k];
    });
  const site = { lang, root, newsCsvUrl: cfg.newsCsvUrl,
    t: { empty: t["news.empty"], error: t["news.error"], link: t["news.link"] } };
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${attr(title)}</title>
<meta name="description" content="${attr(t[page.desc])}">
<link rel="canonical" href="${url(lang)}">
${LANGS.map(l => `<link rel="alternate" hreflang="${l}" href="${url(l)}">`).join("\n")}
<link rel="alternate" hreflang="x-default" href="${url("ja")}">
<meta property="og:type" content="website">
<meta property="og:title" content="${attr(title)}">
<meta property="og:description" content="${attr(t[page.desc])}">
<meta property="og:url" content="${url(lang)}">
<meta property="og:site_name" content="${attr(t["site.name"])}">
<link rel="icon" href="${root}assets/images/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${root}assets/images/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${root}assets/images/apple-touch-icon.png">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;700&family=Noto+Sans+Thai:wght@400;700&display=swap">
<link rel="stylesheet" href="${root}assets/css/style.css">
</head>
<body>

<header class="site-header">
  <div class="wrap">
    <a class="brand" href="${home}"><span class="mark" aria-hidden="true"></span><span>${t["site.name"]}</span></a>
    <nav class="nav" aria-label="main">${nav(page, t, home, nebuta)}
      <div class="lang" role="group" aria-label="language">
${LANGS.map(l => `        <a href="${root}${l}/${page.dir}" lang="${l}" hreflang="${l}"${l === lang ? ' aria-current="true"' : ""}>${LABEL[l]}</a>`).join("\n")}
      </div>
    </nav>
  </div>
</header>

<main>
${body.trim()}
</main>

<footer>
  <div class="wrap"><span>${t["foot.copy"]}　${t["foot.note"]}</span><a href="${privacy}">${t["foot.privacy"]}</a></div>
</footer>

<script>window.SITE=${JSON.stringify(site)};</script>
<script src="${root}assets/js/news.js"></script>
</body>
</html>
`;
}

function copyDir(a, b) {
  fs.mkdirSync(b, { recursive: true });
  for (const e of fs.readdirSync(a, { withFileTypes: true })) {
    const s = path.join(a, e.name), d = path.join(b, e.name);
    e.isDirectory() ? copyDir(s, d) : fs.copyFileSync(s, d);
  }
}

fs.rmSync(OUT, { recursive: true, force: true });
copyDir(path.join(SRC, "assets"), path.join(OUT, "assets"));
const urls = [];
for (const lang of LANGS) for (const page of PAGES) {
  const dir = path.join(OUT, lang, page.dir);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), render(page, lang));
  urls.push(`${cfg.siteUrl}/${lang}/${page.dir}`);
}
// ルート: ブラウザの言語を見て各言語トップへ振り分ける
fs.writeFileSync(path.join(OUT, "index.html"), `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${attr(dict.ja["site.name"])} | ${attr(dict.en["site.name"])}</title>
<meta name="description" content="${attr(dict.ja["home.desc"])}">
<link rel="canonical" href="${cfg.siteUrl}/ja/">
<script>(function(){var l=(navigator.language||"ja").slice(0,2).toLowerCase();location.replace((l==="th"||l==="en"?l:"ja")+"/"+location.hash);})();</script>
<link rel="icon" href="assets/images/favicon.svg" type="image/svg+xml">
<link rel="icon" href="assets/images/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="assets/images/apple-touch-icon.png">
<link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
<main class="wrap" style="padding:80px 20px;text-align:center">
  <h1>${dict.ja["site.name"]}</h1>
  <p class="btn-row" style="justify-content:center">
    <a class="btn" href="ja/">日本語</a> <a class="btn" href="th/">ไทย</a> <a class="btn" href="en/">English</a>
  </p>
</main>
</body>
</html>
`);
fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${u}</loc></url>`).join("\n")}
</urlset>
`);
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${cfg.siteUrl}/sitemap.xml\n`);
fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
if (cfg.customDomain) fs.writeFileSync(path.join(OUT, "CNAME"), cfg.customDomain + "\n");
console.log(`docs/ を生成しました（${urls.length} ページ）`);
