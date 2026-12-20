"""Archive official Duranno daily QT references without touching personal reflections.

No copyrighted Bible text or Duranno commentary is copied into this public repo.
"""
import argparse
import datetime as dt
import html
import json
import pathlib
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from zoneinfo import ZoneInfo

SOURCE = "https://www.duranno.com/qt/view/bible.asp?qtDate="
BOOKS = """창세기 출애굽기 레위기 민수기 신명기 여호수아 사사기 룻기 사무엘상 사무엘하 열왕기상 열왕기하 역대상 역대하 에스라 느헤미야 에스더 욥기 시편 잠언 전도서 아가 이사야 예레미야 예레미야애가 에스겔 다니엘 호세아 요엘 아모스 오바댜 요나 미가 나훔 하박국 스바냐 학개 스가랴 말라기 마태복음 마가복음 누가복음 요한복음 사도행전 로마서 고린도전서 고린도후서 갈라디아서 에베소서 빌립보서 골로새서 데살로니가전서 데살로니가후서 디모데전서 디모데후서 디도서 빌레몬서 히브리서 야고보서 베드로전서 베드로후서 요한1서 요한2서 요한3서 유다서 요한계시록""".split()
PASSAGE = re.compile(r"^(?:" + "|".join(sorted(map(re.escape, BOOKS), key=len, reverse=True)) + r")\s*\d+\s*:\s*\d+(?:\s*[~～–-]\s*(?:\d+\s*:\s*)?\d+)?$")
DATE = re.compile(r"(?<!\d)(\d{4})\s*[.\-/년]\s*0?(\d{1,2})\s*[.\-/월]\s*0?(\d{1,2})(?:일)?(?!\d)")


class TextParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "noscript"):
            self.skip += 1

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript") and self.skip:
            self.skip -= 1

    def handle_data(self, data):
        s = html.unescape(data).replace("\xa0", " ").strip()
        if not self.skip and s:
            self.parts.append(re.sub(r"\s+", " ", s))


def parse_page(markup, requested_date):
    """Require a rendered source date and a nearby valid book/chapter/verse."""
    parser = TextParser()
    parser.feed(markup)
    parts = parser.parts
    expected = requested_date.isoformat()
    matches = []
    for i, part in enumerate(parts):
        for m in DATE.finditer(part):
            try:
                actual = dt.date(*(int(x) for x in m.groups())).isoformat()
            except ValueError:
                continue
            if actual == expected:
                matches.append(i)
    for i in matches:
        for j in range(i + 1, min(i + 18, len(parts))):
            passage = parts[j].strip()
            if not PASSAGE.fullmatch(passage):
                continue
            title = next((t for t in parts[j + 1:j + 5]
                          if 3 <= len(t) <= 130 and not PASSAGE.fullmatch(t)
                          and not DATE.search(t)), "")
            if not title:
                continue
            return {"date": expected, "passage": passage, "topic": title, "source": SOURCE}
    raise ValueError("Official page date/passage/title could not be verified; refusing to archive")


def retrieve(date, retries=3, pause=4):
    url = SOURCE + urllib.parse.quote(date.isoformat())
    req = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (compatible; MEOMUM-Personal-QT/1.0)",
        "Accept-Language": "ko-KR,ko;q=0.9",
    })
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=35) as response:
                raw = response.read()
                charset = response.headers.get_content_charset()
            for encoding in dict.fromkeys([charset, "utf-8-sig", "cp949", "euc-kr"]):
                if not encoding:
                    continue
                try:
                    return parse_page(raw.decode(encoding), date)
                except UnicodeError:
                    continue
            raise ValueError("Unsupported response encoding")
        except (urllib.error.URLError, TimeoutError, ValueError) as exc:
            if attempt + 1 == retries:
                raise RuntimeError(f"{date} archive failed after {retries} attempts: {exc}") from exc
            time.sleep(pause * (attempt + 1))


def archive_day(day, directory, today):
    if day > today:
        raise ValueError(f"Refusing to request future date {day}")
    path = directory / f"{day.isoformat()}.json"
    if path.exists():
        try:
            prior = json.loads(path.read_text(encoding="utf-8"))
            if (prior.get("date") == day.isoformat() and prior.get("passage")
                    and prior.get("topic")):
                print(f"Already archived: {day}")
                return False
        except (OSError, ValueError, AttributeError):
            pass
    item = retrieve(day)
    directory.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(item, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)
    print(f"Archived: {day} / {item['passage']} / {item['topic']}")
    return True


def main(argv=None):
    p = argparse.ArgumentParser(description="Save only verified daily QT metadata")
    p.add_argument("--date", help="KST date YYYY-MM-DD; default: current date")
    p.add_argument("--backfill-days", type=int, default=1,
                   help="Look back N days inclusive, skipping valid existing files (max 31)")
    p.add_argument("--output-dir", type=pathlib.Path, default=pathlib.Path("daily"))
    args = p.parse_args(argv)
    if not 1 <= args.backfill_days <= 31:
        p.error("--backfill-days must be 1..31")
    today = dt.datetime.now(ZoneInfo("Asia/Seoul")).date()
    end = dt.date.fromisoformat(args.date) if args.date else today
    if end > today:
        p.error("Future dates cannot be archived")
    failures = []
    for delta in reversed(range(args.backfill_days)):
        day = end - dt.timedelta(days=delta)
        try:
            archive_day(day, args.output_dir, today)
        except (RuntimeError, ValueError, OSError) as exc:
            print(f"ERROR: {exc}", file=sys.stderr)
            failures.append(str(day))
    if failures:
        print("Failed dates: " + ", ".join(failures), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
