(() => {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const hero = document.querySelector("[data-front-gallery]");

  function fitCover() {
    const root = document.documentElement;
    const header = document.querySelector(".site-header");
    const dock = document.querySelector(".dock");
    const viewport = window.visualViewport;
    let frame = 0;

    function measure() {
      frame = 0;
      root.style.setProperty("--head", header.offsetHeight + "px");
      hero.style.setProperty("--dock-height", dock.offsetHeight + "px");
      // Pinch zoom magnifies the layout. Keep the cover at its unzoomed size.
      if (viewport && Math.abs(viewport.scale - 1) > .01) return;
      const height = viewport?.height || window.innerHeight;
      if (height > 0) hero.style.setProperty("--cover-height", height + "px");
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    measure();
    viewport?.addEventListener("resize", schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("pageshow", schedule);
    if ("ResizeObserver" in window) {
      const bars = new ResizeObserver(schedule);
      bars.observe(header);
      bars.observe(dock);
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        header.toggleAttribute("data-over-cover", entry.isIntersecting);
      }).observe(hero);
    }
  }

  function openPage() {
    const page = document.documentElement;
    if (!page.classList.contains("show-opening")) {
      hero.classList.add("type-ready");
      return;
    }
    const first = hero.querySelector(".front-frame img");
    let begun = false;
    function finish() {
      page.classList.remove("show-opening", "opening-ready");
      hero.classList.add("type-ready");
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", finish);
      hero.removeEventListener("pointerdown", finish);
    }
    function onScroll() {
      if (window.scrollY > 24) finish();
    }
    function reveal() {
      if (begun || !page.classList.contains("show-opening")) return;
      begun = true;
      requestAnimationFrame(() => {
        page.classList.add("opening-ready");
        hero.classList.add("type-ready");
      });
      window.setTimeout(finish, 1320);
    }
    first.decode().then(reveal, reveal);
    window.setTimeout(reveal, 620);
    window.addEventListener("scroll", onScroll, {passive: true});
    window.addEventListener("hashchange", finish);
    hero.addEventListener("pointerdown", finish, {passive: true});
    window.addEventListener("pageshow", e => { if (e.persisted) finish(); });
  }

  function startGallery() {
    const frames = [...hero.querySelectorAll("[data-scene]")];
    const copy = [...hero.querySelectorAll("[data-scene-copy]")];
    const choices = [...hero.querySelectorAll("[data-go-scene]")];
    const count = hero.querySelector("[data-scene-count]");
    const caption = hero.querySelector("[data-scene-caption]");
    const announcement = hero.querySelector("[data-scene-announcement]");
    const line = hero.querySelector(".scene-timeline i");
    const interval = 3000;
    let active = 0, requested = 0, revision = 0;
    let onScreen = hero.getBoundingClientRect().bottom > 0;
    let keyboardFocus = false, hoveringLink = false, held = false;
    let timer, lineAnimation, departingTimer, gesture;
    let touching = false, blockPhotoClick = false;

    function photo(index) {
      const frame = frames[index];
      const template = frame.querySelector("template");
      if (template) template.replaceWith(template.content.cloneNode(true));
      const img = frame.querySelector("img");
      img.loading = "eager";
      return img;
    }
    async function ready(img) {
      if (!img.complete || !img.naturalWidth) {
        await new Promise((resolve,reject) => {
          const loaded = () => { clean(); resolve(); };
          const failed = () => { clean(); reject(new Error("Photo unavailable")); };
          const clean = () => {
            img.removeEventListener("load",loaded);
            img.removeEventListener("error",failed);
          };
          img.addEventListener("load",loaded);
          img.addEventListener("error",failed);
          if (img.complete && img.currentSrc) {
            if (img.naturalWidth) loaded(); else failed();
          }
        });
      }
      try { await img.decode(); } catch (error) { if (!img.naturalWidth) throw error; }
    }
    function stopClock() {
      window.clearTimeout(timer);
      lineAnimation?.cancel();
    }
    function shouldRotate() {
      return onScreen && !document.hidden && !motion.matches && !held && !touching && !keyboardFocus && !hoveringLink;
    }
    function schedule() {
      stopClock();
      if (!shouldRotate()) return;
      lineAnimation = line.animate?.([{transform:"scaleX(0)"},{transform:"scaleX(1)"}],
        {duration:interval,fill:"forwards"});
      timer = window.setTimeout(() => show(active + 1, false), interval);
    }
    function selectCopy(next) {
      for (const part of copy) {
        const current = Number(part.dataset.sceneCopy) === next;
        part.classList.toggle("is-current", current);
        part.setAttribute("aria-hidden", String(!current));
        part.inert = !current;
      }
    }
    async function show(index, manual, direction = 1) {
      stopClock();
      const ticket = ++revision;
      const next = (index + frames.length) % frames.length;
      requested = next;
      const img = photo(next);
      try { await ready(img); } catch {
        if (ticket === revision) { requested = active; schedule(); }
        return;
      }
      if (ticket !== revision || (!manual && !shouldRotate())) return;
      if (next !== active) {
        window.clearTimeout(departingTimer);
        frames.forEach(frame => frame.classList.remove("is-departing"));
        hero.dataset.direction = direction < 0 ? "previous" : "next";
        const outgoing = frames[active];
        outgoing.classList.replace("is-current", "is-departing");
        outgoing.setAttribute("aria-hidden","true");
        frames[next].classList.add("is-current");
        frames[next].setAttribute("aria-hidden","false");
        selectCopy(next);
        choices.forEach((choice,i) => choice.setAttribute("aria-pressed", String(i === next)));
        active = next;
        count.textContent = String(next + 1).padStart(2,"0");
        caption.textContent = frames[next].dataset.scene;
        if (manual) announcement.textContent = (next + 1) + "枚目　" + caption.textContent;
        departingTimer = window.setTimeout(() => outgoing.classList.remove("is-departing"), motion.matches ? 0 : 780);
      }
      schedule();
    }
    function step(delta) { show(requested + delta, true, delta); }
    if (choices.length) {
      hero.querySelector("[data-cover-index]").hidden = false;
      choices.forEach((choice,i) => choice.addEventListener("click", () => show(i,true,i < active ? -1 : 1)));
    }
    hero.querySelector("[data-scene-prev]").addEventListener("click", () => step(-1));
    hero.querySelector("[data-scene-next]").addEventListener("click", () => step(1));
    hero.addEventListener("keydown", event => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        step(event.key === "ArrowLeft" ? -1 : 1);
      } else if (event.code === "Space" && event.target === hero) {
        event.preventDefault(); held = !held;
        keyboardFocus = false; schedule();
      }
    });
    hero.addEventListener("focusin", event => {
      keyboardFocus = event.target.matches(":focus-visible");
      schedule();
    });
    hero.addEventListener("focusout", event => {
      if (!hero.contains(event.relatedTarget)) { keyboardFocus = false; schedule(); }
    });
    for (const link of hero.querySelectorAll(".hero-link")) {
      link.addEventListener("pointerenter", e => {
        if (e.pointerType === "mouse") { hoveringLink = true; schedule(); }
      });
      link.addEventListener("pointerleave", e => {
        if (e.pointerType === "mouse") { hoveringLink = false; schedule(); }
      });
    }
    hero.addEventListener("touchstart", e => {
      touching = true; blockPhotoClick = false; stopClock(); gesture = null;
      if (e.touches.length !== 1 || e.target.closest("button,a:not(.cover-photo-link)")) return;
      gesture = {x:e.touches[0].clientX, y:e.touches[0].clientY};
    }, {passive:true});
    hero.addEventListener("touchend", e => {
      touching = false;
      if (gesture) {
        const dx=e.changedTouches[0].clientX-gesture.x, dy=e.changedTouches[0].clientY-gesture.y;
        gesture = null;
        if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.4) {
          blockPhotoClick = true;
          if (e.cancelable) e.preventDefault();
          step(dx < 0 ? 1 : -1);
          return;
        }
      }
      schedule();
    }, {passive:false});
    hero.addEventListener("touchcancel", () => { touching=false; gesture=null; schedule(); }, {passive:true});
    hero.addEventListener("click", e => {
      if (blockPhotoClick && e.target.closest(".cover-photo-link")) {
        blockPhotoClick=false; e.preventDefault();
      }
    },true);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        if (onScreen !== entry.isIntersecting) { onScreen=entry.isIntersecting; schedule(); }
      }).observe(hero);
    }
    document.addEventListener("visibilitychange", schedule);
    motion.addEventListener("change", schedule);
    hero.querySelector(".scene-controls").hidden = false;
    schedule();
    ready(photo(0)).then(() => {
      window.setTimeout(() => {
        if (onScreen && !document.hidden && !navigator.connection?.saveData && !motion.matches) {
          for (let i=1;i<frames.length;i++) photo(i);
        }
      }, 510);
    }).catch(() => {});
  }

  function startRail() {
    const rail = document.querySelector("[data-staff-rail]");
    const lane = rail.querySelector(".staff-track");
    const cards = [...lane.querySelectorAll("[data-staff-card]")];
    const prev = rail.querySelector("[data-staff-prev]");
    const next = rail.querySelector("[data-staff-next]");
    const picker = rail.querySelector("[data-staff-picker]");
    const range = rail.querySelector("[data-staff-range]");
    let measuring = false;
    let pointer;
    let suppressClick = false;
    let destination = null;
    let picked = null;

    function offset(card) {
      return lane.scrollLeft + card.getBoundingClientRect().left - lane.getBoundingClientRect().left - 1;
    }
    function moveTo(index) {
      const chosen = cards[Math.max(0, Math.min(cards.length - 1, index))];
      destination = Math.max(0, Math.min(lane.scrollWidth - lane.clientWidth, offset(chosen)));
      lane.scrollTo({left: destination, behavior: motion.matches ? "instant" : "smooth"});
      if (motion.matches) update();
    }
    function clearPick() {
      picker.value = "";
      if (picked) picked.classList.remove("is-picked");
      picked = null;
    }
    function freeScroll() {
      destination = null;
      clearPick();
    }
    function update() {
      measuring = false;
      if (destination !== null && Math.abs(lane.scrollLeft - destination) < 3) destination = null;
      const bounds = lane.getBoundingClientRect();
      const visible = cards.filter(card => {
        const rect = card.getBoundingClientRect();
        const coverage = Math.min(rect.right, bounds.right) - Math.max(rect.left,bounds.left);
        return coverage > rect.width * .52;
      });
      if (visible.length) {
        const first = cards.indexOf(visible[0]) + 1;
        const last = cards.indexOf(visible[visible.length - 1]) + 1;
        const fmt = i => String(i).padStart(2,"0");
        range.textContent = (first === last ? fmt(first) : fmt(first) + "–" + fmt(last)) + " / " + cards.length;
      }
      prev.disabled = lane.scrollLeft <= 3;
      next.disabled = lane.scrollLeft >= lane.scrollWidth - lane.clientWidth - 3;
    }
    function requestUpdate() {
      if (!measuring) { measuring = true; requestAnimationFrame(update); }
    }
    function step(direction) {
      clearPick();
      const edge = destination ?? lane.scrollLeft;
      let index = direction > 0
        ? cards.findIndex(card => offset(card) > edge + 6)
        : cards.findLastIndex(card => offset(card) < edge - 6);
      if (index < 0) index = direction > 0 ? cards.length - 1 : 0;
      moveTo(index);
    }
    picker.addEventListener("change", () => {
      const index = cards.findIndex(card => card.dataset.staffCard === picker.value);
      if (picked) picked.classList.remove("is-picked");
      picked = cards[index] || null;
      if (picked) {
        picked.classList.add("is-picked");
        moveTo(index);
      }
    });
    prev.addEventListener("click", () => step(-1));
    next.addEventListener("click", () => step(1));
    lane.addEventListener("keydown", event => {
      if (event.target !== lane) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        step(event.key === "ArrowLeft" ? -1 : 1);
      } else if (event.key === "Home" || event.key === "End") {
        event.preventDefault(); clearPick();
        moveTo(event.key === "Home" ? 0 : cards.length - 1);
      }
    });
    lane.addEventListener("scroll", requestUpdate, {passive:true});
    lane.addEventListener("pointerdown", event => {
      suppressClick = false;
      if (event.pointerType !== "mouse" || event.button !== 0 || event.metaKey || event.ctrlKey) return;
      pointer = {id:event.pointerId, x:event.clientX, y:event.clientY, origin:lane.scrollLeft, dragging:false};
    });
    lane.addEventListener("pointermove", event => {
      if (!pointer || event.pointerId !== pointer.id) return;
      const dx = event.clientX - pointer.x;
      if (!pointer.dragging) {
        if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(event.clientY - pointer.y)) return;
        pointer.dragging = true; suppressClick = true;
        freeScroll();
        lane.classList.add("is-dragging");
        lane.setPointerCapture(pointer.id);
      }
      event.preventDefault();
      lane.scrollLeft = pointer.origin - dx;
    });
    function release(event) {
      if (!pointer || event.pointerId !== pointer.id) return;
      if (pointer.dragging) {
        if (lane.hasPointerCapture(pointer.id)) lane.releasePointerCapture(pointer.id);
        const position = lane.scrollLeft;
        lane.classList.remove("is-dragging");
        const nearest = cards.reduce((best, card, i) =>
          Math.abs(offset(card)-position) < Math.abs(offset(cards[best])-position) ? i : best, 0);
        moveTo(nearest);
      }
      pointer = null;
    }
    lane.addEventListener("pointerup", release);
    lane.addEventListener("pointercancel", release);
    lane.addEventListener("pointerleave", () => { if (pointer && !pointer.dragging) pointer = null; });
    lane.addEventListener("dragstart", event => event.preventDefault());
    lane.addEventListener("click", event => {
      if (suppressClick && event.detail !== 0) {
        suppressClick = false; event.preventDefault(); event.stopPropagation();
      }
    }, true);
    lane.addEventListener("touchstart", freeScroll, {passive:true});
    lane.addEventListener("wheel", freeScroll, {passive:true});
    rail.querySelector(".rail-tools").hidden = false;
    if ("ResizeObserver" in window) new ResizeObserver(requestUpdate).observe(lane);
    else window.addEventListener("resize",requestUpdate);
    update();
  }

  function revealSections() {
    if (motion.matches || !("IntersectionObserver" in window)) return;
    const targets = document.querySelectorAll("[data-reveal],.contact-methods");
    const reveal = element => {
      element.classList.remove("waiting-reveal");
      element.classList.add("has-revealed");
      observer.unobserve(element);
    };
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) reveal(entry.target); });
    }, {rootMargin:"0px 0px 0px 0px",threshold:0});
    targets.forEach(element => {
      if (!element.hasAttribute("data-reveal")) element.setAttribute("data-reveal","");
      const bounds = element.getBoundingClientRect();
      if (bounds.bottom < 0 || (element.dataset.reveal !== "side" && bounds.top < innerHeight && bounds.left < innerWidth && bounds.right > 0)) return;
      element.classList.add("waiting-reveal");
      observer.observe(element);
    });
    document.addEventListener("focusin", e => {
      const target = e.target.closest(".waiting-reveal");
      if (target) reveal(target);
    });
    motion.addEventListener("change", () => {
      if (motion.matches) targets.forEach(reveal);
    });
  }

  function revealHeadings() {
    if (!("IntersectionObserver" in window)) return;
    const titles = document.querySelectorAll(
      "main h2, main h3:not(#roster-month, #calendar-day-title), main .en-kicker, " +
      "main .c-eyebrow, main .room-title, main .chapter-name"
    );
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (!motion.matches) entry.target.classList.add("heading-entered");
        observer.unobserve(entry.target);
      }
    }, {threshold: .12});
    for (const title of titles) {
      // Size the reveal to the lettering, preserving the existing line breaks.
      const ink = document.createElement("span");
      ink.className = "heading-ink";
      ink.append(...title.childNodes);
      title.append(ink);
      observer.observe(title);
    }
  }

  if (hero) { fitCover(); openPage(); startGallery(); }
  if (document.querySelector("[data-staff-rail]")) startRail();
  revealSections();
  revealHeadings();
})();
