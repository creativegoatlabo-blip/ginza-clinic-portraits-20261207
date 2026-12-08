(() => {
  "use strict";
  const form = document.querySelector(".treatment-search");
  if (!form) return;
  const input = form.elements.s;
  const panel = form.querySelector(".search-panel");
  const matches = panel.querySelector(".search-matches");
  const count = panel.querySelector("[data-search-count]");
  const more = panel.querySelector("[data-search-more]");
  const wholeSite = panel.querySelector("[data-site-search]");
  const records = JSON.parse(document.getElementById("treatment-index").textContent);
  const synonyms = [
    ["まぶた","瞼","眼瞼"], ["目元","目もと","目のまわり"], ["眼瞼下垂","がんけんかすい"],
    ["しみ","染み"], ["しわ","皺"], ["ほくろ","黒子"], ["いぼ","疣"], ["きずあと","傷跡","傷あと"],
    ["粉瘤","ふんりゅう","あてろーむ"], ["唇","くちびる","口唇"], ["鼻","はな"], ["小顔","こがお"],
    ["脂肪吸引","しぼうきゅういん"], ["入れ墨","刺青","たとぅー"], ["にきび","ざ瘡"],
    ["わき汗","脇汗","多汗"], ["薄毛","うすげ"], ["あご","顎"], ["たるみ","弛み"]
  ];
  const normalize = value => value.normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 96));
  const compact = value => normalize(value).replace(/[\s・･（）()／/＋+、，-]/g, "");
  const index = records.map(record => ({
    record, title: compact(record.name), categories: record.groups.map(compact).join(" "), terms: record.terms.map(compact).join(" ")
  }));
  function variants(word) {
    const group = synonyms.find(words => words.includes(word));
    return group || [word];
  }
  function score(row, word) {
    let best = 0;
    for (const equivalent of variants(word)) {
      const scale = equivalent === word ? 1 : 0.8;
      const weight = row.title === equivalent ? 100 : row.title.startsWith(equivalent) ? 70 :
        row.title.includes(equivalent) ? 55 : row.terms.includes(equivalent) ? 20 :
        row.categories.includes(equivalent) ? 10 : 0;
      best = Math.max(best, weight * scale);
    }
    return best;
  }
  function close() {
    panel.hidden = true;
  }
  function show(all = false) {
    const query = input.value.trim();
    const words = normalize(query).split(/\s+/).map(compact).filter(Boolean);
    if (!words.length) { close(); return; }
    const results = [];
    for (const row of index) {
      const scores = words.map(word => score(row, word));
      if (scores.every(value => value > 0)) results.push({record: row.record, score: scores.reduce((a,b) => a+b, 0)});
    }
    results.sort((a,b) => b.score-a.score || Number(b.record.path.startsWith("/service-cat/"))-Number(a.record.path.startsWith("/service-cat/")) || a.record.name.localeCompare(b.record.name,"ja"));
    const full = new URL(form.action);
    full.searchParams.set("s", query);
    wholeSite.href = full.href;
    count.textContent = results.length ? "診療の検索結果　" + results.length + "件" : "一致する診療科目が見つかりません。";
    matches.replaceChildren();
    const limit = all ? results.length : 6;
    for (const {record} of results.slice(0, limit)) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = new URL(record.path, form.action).href;
      const title = document.createElement("span");
      title.textContent = record.name;
      const group = document.createElement("small");
      group.textContent = record.groups.slice(0,2).join("・") || (record.path.startsWith("/service-cat/") ? "科目一覧" : "診療");
      a.append(title, group); li.append(a); matches.append(li);
    }
    more.hidden = results.length <= limit;
    more.textContent = "全" + results.length + "件を表示";
    matches.scrollTop = 0;
    panel.hidden = false;
  }
  input.addEventListener("input", event => { if (!event.isComposing) show(); });
  input.addEventListener("compositionend", () => show());
  input.addEventListener("focus", () => { if (panel.hidden) show(); });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!input.value.trim()) { input.value = ""; input.focus(); input.reportValidity(); return; }
    show(true);
  });
  more.addEventListener("click", () => {
    show(true);
    (matches.querySelectorAll("a")[6] || matches.querySelector("a"))?.focus();
  });
  panel.querySelector("[data-search-close]").addEventListener("click", () => { input.focus(); close(); });
  form.addEventListener("keydown", event => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape" && !panel.hidden) { event.preventDefault(); event.stopPropagation(); input.focus(); close(); return; }
    if (panel.hidden || !["ArrowDown","ArrowUp"].includes(event.key)) return;
    const links = Array.from(matches.querySelectorAll("a"));
    if (!links.length || (event.target !== input && !links.includes(event.target))) return;
    event.preventDefault();
    const next = links.indexOf(event.target) + (event.key === "ArrowDown" ? 1 : -1);
    (next < 0 ? input : links[Math.min(next,links.length-1)]).focus();
  });
  document.addEventListener("pointerdown", event => { if (!form.contains(event.target)) close(); });
  document.addEventListener("focusin", event => { if (!form.contains(event.target)) close(); });
  const menu = form.closest("details");
  menu?.addEventListener("toggle", () => { if (!menu.open) close(); });
  const header = form.closest(".site-header");
  const setHeaderHeight = () => document.documentElement.style.setProperty("--head", header.offsetHeight + "px");
  setHeaderHeight();
  if ("ResizeObserver" in window) new ResizeObserver(setHeaderHeight).observe(header);
})();
