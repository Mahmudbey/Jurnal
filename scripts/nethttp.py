"""Small polite HTTP helper shared by the enrichment scripts.

* honours Retry-After on 429/503, exponential backoff with a cap
* per-host rate limiting (requests/second)
* never raises on network trouble: returns None so a weekly job degrades instead of crashing
* never logs request headers (API keys travel only in headers)
"""
from __future__ import annotations

import json
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

UA = 'jurnallar-atlasi/1.1 (+https://mahmudbey.github.io/Jurnal/)'
_locks: dict[str, threading.Lock] = {}
_last: dict[str, float] = {}
_glock = threading.Lock()

# Crossref REST API limits (polite pool, since 21 Jul 2026): single DOI 10 req/s,
# lists/filters/queries 3 req/s, 3 concurrent. We stay below with a margin.
CROSSREF_LIST_RATE = 2.5
CROSSREF_DOI_RATE = 8.0
CROSSREF_WORKERS = 3


def crossref_headers(mail: str) -> dict:
    return {'User-Agent': f'{UA} (mailto:{mail})'}


class Budget:
    """Stops a run cleanly after too many consecutive failures (e.g. quota exhausted)."""

    def __init__(self, max_consecutive: int = 8):
        self.fail = 0
        self.max = max_consecutive
        self.exhausted = False

    def ok(self):
        self.fail = 0

    def bad(self):
        self.fail += 1
        if self.fail >= self.max:
            self.exhausted = True


def _throttle(host: str, rate: float):
    with _glock:
        lk = _locks.setdefault(host, threading.Lock())
    with lk:
        wait = _last.get(host, 0.0) + 1.0 / rate - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        _last[host] = time.monotonic()


def get(url: str, headers: dict | None = None, rate: float = 5.0, retries: int = 5, timeout: int = 60,
        max_wait: float = 90.0, raw: bool = False, budget: Budget | None = None):
    """GET url -> parsed JSON (or bytes if raw). Returns None on 404 or after retries are spent."""
    host = urllib.parse.urlsplit(url).netloc
    h = {'User-Agent': UA, **(headers or {})}
    for attempt in range(retries):
        if budget and budget.exhausted:
            return None
        _throttle(host, rate)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=timeout) as r:
                body = r.read()
            if budget:
                budget.ok()
            return body if raw else json.loads(body)
        except urllib.error.HTTPError as e:
            if e.code in (400, 401, 403, 404, 410):
                if budget and e.code in (401, 403):
                    budget.bad()
                return None
            ra = e.headers.get('Retry-After') if e.headers else None
            try:
                wait = float(ra) if ra else 2.0 ** (attempt + 1)
            except ValueError:
                wait = 2.0 ** (attempt + 1)
            time.sleep(min(wait, max_wait))
        except Exception:
            time.sleep(min(2.0 ** (attempt + 1), max_wait))
    if budget:
        budget.bad()
    return None
