(() => {
  "use strict";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  function openDialog(opener, dialog) {
    if (!opener || !dialog || typeof dialog.showModal !== "function") return;
    opener.addEventListener("click", () => {
      dialog.showModal();
      const film = dialog.querySelector("video[data-film-src]");
      if (film) {
        if (!film.getAttribute("src")) film.src = film.dataset.filmSrc;
        film.play().catch(() => {});
      }
    });
    dialog.querySelector("[data-close]")?.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const area = dialog.getBoundingClientRect();
      if (event.clientX < area.left || event.clientX > area.right ||
          event.clientY < area.top || event.clientY > area.bottom) dialog.close();
    });
    dialog.addEventListener("close", () => {
      const film = dialog.querySelector("video");
      if (film) film.pause();
    });
  }

  const menu = document.getElementById("menu");
  openDialog(document.querySelector(".menu-trigger"), menu);
  menu?.querySelectorAll("a").forEach(link => link.addEventListener("click", () => menu.close()));
  openDialog(document.querySelector(".film-open"), document.getElementById("room-film"));

  const labels = [["Reception","受付と待合室"],["Passage","診察室への廊下"],["Powder Room","化粧室前"]];
  const stage = document.querySelector("[data-scenes]");
  if (stage) {
    const photos = [...stage.querySelectorAll("[data-scene]")];
    const buttons = [...stage.querySelectorAll("[data-select-scene]")];
    buttons.forEach((button, index) => button.addEventListener("click", () => {
      photos.forEach((photo, i) => {
        photo.classList.toggle("is-current", i === index);
        photo.setAttribute("aria-hidden", String(i !== index));
      });
      buttons.forEach((item, i) => item.setAttribute("aria-pressed", String(i === index)));
      document.getElementById("scene-en").textContent = labels[index][0];
      document.getElementById("scene-ja").textContent = labels[index][1];
    }));
  }

  const book = document.querySelector("[data-book]");
  if (book) {
    const cards = [...book.querySelectorAll("[data-person]")];
    const selectors = [...book.querySelectorAll("[data-choose]")];
    function show(person) {
      cards.forEach(card => { card.hidden = card.dataset.person !== person; });
      selectors.forEach(selector => {
        const active = selector.dataset.choose === person;
        selector.classList.toggle("is-active", active);
        if (active) selector.setAttribute("aria-current", "true");
        else selector.removeAttribute("aria-current");
        selector.setAttribute("aria-controls", "person-" + selector.dataset.choose);
      });
    }
    const chosen = () => cards.find(card => "#" + card.id === location.hash)?.dataset.person;
    show(chosen() || cards[0].dataset.person);
    selectors.forEach(selector => selector.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(selector.dataset.choose);
    }));
    window.addEventListener("hashchange", () => { if (chosen()) show(chosen()); });
  }

  const video = document.querySelector("video[data-motion]");
  if (video) {
    const button = video.parentElement.querySelector(".motion-trigger");
    const label = button.querySelector("span");
    let manualPause = false;
    let visible = false;
    const play = () => {
      if (!video.getAttribute("src")) video.src = video.dataset.src;
      return video.play().catch(() => {});
    };
    function sync() {
      const playing = !video.paused;
      video.classList.toggle("is-playing", playing || video.currentTime > 0);
      button.setAttribute("aria-pressed", String(playing));
      button.setAttribute("aria-label", playing ? "イメージ映像を一時停止" : "イメージ映像を再生");
      label.textContent = playing ? "一時停止" : "映像を再生";
      const path = button.querySelector("path");
      path.setAttribute("d",playing ? "M7 5h3v14H7zM14 5h3v14h-3z" : "m8 5 11 7-11 7Z");
    }
    video.addEventListener("playing", sync);
    video.addEventListener("pause", sync);
    button.addEventListener("click", () => {
      if (video.paused) { manualPause = false; play(); }
      else { manualPause = true; video.pause(); }
    });
    function consider() {
      if (!visible || document.hidden || reduced.matches) video.pause();
      else if (!manualPause) play();
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(entries => { visible = entries[0].isIntersecting; consider(); },{threshold:.32}).observe(video.parentElement);
    }
    document.addEventListener("visibilitychange", consider);
    reduced.addEventListener?.("change", consider);
  }
})();
