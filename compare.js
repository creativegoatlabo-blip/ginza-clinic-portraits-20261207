(() => {
  const screens = {hero:"最初の画面",people:"医師紹介",visit:"アクセス"};
  const devices = {desktop:"PC",mobile:"スマートフォン"};
  let device = matchMedia("(max-width: 700px)").matches ? "mobile" : "desktop";
  let place = "hero";
  function display() {
    document.body.dataset.device = device;
    document.querySelectorAll("[data-device]:not(body)").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.device === device));
    });
    document.querySelectorAll("[data-place]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.place === place));
    });
    document.querySelectorAll("[data-sample]").forEach(link => { link.href = "assets/previews/" + link.dataset.sample + "-" + device + "-scroll.mp4"; });
    document.querySelectorAll("[data-preview]").forEach(img => {
      img.src = "assets/previews/" + img.dataset.preview + "-" + device + "-" + place + ".webp";
      img.alt = (img.dataset.preview === "portrait" ? "A" : "B") + "案の" + screens[place] + "、" + devices[device] + "表示";
    });
  }
  document.querySelectorAll("button[data-device]").forEach(button => button.addEventListener("click", () => { device=button.dataset.device;display(); }));
  document.querySelectorAll("button[data-place]").forEach(button => button.addEventListener("click", () => { place=button.dataset.place;display(); }));
  display();
})();
