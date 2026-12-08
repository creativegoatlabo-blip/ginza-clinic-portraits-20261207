"""Render the Ginza clinic's published RSS headlines as ordinary HTML links."""
import argparse
from datetime import timezone, timedelta
from email.utils import parsedate_to_datetime
from html import escape, unescape
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree

import requests

FEED = "https://www.251901.net/news/feed/"
START = "<!--clinic-news:start-->"
END = "<!--clinic-news:end-->"
TOKYO = timezone(timedelta(hours=9))


def latest_rows():
    response = requests.get(FEED, timeout=(8, 20))
    response.raise_for_status()
    channel = ElementTree.fromstring(response.content)
    rows = []
    seen = set()
    for item in channel.findall("./channel/item"):
        url = (item.findtext("link") or "").strip()
        parts = urlsplit(url)
        if parts.scheme != "https" or parts.netloc != "www.251901.net" or not parts.path.startswith("/news/") or url in seen:
            continue
        title = unescape((item.findtext("title") or "").strip()).removesuffix("＊詳細はお電話にておたずねくださいませ＊").strip()
        if not title:
            continue
        day = parsedate_to_datetime(item.findtext("pubDate")).astimezone(TOKYO).date()
        seen.add(url)
        rows.append(f'<li><a href="{escape(url, quote=True)}"><time datetime="{day.isoformat()}">{day:%Y.%m.%d}</time>'
                    f'<span>{escape(title)}</span><svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><use href="#i-ne"></use></svg></a></li>')
        if len(rows) == 3:
            break
    if not rows:
        raise ValueError("No published Ginza news items in the official feed")
    return "\n".join(rows)


def replace_rows(path, rows):
    page = path.read_text(encoding="utf8")
    if page.count(START) != 1 or page.count(END) != 1:
        raise ValueError(f"Missing unique clinic news slot in {path}")
    before, _, rest = page.partition(START)
    _, _, after = rest.partition(END)
    return before + START + "\n" + rows + "\n" + END + after


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("pages", nargs="+", type=Path)
    paths = parser.parse_args().pages
    rows = latest_rows()
    pages = [(path, replace_rows(path, rows)) for path in paths]
    for path, page in pages:
        path.write_text(page, encoding="utf8")
    print(f"Updated the official Ginza news on {len(pages)} page(s)")
