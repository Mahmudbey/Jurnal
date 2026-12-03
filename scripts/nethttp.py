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
_cap: dict[str, float] = {}  # per-host ceiling learned from X-Rate-Limit-* response headers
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


def server_rate(headers) -> float | None:
    """Requests/second advertised by X-Rate-Limit-Limit / X-Rate-Limit-Interval (e.g. '50', '1s'); None if absent."""
    if not headers:
        return None
    lim, iv = headers.get('X-Rate-Limit-Limit'), headers.get('X-Rate-Limit-Interval')
    try:
        n = float(lim)
        sec = float(str(iv or '1s').strip().rstrip('s') or 1)
        return n / sec if n > 0 and sec > 0 else None
    except (TypeError, ValueError):
        return None


def _learn(host: str, headers):
    r = server_rate(headers)
    if r:
        _cap[host] = r * 0.8  # keep a 20% margin under the advertised limit


def _throttle(host: str, rate: float):
    rate = min(rate, _cap.get(host, rate))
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
                _learn(host, r.headers)
            if budget:
                budget.ok()
            return body if raw else json.loads(body)
        except urllib.error.HTTPError as e:
            if e.code in (400, 401, 403, 404, 410):
                if budget and e.code in (401, 403):
                    budget.bad()
                return None
            _learn(host, e.headers)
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
