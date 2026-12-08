(() => {
  const page = document.querySelector(".theme-c");
  if (!page) return;
  const hero = page.querySelector("[data-front-gallery]");
  const room = page.querySelector("[data-architecture]");
  const progress = page.querySelector(".reading-progress");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const indexLinks = [...page.querySelectorAll(".treatment-index a")];
  const treatments = indexLinks.map(link => document.getElementById(link.hash.slice(1)));
  let scheduled = false;

  function paint() {
    scheduled = false;
    if (document.hidden) return;
    const viewport = document.documentElement.clientHeight;
    const marker = Math.min(viewport * .48, 430);
    let current = -1;
    treatments.forEach((entry, i) => {
      const rect = entry.getBoundingClientRect();
      if (rect.top <= marker && rect.bottom > marker - 48) current = i;
    });
    indexLinks.forEach((link, i) => {
      if (i === current) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    if (motion.matches) return;
    const distance = Math.max(1, document.documentElement.scrollHeight - viewport);
    const position = Math.max(0, window.scrollY);
    progress.style.setProperty("--read", Math.min(1, position / distance).toFixed(4));
    const heroRect = hero.getBoundingClientRect();
    if (heroRect.bottom > 0 && heroRect.top < viewport) {
      const drift = Math.min(18, Math.max(0, -heroRect.top / heroRect.height * 22));
      hero.style.setProperty("--hero-drift", drift.toFixed(2) + "px");
    }
    const roomRect = room.getBoundingClientRect();
    if (roomRect.bottom > 0 && roomRect.top < viewport) {
      const phase = (viewport - roomRect.top) / (viewport + roomRect.height) * 2 - 1;
      const drift = phase * Math.min(26, roomRect.height * .05);
      room.style.setProperty("--room-drift", drift.toFixed(2) + "px");
    }
  }
  function schedule() {
    if (scheduled || document.hidden) return;
    scheduled = true;
    requestAnimationFrame(paint);
  }
  window.addEventListener("scroll", schedule, {passive:true});
  window.addEventListener("resize", schedule, {passive:true});
  window.addEventListener("pageshow", schedule);
  document.addEventListener("visibilitychange", schedule);
  motion.addEventListener("change", schedule);
  if ("ResizeObserver" in window) new ResizeObserver(schedule).observe(page);
  schedule();
})();
