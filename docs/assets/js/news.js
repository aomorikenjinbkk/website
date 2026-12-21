/* お知らせ・活動報告を CSV（Googleスプレッドシートの「ウェブに公開」URL、未設定なら同梱の news.csv）から読み込んで表示する。
   列: date, category(kenjinkai|nebuta|both), title_ja, title_th, title_en, body_ja, body_th, body_en, photo_url, link_url, publish */
(function () {
  var S = window.SITE || {};
  var boxes = document.querySelectorAll("[data-news]");
  if (!boxes.length) return;

  function parseCSV(text) {
    var rows = [], row = [], cur = "", q = false;
    text = text.replace(/^\uFEFF/, "");
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(cur); cur = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cur); cur = ""; rows.push(row); row = [];
      } else cur += c;
    }
    if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  function toItems(rows) {
    var head = rows.shift().map(function (h) { return h.trim().toLowerCase(); });
    return rows.map(function (r) {
      var o = {};
      head.forEach(function (h, i) { o[h] = (r[i] || "").trim(); });
      return o;
    }).filter(function (o) {
      return o.date && !/^(false|no|0|×)$/i.test(o.publish || "true");
    });
  }
  function pick(o, base) {           // 表示言語 → 英語 → 日本語 の順で、入力のあるものを使う
    return o[base + "_" + S.lang] || o[base + "_en"] || o[base + "_ja"] || "";
  }
  function safeUrl(u) { return /^https?:\/\//i.test(u) ? u : ""; }
  function photoUrl(u) {             // Googleドライブの共有リンクは画像として表示できる形に直す
    var m = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([\w-]+)/.exec(u);
    if (m) return "https://drive.google.com/thumbnail?id=" + m[1] + "&sz=w1200";
    if (/^https?:\/\//i.test(u)) return u;
    return u ? S.root + "assets/images/" + u.replace(/^.*\//, "") : "";   // ファイル名だけなら images フォルダから
  }
  function fmt(d) {
    var m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(d);
    return m ? m[1] + "." + ("0" + m[2]).slice(-2) + "." + ("0" + m[3]).slice(-2) : d;
  }
  function key(d) { return fmt(d); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function render(box, items) {
    var cat = box.getAttribute("data-news"), limit = +box.getAttribute("data-limit") || 10;
    var list = items.filter(function (o) {
      var c = (o.category || "both").toLowerCase();
      return c === "both" || c === cat;
    }).sort(function (a, b) { return key(a.date) < key(b.date) ? 1 : -1; }).slice(0, limit);
    box.textContent = "";
    if (!list.length) { box.appendChild(el("p", "muted", S.t.empty)); return; }
    list.forEach(function (o) {
      var title = pick(o, "title"); if (!title) return;
      var a = el("article");
      a.appendChild(el("time", null, fmt(o.date)));
      a.appendChild(el("h3", null, title));
      var body = pick(o, "body"); if (body) a.appendChild(el("p", "body", body));
      var p = photoUrl(o.photo_url || "");
      if (p) { var img = el("img"); img.src = p; img.alt = title; img.loading = "lazy"; a.appendChild(img); }
      var l = safeUrl(o.link_url || "");
      if (l) { var m = el("a", "more", S.t.link + " →"); m.href = l; m.target = "_blank"; m.rel = "noopener"; a.appendChild(m); }
      box.appendChild(a);
    });
  }
  function fail() {
    boxes.forEach(function (b) { b.textContent = ""; b.appendChild(el("p", "muted", S.t.error)); });
  }
  function load(url, fallback) {
    fetch(url, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).then(function (t) {
      var items = toItems(parseCSV(t));
      boxes.forEach(function (b) { render(b, items); });
    }).catch(function () { if (fallback) load(fallback, null); else fail(); });
  }
  var local = S.root + "assets/data/news.csv";
  if (S.newsCsvUrl) load(S.newsCsvUrl, local); else load(local, null);
})();
