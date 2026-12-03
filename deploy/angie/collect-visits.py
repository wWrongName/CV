"""Publish day-level Angie counts to the site's persistent Docker volume."""

import gzip
import json
import os
import subprocess
import sys
import tempfile
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

LOG_FILE = Path("/var/log/angie/wwn-daily-visits.log")


def read_visit_logs(log_file, first_day, today):
    counts = Counter()
    bots = Counter()
    seen = set()
    for path in [log_file, *sorted(log_file.parent.glob(log_file.name + ".[0-9]*"))]:
        opener = gzip.open if path.suffix == ".gz" else open
        try:
            stream = opener(path, "rt", encoding="ascii")
        except FileNotFoundError:
            if path == log_file:
                raise
            continue
        with stream:
            info = os.fstat(stream.fileno())
            identity = (info.st_dev, info.st_ino)
            if identity in seen:
                continue
            seen.add(identity)
            for line in stream:
                day, separator, bot = line.rstrip("\n").partition(" ")
                if len(day) != 10 or date.fromisoformat(day).isoformat() != day or (separator and bot not in {"0", "1"}):
                    raise ValueError(f"Unexpected visit record in {path}")
                if first_day <= day <= today:
                    counts[day] += 1
                    if separator:
                        bots[day] += int(bot)
    return counts, bots


def publish_counts(volume, since, today, counts, bots):
    target = volume / "daily-visits.json"
    try:
        previous = json.loads(target.read_text())
    except FileNotFoundError:
        previous = {}
    # Re-reading a rotated log must neither double-count nor erase days whose
    # raw records have already expired.
    for key, daily_counts in (("counts", counts), ("botCounts", bots)):
        for day, count in previous.get(key, {}).items():
            if since <= day <= today:
                daily_counts[day] = max(daily_counts[day], count)

    owner = volume.stat()
    with tempfile.NamedTemporaryFile(mode="w", dir=volume, delete=False) as output:
        temporary = Path(output.name)
        try:
            os.fchown(output.fileno(), owner.st_uid, owner.st_gid)
            json.dump({"since": since, "through": today, "counts": dict(counts), "botCounts": dict(bots)}, output)
            output.flush()
            os.replace(temporary, target)
        finally:
            temporary.unlink(missing_ok=True)


def main():
    start = date.fromisoformat(sys.argv[1])
    today = datetime.now(timezone.utc).date()
    if start > today:
        raise ValueError("Visit collection cannot start in the future")
    since = max(start, today - timedelta(days=89)).isoformat()
    volume = Path(subprocess.check_output(
        ["/usr/bin/docker", "volume", "inspect", "-f", "{{.Mountpoint}}", "resume-site_site-data"],
        text=True,
    ).strip())
    counts, bots = read_visit_logs(LOG_FILE, since, today.isoformat())
    publish_counts(volume, since, today.isoformat(), counts, bots)


if __name__ == "__main__":
    main()
