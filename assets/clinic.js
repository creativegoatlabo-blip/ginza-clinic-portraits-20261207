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

const dialog = document.querySelector("#film-dialog");
if (dialog && typeof dialog.showModal === "function") {
  const video = dialog.querySelector("video");
  let trigger;
  for (const link of document.querySelectorAll("[data-film]")) {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      trigger = link;
      if (!video.getAttribute("src")) video.src = link.href;
      dialog.showModal();
      video.play().catch(() => {});
    });
  }
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    }
  });
  dialog.addEventListener("close", () => {
    video.pause();
    if (video.readyState) video.currentTime = 0;
    trigger?.focus({preventScroll:true});
  });
}

const rooms = document.querySelector("[data-gallery]");
if (rooms) {
  const slides = Array.from(rooms.querySelectorAll("[data-gallery-slide]"));
  const caption = rooms.querySelector("[data-caption]");
  const count = rooms.querySelector("[data-count]");
  const picture = rooms.querySelector(".b-picture");
  let current = 0;
  let revision = 0;
  const firstImage = slides[0].querySelector("img");
  const warmGallery = () => { for (const slide of slides.slice(1)) slide.querySelector("img").loading = "eager"; };
  if (!navigator.connection?.saveData) {
    if (firstImage.complete) warmGallery();
    else firstImage.addEventListener("load",warmGallery,{once:true});
  }
  const show = async index => {
    current = (index + slides.length) % slides.length;
    const wanted = ++revision;
    const photo = slides[current].querySelector("img");
    photo.loading = "eager";
    try { await photo.decode(); } catch { return; }
    if (wanted !== revision) return;
    slides.forEach((slide, i) => {
      slide.hidden = i !== current;
      slide.classList.toggle("arriving", i === current);
    });
    caption.textContent = slides[current].dataset.title;
    count.textContent = String(current + 1).padStart(2,"0") + " / " + String(slides.length).padStart(2,"0");
  };
  rooms.querySelector("[data-gallery-prev]").addEventListener("click", () => show(current - 1));
  rooms.querySelector("[data-gallery-next]").addEventListener("click", () => show(current + 1));
  let start;
  picture.addEventListener("touchstart", event => {
    if (event.target.closest("button") || event.touches.length !== 1) { start = null; return; }
    start = [event.touches[0].clientX,event.touches[0].clientY];
  }, {passive:true});
  picture.addEventListener("touchend", event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start[0];
    const dy = event.changedTouches[0].clientY - start[1];
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) show(current + (dx < 0 ? 1 : -1));
    start = null;
  }, {passive:true});
  picture.addEventListener("touchcancel", () => { start = null; }, {passive:true});
}

const doctors = document.querySelector("[data-docs]");
if (doctors) {
  const lane = doctors.querySelector(".doc-slides");
  const slides = Array.from(doctors.querySelectorAll("[data-doc-slide]"));
  const tabs = Array.from(doctors.querySelectorAll("[data-doc-tab]"));
  const counter = doctors.querySelector("[data-doc-count]");
  let selected = 0;
  let settle;
  const update = index => {
    selected = index;
    tabs.forEach((tab, i) => {
      if (i === index) tab.setAttribute("aria-current","true");
      else tab.removeAttribute("aria-current");
      slides[i].inert = i !== index;
    });
    counter.textContent = (index + 1) + " / " + slides.length;
  };
  const select = (index, instant=false) => {
    const next = (index + slides.length) % slides.length;
    window.clearTimeout(settle);
    update(next);
    lane.scrollTo({left: next * lane.clientWidth, behavior: instant || reducedMotion.matches ? "instant" : "smooth"});
  };
  tabs.forEach((tab,i) => tab.addEventListener("click", event => {
    event.preventDefault();
    select(i);
  }));
  doctors.querySelector("[data-doc-prev]").addEventListener("click", () => select(selected - 1));
  doctors.querySelector("[data-doc-next]").addEventListener("click", () => select(selected + 1));
  doctors.addEventListener("keydown", event => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    select(selected + (event.key === "ArrowRight" ? 1 : -1));
    if (event.target.matches("[data-doc-tab]")) tabs[selected].focus({preventScroll:true});
  });
  lane.addEventListener("scroll", () => {
    window.clearTimeout(settle);
    settle = window.setTimeout(() => update(Math.min(slides.length-1, Math.max(0, Math.round(lane.scrollLeft/lane.clientWidth)))),110);
  }, {passive:true});
  let previousWidth = lane.clientWidth;
  new ResizeObserver(() => {
    if (lane.clientWidth !== previousWidth) {
      previousWidth = lane.clientWidth;
      select(selected,true);
    }
  }).observe(lane);
  const linked = slides.findIndex(slide => "#" + slide.id === location.hash);
  select(linked >= 0 ? linked : 0,true);
}
