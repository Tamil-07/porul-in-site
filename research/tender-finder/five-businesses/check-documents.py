"""Audit ranks 1 and 3 of each saved keyword result. Print facts only; keep no PDF."""
import io
import json
import re
from datetime import datetime, timezone
from pathlib import Path

import subprocess
from pypdf import PdfReader

source_file = Path(__file__).with_name("live-search.jsonl")
checked = set()
for line in source_file.read_text().splitlines():
    search = json.loads(line)
    for rank in (1, 3):
        hits = search.get("firstPage", [])
        if len(hits) < rank or hits[rank-1]["id"] in checked:
            continue
        hit = hits[rank-1]
        checked.add(hit["id"])
        audit = dict(id=hit["id"], profile=search["profile"], rank=rank,
                     source=hit["source"], at=datetime.now(timezone.utc).isoformat(timespec="seconds"))
        if not re.fullmatch(r"https://bidplus\.gem\.gov\.in/showbidDocument/\d+", hit["source"]):
            audit["error"] = "unexpected source URL"
            print(json.dumps(audit), flush=True)
            continue
        try:
            pdf = subprocess.run(["curl", "-fsSL", "--max-time", "25", "--max-filesize", "5000000",
                                  "--proto", "=https", hit["source"]], capture_output=True, check=True)
            buffer = io.BytesIO(pdf.stdout)
            reader = PdfReader(buffer)
            text = " ".join(reader.pages[0].extract_text().split())
            audit["idOnFirstPage"] = hit["id"].lower() in text.lower()
            deadline = re.search(r"Bid End Date\s*/\s*Time\s*[: ]*(\d{2}-\d{2}-\d{4} \d{2}:\d{2}:\d{2})",text,re.I)
            audit["originalDeadlineIST"] = deadline.group(1) if deadline else None
        except Exception as error:
            # A broken or unsupported PDF must not abort the other independent checks.
            audit["error"] = type(error).__name__
        print(json.dumps(audit), flush=True)
