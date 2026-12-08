(() => {
  "use strict";
  const frames = Array.from(document.querySelectorAll("[data-room-depth]"));
  if (!frames.length || !("IntersectionObserver" in window)) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const visible = new Set();
  let pending = false;
  function paint() {
    pending = false;
    if (reduced.matches || document.hidden) return;
    const height = document.documentElement.clientHeight;
    const positions = Array.from(visible, frame => {
      const box = frame.getBoundingClientRect();
      const phase = Math.max(-1, Math.min(1, (height - box.top * 2 - box.height) / (height + box.height)));
      const distance = Math.min(52, box.height * .05) * Number(frame.dataset.roomDepth);
      return [frame, (phase * distance).toFixed(2) + "px"];
    });
    for (const [frame,value] of positions) frame.style.setProperty("--room-drift",value);
  }
  function queue() {
    if (pending || reduced.matches || document.hidden || !visible.size) return;
    pending = true; requestAnimationFrame(paint);
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    queue();
  }, {rootMargin:"100px 0px"});
  frames.forEach(frame => observer.observe(frame));
  window.addEventListener("scroll", queue, {passive:true});
  window.addEventListener("resize", queue);
  window.addEventListener("pageshow", queue);
  document.addEventListener("visibilitychange", queue);
  reduced.addEventListener("change", () => {
    if (reduced.matches) frames.forEach(frame => frame.style.removeProperty("--room-drift"));
    else queue();
  });
})();
