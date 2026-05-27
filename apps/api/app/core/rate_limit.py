from __future__ import annotations

import uuid
from collections import defaultdict, deque
from time import monotonic, time

from fastapi import Request

from app.core.errors import AppError

# Atomic sliding-window check via Lua (runs inside a single Redis command).
# Returns 1 if the request is allowed, 0 if the limit is exceeded.
_SLIDING_WINDOW_LUA = """\
local key    = KEYS[1]
local now    = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit  = tonumber(ARGV[3])
local member = ARGV[4]
redis.call('ZREMRANGEBYSCORE', key, '-inf', now - window)
local count = redis.call('ZCARD', key)
if count >= limit then
  return 0
end
redis.call('ZADD', key, now, member)
redis.call('EXPIRE', key, window + 1)
return 1
"""


class RedisRateLimiter:
    """Distributed sliding-window limiter backed by Redis sorted sets.

    Safe across multiple worker processes. Falls open (allows the request)
    if Redis is unreachable so that a Redis outage does not take down auth.
    """

    def __init__(self, redis_url: str) -> None:
        import redis as redis_lib

        self._redis = redis_lib.Redis.from_url(redis_url, decode_responses=True)
        self._script = self._redis.register_script(_SLIDING_WINDOW_LUA)

    def check(self, key: str, *, limit: int, window_seconds: int = 60) -> None:
        try:
            allowed = self._script(
                keys=[f"rl:{key}"],
                args=[time(), window_seconds, limit, str(uuid.uuid4())],
            )
        except Exception:
            # Redis unavailable — fail open to preserve availability.
            return
        if not allowed:
            raise AppError("Too many requests", status_code=429, code="rate_limited")


class InMemoryRateLimiter:
    """Single-process fallback limiter used when REDIS_URL is not set.

    Not safe across multiple workers. Suitable for local development only.
    """

    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, *, limit: int, window_seconds: int = 60) -> None:
        now = monotonic()
        hits = self._hits[key]
        while hits and now - hits[0] > window_seconds:
            hits.popleft()
        if len(hits) >= limit:
            raise AppError("Too many requests", status_code=429, code="rate_limited")
        hits.append(now)


def _build_limiter() -> RedisRateLimiter | InMemoryRateLimiter:
    from app.core.config import get_settings

    url = get_settings().redis_url
    if url:
        return RedisRateLimiter(url)
    return InMemoryRateLimiter()


limiter = _build_limiter()


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "unknown"


def rate_limit(request: Request, *, bucket: str, limit: int) -> None:
    limiter.check(f"{bucket}:{client_ip(request)}", limit=limit)
