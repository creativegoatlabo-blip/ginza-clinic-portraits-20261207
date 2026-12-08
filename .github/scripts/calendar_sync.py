"""Refresh only the public roster linked from the Ginza clinic's homepage."""
import argparse
import base64
import json
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, time, timedelta
from pathlib import Path
from urllib.parse import parse_qs, quote, urlsplit
from zoneinfo import ZoneInfo

import recurring_ical_events
import requests
from bs4 import BeautifulSoup
from icalendar import Calendar

TOKYO = ZoneInfo("Asia/Tokyo")
HOME = "https://www.251901.net/"
CLOSED = {"休診", "休診日", "終日休診", "全日休診", "臨時休診", "本日休診"}


def month_after(first):
    return (first.replace(day=28) + timedelta(days=4)).replace(day=1)


def fetch(url):
    response = requests.get(url, timeout=(8, 30), headers={"User-Agent": "GinzaClinicPreview/1.0"})
    response.raise_for_status()
    return response.content


def calendar_ids():
    doc = BeautifulSoup(fetch(HOME), "html.parser")
    result = []
    for frame in doc.select("#drcalendar iframe[src]"):
        url = urlsplit(frame["src"])
        if url.hostname != "calendar.google.com":
            continue
        for value in parse_qs(url.query).get("src", []):
            calendar_id = value if "@" in value else base64.urlsafe_b64decode(value + "=" * (-len(value) % 4)).decode()
            if calendar_id not in result:
                result.append(calendar_id)
    if not result:
        raise ValueError("The clinic homepage has no public calendar sources")
    return result


def local(value):
    if isinstance(value, datetime):
        return value.astimezone(TOKYO) if value.tzinfo else value.replace(tzinfo=TOKYO)
    return datetime.combine(value, time.min, tzinfo=TOKYO)


def one_calendar(calendar_id, start, end):
    url = "https://calendar.google.com/calendar/ical/" + quote(calendar_id, safe="") + "/public/basic.ics"
    calendar = Calendar.from_ical(fetch(url))
    is_holiday = "#holiday@" in calendar_id
    is_notice = str(calendar.get("X-WR-CALNAME", "")).strip().lower() == "visiting"
    rows = []
    for event in recurring_ical_events.of(calendar).between(local(start), local(end)):
        if str(event.get("STATUS", "")).upper() == "CANCELLED" or str(event.get("CLASS", "PUBLIC")).upper() in {"PRIVATE", "CONFIDENTIAL"}:
            continue
        label = " ".join(str(event.get("SUMMARY", "")).split())
        if not label:
            continue
        dt = event.decoded("DTSTART")
        begin = local(dt)
        finish = local(event.decoded("DTEND")) if "DTEND" in event else begin
        first = max(start, begin.date())
        last = min(end - timedelta(days=1), max(begin, finish - timedelta(microseconds=1)).date())
        compact = re.sub(r"[\s【】（）。]", "", label)
        if is_holiday:
            kind = "holiday"
        elif compact in CLOSED:
            kind = "closed"
        elif is_notice or "休診" in label or "お休み" in label:
            kind = "notice"
        else:
            kind = "doctor"
        for ordinal in range(first.toordinal(), last.toordinal() + 1):
            day = date.fromordinal(ordinal)
            item = {"kind": kind, "label": label}
            if isinstance(dt, datetime):
                times = []
                if begin.date() == day:
                    times.append(begin.strftime("%H:%M"))
                if finish > begin and finish.date() == day:
                    times.append(finish.strftime("%H:%M"))
                if times:
                    item["time"] = "–".join(times)
            rows.append((day.isoformat(), item))
    return rows


def build():
    now = datetime.now(TOKYO)
    start = now.date().replace(day=1)
    second = month_after(start)
    end = month_after(second)
    ids = calendar_ids()
    days = {}
    with ThreadPoolExecutor(max_workers=4) as pool:
        for rows in pool.map(lambda cid: one_calendar(cid, start, end), ids):
            for day, item in sorted(rows, key=lambda row: (row[0], row[1].get("time", ""), row[1]["label"])):
                entries = days.setdefault(day, [])
                if item not in entries:
                    entries.append(item)
    if not any(item["kind"] == "doctor" for rows in days.values() for item in rows):
        raise ValueError("No attending doctors in either month; keeping the last snapshot")
    return {"updatedAt": now.isoformat(timespec="minutes"), "months": [start.strftime("%Y-%m"), second.strftime("%Y-%m")], "days": dict(sorted(days.items()))}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    target = parser.parse_args().output
    payload = build()
    temp = target.with_suffix(".tmp")
    temp.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")
    temp.replace(target)
    print("Updated", ", ".join(payload["months"]), "from the clinic’s public calendars")
