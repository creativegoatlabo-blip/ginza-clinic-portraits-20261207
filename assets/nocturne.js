(() => {
  const page = document.querySelector(".theme-c");
  if (!page) return;
  const hero = page.querySelector("[data-front-gallery]");
  const rooms = page.querySelector(".room-compose");
  const progress = page.querySelector(".reading-progress");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let scheduled = false;

  const album = page.querySelector("#photo-studies");
  const albumTools = page.querySelector(".study-rail-tools");
  const previousStudy = albumTools.querySelector("[data-study-prev]");
  const nextStudy = albumTools.querySelector("[data-study-next]");
  function updateAlbum() {
    const limit = album.scrollWidth - album.clientWidth;
    albumTools.hidden = limit < 3;
    previousStudy.disabled = album.scrollLeft < 3;
    nextStudy.disabled = album.scrollLeft > limit - 3;
  }
  function turnAlbum(step) {
    const edge = album.getBoundingClientRect().left;
    const current = [...album.children].reduce((best, item) =>
      Math.abs(item.getBoundingClientRect().left-edge) < Math.abs(best.getBoundingClientRect().left-edge) ? item : best);
    const target = step > 0 ? current.nextElementSibling : current.previousElementSibling;
    if (target) album.scrollTo({left:album.scrollLeft + target.getBoundingClientRect().left-edge, behavior:reduced.matches ? "instant" : "smooth"});
  }
  previousStudy.addEventListener("click", () => turnAlbum(-1));
  nextStudy.addEventListener("click", () => turnAlbum(1));
  album.addEventListener("scroll",updateAlbum,{passive:true});
  window.addEventListener("resize",updateAlbum,{passive:true});
  if ("ResizeObserver" in window) new ResizeObserver(updateAlbum).observe(album);
  updateAlbum();

  function paint() {
    scheduled = false;
    if (reduced.matches || document.hidden) return;
    const viewport = document.documentElement.clientHeight;
    const distance = document.documentElement.scrollHeight - viewport;
    const position = Math.max(0, window.scrollY);
    const heroRect = hero.getBoundingClientRect();
    const roomRect = rooms.getBoundingClientRect();
    progress.style.setProperty("--read", Math.min(1, position / Math.max(1, distance)).toFixed(4));
    if (heroRect.bottom > 0 && heroRect.top < viewport) {
      const drift = Math.min(18, Math.max(0, -heroRect.top / heroRect.height * 22));
      hero.style.setProperty("--hero-drift", drift.toFixed(2) + "px");
    }
    if (roomRect.bottom > 0 && roomRect.top < viewport) {
      const phase = 2 * ((viewport - roomRect.top) / (viewport + roomRect.height)) - 1;
      // Relative offsets keep both prints inside the overscan of their own frames on small screens.
      rooms.style.setProperty("--room-drift", (phase * Math.min(26, roomRect.height * .055)).toFixed(2) + "px");
      rooms.style.setProperty("--inset-drift", (-phase * Math.min(15, roomRect.height * .028)).toFixed(2) + "px");
    }
  }
  function schedule() {
    if (!scheduled && !reduced.matches && !document.hidden) {
      scheduled = true;
      requestAnimationFrame(paint);
    }
  }
  window.addEventListener("scroll", schedule, {passive:true});
  window.addEventListener("resize", schedule, {passive:true});
  window.addEventListener("pageshow", schedule);
  document.addEventListener("visibilitychange", schedule);
  reduced.addEventListener("change", schedule);
  if ("ResizeObserver" in window) new ResizeObserver(schedule).observe(page);
  schedule();
})();
