(() => {
  "use strict";
  const root = document.getElementById("drcalendar");
  if (!root) return;
  const find = selector => root.querySelector(selector);
  const week = "日月火水木金土";
  const pad = number => String(number).padStart(2, "0");
  const tokyoDay = () => new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const weekday = date => new Date(date + "T12:00:00+09:00").getUTCDay();
  const text = (tag, value, className) => {
    const el = document.createElement(tag);
    el.textContent = value;
    if (className) el.className = className;
    return el;
  };
  const dateTitle = date => Number(date.slice(5,7)) + "月" + Number(date.slice(8)) + "日（" + week[weekday(date)] + "）";
  const tbody = find("tbody");
  const list = find(".schedule-list ol");
  const notes = find("[data-calendar-status]");
  const slot = find(".day-slot");
  const panel = find(".day-panel");
  const dialog = find(".day-dialog");
  const compact = matchMedia("(max-width: 767px), (max-width: 960px) and (max-height: 540px) and (pointer: coarse)");
  const hasDialog = typeof dialog.showModal === "function";
  let data, selected, monthIndex, today, opener;
  root.classList.toggle("has-day-dialog", hasDialog);
  function dayInfo(date) {
    const rows = data.days[date] || [];
    return {
      doctors:rows.filter(row => row.kind === "doctor"),
      closed:rows.some(row => row.kind === "closed"),
      other:rows.filter(row => row.kind === "holiday" || row.kind === "notice").map(row => row.label)
    };
  }
  function isRequestDay(date, info) {
    return date >= today && !info.closed && info.doctors.length > 0;
  }
  function requestUrl(date) {
    const url = new URL(root.dataset.form);
    url.searchParams.set("usp","pp_url");
    url.searchParams.set(root.dataset.entry, date);
    return url.href;
  }
  function setControlTarget(button) {
    const useDialog = compact.matches && hasDialog;
    button.setAttribute("aria-controls", useDialog ? dialog.id : panel.id);
    if (useDialog) button.setAttribute("aria-haspopup","dialog");
    else button.removeAttribute("aria-haspopup");
  }
  function dayButton(date, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.day = date;
    button.setAttribute("aria-label", dateTitle(date) + "　" + label + "　担当医の詳細を表示");
    setControlTarget(button);
    return button;
  }
  function doctorDisplay(row) {
    const parts = row.label.match(/^(.*?)(?:[（(](.*?)[）)])?$/);
    const name = parts[1].replace(/(?:先生|医師|Dr\.?)[ 　]*$/i,"").trim();
    const hours = [parts[2],row.time].filter(Boolean).join("　").replace(/AM/g,"午前").replace(/PM/g,"午後");
    return {name, hours};
  }
  function choose(date) {
    selected = date;
    const info = dayInfo(date);
    find(".day-heading").textContent = dateTitle(date);
    const note = find(".day-note");
    const status = info.closed ? "休診" : !info.doctors.length ? "担当医の掲載はありません。" : "";
    note.textContent = [status, ...info.other].filter(Boolean).join("　");
    note.hidden = !note.textContent;
    const staff = find(".day-doctors");
    staff.replaceChildren();
    if (!info.closed) for (const row of info.doctors) {
      const {name,hours} = doctorDisplay(row);
      const li = document.createElement("li");
      li.append(text("span",name + " 医師"),text("small",hours));
      staff.append(li);
    }
    const link = find(".day-request");
    link.hidden = !isRequestDay(date, info);
    if (link.hidden) link.removeAttribute("href"); else link.href = requestUrl(date);
    for (const button of root.querySelectorAll("button[data-day]")) {
      const isSelected = button.dataset.day === date;
      button.setAttribute("aria-pressed", String(isSelected));
      button.classList.toggle("is-selected", isSelected);
    }
  }
  function dayCell(date, info) {
    const doctors = info.doctors.map(doctorDisplay);
    const names = doctors.map(({name,hours}) => name + (hours ? " " + hours : ""));
    const label = info.closed ? "休診" : names.join("、") || "担当医の掲載なし";
    const control = dayButton(date, label);
    control.className = "month-day" + (info.closed ? " is-closed" : "") + (date < today ? " is-past" : "");
    if (date === today) control.setAttribute("aria-current","date");
    const number = text("span",Number(date.slice(8)), "day-number");
    control.append(number);
    if (info.closed || !doctors.length) control.append(text("span",info.closed ? "休診" : "—","cell-state"));
    else {
      const roster = document.createElement("span");
      roster.className = "cell-roster";
      for (const doctor of doctors) roster.append(text("span",doctor.name));
      control.append(roster);
    }
    const cell = document.createElement("td");
    cell.append(control);
    return cell;
  }
  function agendaLine(date, info) {
    const li = document.createElement("li");
    const label = info.closed ? "休診" : info.doctors.map(row => {
      const {name,hours} = doctorDisplay(row);
      return name + (hours ? "（"+hours+"）" : "");
    }).join("、") || "担当医の掲載なし";
    const button = dayButton(date, label);
    const arrow = text("span","›","agenda-arrow");
    arrow.setAttribute("aria-hidden","true");
    button.append(text("span",dateTitle(date)),text("span",label),arrow);
    li.append(button); return li;
  }
  function drawMonth() {
    const month = data.months[monthIndex];
    const [year,num] = month.split("-").map(Number);
    find("#roster-month").replaceChildren(text("span",year+"年"),text("strong",num+"月"));
    find("[data-prev-month]").disabled = monthIndex === 0;
    find("[data-next-month]").disabled = monthIndex === data.months.length-1;
    find("[data-today]").disabled = !data.months.includes(today.slice(0,7));
    const length = new Date(Date.UTC(year,num,0)).getUTCDate();
    const offset = weekday(month+"-01");
    tbody.replaceChildren(); list.replaceChildren();
    let tr;
    for (let i=0; i<Math.ceil((offset+length)/7)*7; i++) {
      if (i%7===0) { tr = document.createElement("tr"); tbody.append(tr); }
      const day = i-offset+1;
      if (day<1 || day>length) { tr.append(document.createElement("td")); continue; }
      const date = month+"-"+pad(day);
      const info = dayInfo(date);
      tr.append(dayCell(date,info)); list.append(agendaLine(date,info));
    }
    find(".schedule-list").open = false;
    choose(selected?.startsWith(month) ? selected : (today.startsWith(month) ? today : month+"-01"));
  }
  function showDay(button) {
    choose(button.dataset.day);
    if (!compact.matches) return;
    if (!hasDialog) {
      panel.scrollIntoView({block:"center"});
      return;
    }
    opener = button;
    dialog.append(panel);
    dialog.showModal();
    panel.querySelector(".day-heading").focus({preventScroll:true});
  }
  root.addEventListener("click", event => {
    const day = event.target.closest("button[data-day]");
    if (day) showDay(day);
  });
  if (hasDialog) {
    find(".day-close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
    dialog.addEventListener("close", () => {
      slot.append(panel);
      if (opener?.isConnected) opener.focus({preventScroll:true});
      opener = null;
    });
  }
  compact.addEventListener("change", () => {
    if (!compact.matches && dialog.open) dialog.close();
    root.querySelectorAll("button[data-day]").forEach(setControlTarget);
  });
  find("[data-prev-month]").addEventListener("click",()=>{monthIndex--; drawMonth();});
  find("[data-next-month]").addEventListener("click",()=>{monthIndex++; drawMonth();});
  find("[data-today]").addEventListener("click",()=>{selected=today; monthIndex=data.months.indexOf(today.slice(0,7)); drawMonth();});
  async function load() {
    try {
      const response = await fetch(root.dataset.feed, {cache:"no-cache"});
      if (!response.ok) throw new Error("roster unavailable");
      data = await response.json();
      today = tokyoDay();
      if (!Array.isArray(data.months) || !data.days || !data.months.includes(today.slice(0,7))) throw new Error("roster month missing");
      monthIndex=data.months.indexOf(today.slice(0,7)); selected=today;
      drawMonth();
      find("[data-calendar-view]").hidden = false;
      const updated = new Date(data.updatedAt);
      find("[data-calendar-updated]").textContent = "公式カレンダー最終取得　" + new Intl.DateTimeFormat("ja-JP",{timeZone:"Asia/Tokyo",year:"numeric",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false}).format(updated);
      const stale = Date.now() - updated.getTime() > 36*60*60*1000;
      notes.hidden = !stale;
      if (stale) notes.textContent = "予定の更新に時間がかかっています。最新の担当医は公式カレンダーでご確認ください。";
    } catch {
      find("[data-calendar-view]").hidden = true;
      notes.hidden = false;
      notes.textContent = "担当医の予定を取得できませんでした。最新の予定は公式カレンダーでご確認ください。";
    }
  }
  load();
  document.addEventListener("visibilitychange",()=>{if(!document.hidden && today!==tokyoDay()) load();});
})();
