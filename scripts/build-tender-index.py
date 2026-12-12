"""Build public TN search metadata from Reclaim Chennai's daily bulk archive."""
import argparse
import csv
import gzip
import hashlib
import json
import re
import shutil
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.request import Request, urlopen

IST = timezone(timedelta(hours=5, minutes=30))
BASE = "https://tenders.reclaimchennai.city/bulk/v1/"
MANIFEST = BASE + "manifest.json"
ID = re.compile(r"\d{4}_[a-zA-Z0-9][a-zA-Z0-9-]{0,39}_\d{1,12}_\d{1,4}")


def instant(value):
    dt = datetime.fromisoformat(value)
    return dt if dt.tzinfo else dt.replace(tzinfo=IST)


def download(url, target):
    print("Fetching", url, flush=True)
    request = Request(url, headers={"User-Agent": "PorulTenderFinder/1.0 (+https://porul.in/gem/)"})
    with urlopen(request, timeout=90) as response, target.open("wb") as output:
        shutil.copyfileobj(response, output)


def build(folder, offline):
    manifest = folder / "manifest"
    archive = folder / "tenders.csv.gz"
    if not offline:
        download(MANIFEST, manifest)
    meta = json.loads(manifest.read_text())
    generated = instant(meta["generated_at"])
    if not timedelta(0) <= datetime.now(IST) - generated < timedelta(days=3):
        raise ValueError("Archive date out of range")
    info = next(f for t in meta["tables"] if t["table"] == "tenders"
                for f in t["files"] if f["format"] == "csv.gz")
    if info["url"] != BASE + archive.name:
        raise ValueError("Unexpected archive URL")
    if not offline:
        download(info["url"], archive)
    if hashlib.sha256(archive.read_bytes()).hexdigest() != info["sha256"]:
        raise ValueError("Archive digest mismatch")

    records = {}
    csv.field_size_limit(8_000_000)
    with gzip.open(archive, "rt", encoding="utf-8-sig", newline="") as stream:
        reader = csv.reader(stream)
        fields = next(reader)
        for count, values in enumerate(reader, 1):
            row = dict(zip(fields, values))
            if row["portal"] != "scraped" or row["category"] not in ("Works", "Goods", "Services"):
                continue
            if row["cancelled_at"] or row["awarded_at"] or row["awarded_to"]:
                continue
            key = row["tender_id"]
            if not ID.fullmatch(key) or not row["title"].strip():
                continue
            try:
                if not instant(row["published_at"]) <= generated < instant(row["closing_at"]):
                    continue
                amount = float(row["value_inr"] or 0)
                changes = int(row["corrigendum_count"])
            except ValueError:
                continue
            records[key] = [key, row["category"], row["closing_at"], row["title"].strip(),
                            row["location"].strip(), row["organisation"].split("||")[0].strip(),
                            amount if amount > 0 else None, changes]
    if count != info["rows"] or not records:
        raise ValueError("Incomplete archive")
    return dict(asOf=generated.isoformat(), source="https://tenders.reclaimchennai.city",
                rows=[records[key] for key in sorted(records)])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--from-dir", type=Path, help="Directory with manifest and tenders.csv.gz")
    parser.add_argument("--output", type=Path, default=Path("public/tender-index/tn.json"))
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        data = build(args.from_dir or Path(tmp), bool(args.from_dir))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    pending = args.output.with_suffix(".tmp")
    pending.write_text(json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":"))+"\n")
    pending.replace(args.output)
    print(data["asOf"], len(data["rows"]), "TN notices")
