const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const menu = document.querySelector("#site-menu");
const menuSummary = menu?.querySelector("summary");

if (menu) {
  menu.addEventListener("click", event => {
    if (event.target.closest("a")) menu.open = false;
  });
  document.addEventListener("pointerdown", event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menuSummary.focus();
    }
  });
}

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
      a.href = record.path === "/service/黒目整形/" ? "#overview" : new URL(record.path, form.action).href;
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
})();

(() => {
  const $ = selector => document.querySelector(selector);
  const tabs = [...document.querySelectorAll('[data-view]')];
  const banner = $('#enlarge img');
  const viewer = $('#viewer');
  const hero = $('.opening-view');
  const lobby = $('.visit-frame img');
  const views = [
    ['front','正面から見た顔全体。上まぶたの開きが異なる2つの表情の説明図','正面から、目の開きと表情を見比べてください。'],
    ['eyes','開きの違う上まぶたと黒目の関係を描いた目元の拡大図','上まぶたが黒目にかかる位置と、二重の幅に注目してください。'],
    ['oblique','斜めから見た上まぶたと二重のラインの説明図','斜めから、目頭から目尻へと続く二重のラインを見比べます。']
  ];
  const assets = {front:banner.src, eyes:$('#eyes-art').src, oblique:$('#oblique-art').src};
  let current = 0;
  function setView(i) {
    current = (i + views.length) % views.length;
    const [id, alt, explanation] = views[current];
    const tab = tabs[current];
    tabs.forEach(b => b.setAttribute('aria-pressed', String(tab === b)));
    banner.classList.remove('changed');
    banner.src = assets[id];
    banner.alt = alt;
    $('#enlarge').setAttribute('aria-label',tab.textContent+'の説明図を拡大する');
    $('.look-explain').textContent = explanation;
    $('#diagram-name').textContent = tab.textContent;
    $('.lightbox-no').textContent = '0' + (current+1) + ' / 03';
    const zoom = $('.lightbox-visual img');
    zoom.src = assets[id]; zoom.alt = alt;
    $('.lightbox-visual').scrollLeft = 0;
    if(!viewer.open) requestAnimationFrame(() => banner.classList.add('changed'));
  }
  tabs.forEach((tab, index) => {
    tab.onclick = () => setView(index);
    tab.onkeydown = e => {
      if(!['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      setView(index+(e.key==='ArrowRight'?1:-1));
      tabs[current].focus();
    };
  });
  $('#enlarge').onclick = () => {viewer.showModal();setView(current)};
  $('[data-dismiss]').onclick = () => viewer.close();
  $('[data-next]').onclick = () => setView(current+1);
  $('[data-prev]').onclick = () => setView(current-1);
  viewer.onclick = e => {if (e.target===viewer) viewer.close()};
  viewer.onkeydown = e => {
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault(); setView(current+(e.key==='ArrowRight'?1:-1));
    }
  };
  let x,y,swiped=false;
  const frame = $('#enlarge');
  frame.addEventListener('touchstart',e=>{
    swiped=false; x=y=null;
    if(e.touches.length===1){x=e.touches[0].clientX;y=e.touches[0].clientY}
  },{passive:true});
  frame.addEventListener('touchend',e=>{
    if(x===null || e.touches.length) return;
    const dx=e.changedTouches[0].clientX-x, dy=e.changedTouches[0].clientY-y;
    if(Math.abs(dx)>42 && Math.abs(dx)>Math.abs(dy)*1.5){
      swiped=true; setView(current+(dx<0?1:-1));
      setTimeout(()=>swiped=false,300);
    }
    x=y=null;
  },{passive:true});
  frame.addEventListener('click',e=>{if(swiped){e.preventDefault();e.stopImmediatePropagation()}},true);
  if(!reducedMotion.matches && 'IntersectionObserver' in window){
    const enter = new IntersectionObserver(items=>{
      for(const item of items) if(item.isIntersecting){
        item.target.classList.add('appear'); enter.unobserve(item.target);
      }
    },{rootMargin:'0px 0px -2% 0px'});
    document.querySelectorAll('.title-group,.plate,.looks,.doctor-message figure,.access-title,.contact-wrap>div:first-child').forEach(el=>enter.observe(el));
    let queued=false;
    const depth = () => {
      queued=false;
      if(reducedMotion.matches) {hero.style.removeProperty('--shift');lobby.style.removeProperty('--shift');return}
      const h = hero.parentElement.getBoundingClientRect();
      const room = lobby.parentElement.getBoundingClientRect();
      if(h.bottom>0)hero.style.setProperty('--shift',Math.max(0,Math.min(innerWidth<=760?21:68,scrollY*.095))+'px');
      if(room.bottom>0 && room.top<innerHeight){
        const pos=(innerHeight-room.top)/(room.height+innerHeight);
        lobby.style.setProperty('--shift',((pos-.5)*room.height*.103)+'px');
      }
    };
    const update=()=>{if(!queued){queued=true;requestAnimationFrame(depth)}};
    window.addEventListener('scroll',update,{passive:true});
    window.addEventListener('resize',update);
    reducedMotion.addEventListener?.('change',update);
    update();
  }
})();
