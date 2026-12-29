"""Two-tier (in-memory LRU + PostgreSQL/SQLite) astronomical calculation cache."""

from __future__ import annotations

import datetime as dt
import json
import threading
from collections import OrderedDict
from typing import Any, Callable, Optional

from app.core.config import settings
from app.core.database import CalculationCacheModel, SessionLocal

_MEM_MAX_ITEMS = 2048
_mem_cache: OrderedDict[str, tuple[Any, Optional[float]]] = OrderedDict()
_mem_lock = threading.Lock()
_inflight_guard = threading.Lock()
_inflight_locks: dict[str, threading.Lock] = {}


def _get_key_lock(cache_key: str) -> threading.Lock:
    with _inflight_guard:
        lock = _inflight_locks.get(cache_key)
        if lock is None:
            lock = threading.Lock()
            if len(_inflight_locks) > 4096:
                _inflight_locks.clear()
            _inflight_locks[cache_key] = lock
        return lock


def _make_key(calc_type: str, parts: tuple[Any, ...]) -> str:
    joined = "|".join(str(p) for p in parts)
    raw = f"{settings.engine_version}:{settings.convention_id}:{calc_type}:{joined}"
    return raw[:255]


def _now_ts() -> float:
    return dt.datetime.now(dt.timezone.utc).timestamp()


def get_cached(cache_type: str, parts: tuple[Any, ...]) -> tuple[bool, Any]:
    """Look up a cached JSON-compatible payload in RAM first, then in SQL database."""
    key = _make_key(cache_type, parts)
    now_ts = _now_ts()

    with _mem_lock:
        entry = _mem_cache.get(key)
        if entry is not None:
            value, exp_ts = entry
            if exp_ts is None or exp_ts > now_ts:
                _mem_cache.move_to_end(key)
                return True, value
            _mem_cache.pop(key, None)

    try:
        with SessionLocal() as db:
            row = (
                db.query(CalculationCacheModel)
                .filter(CalculationCacheModel.cache_key == key)
                .first()
            )
            if row is not None:
                exp_ts: Optional[float] = None
                if row.expires_at is not None:
                    exp_dt = row.expires_at
                    if exp_dt.tzinfo is None:
                        exp_dt = exp_dt.replace(tzinfo=dt.timezone.utc)
                    exp_ts = exp_dt.timestamp()
                    if exp_ts <= now_ts:
                        return False, None
                value = json.loads(row.calculated_data)
                with _mem_lock:
                    _mem_cache[key] = (value, exp_ts)
                    _mem_cache.move_to_end(key)
                    while len(_mem_cache) > _MEM_MAX_ITEMS:
                        _mem_cache.popitem(last=False)
                return True, value
    except Exception:
        # Never block astronomical calculations if DB cache read fails
        pass

    return False, None


def put_cached(
    cache_type: str,
    parts: tuple[Any, ...],
    value: Any,
    ttl_seconds: Optional[int] = None,
) -> None:
    """Persist a JSON-compatible payload in both RAM and SQL calculation_cache."""
    key = _make_key(cache_type, parts)
    now_dt = dt.datetime.now(dt.timezone.utc)
    exp_dt = (
        now_dt + dt.timedelta(seconds=ttl_seconds)
        if ttl_seconds is not None
        else None
    )
    exp_ts = exp_dt.timestamp() if exp_dt is not None else None

    with _mem_lock:
        _mem_cache[key] = (value, exp_ts)
        _mem_cache.move_to_end(key)
        while len(_mem_cache) > _MEM_MAX_ITEMS:
            _mem_cache.popitem(last=False)

    try:
        serialized = json.dumps(value, separators=(",", ":"), ensure_ascii=False)
        with SessionLocal() as db:
            existing = (
                db.query(CalculationCacheModel)
                .filter(CalculationCacheModel.cache_key == key)
                .first()
            )
            if existing is None:
                db.add(
                    CalculationCacheModel(
                        cache_key=key,
                        calculation_type=cache_type,
                        engine_version=settings.engine_version,
                        convention_version=settings.convention_id,
                        calculated_data=serialized,
                        created_at=now_dt,
                        expires_at=exp_dt,
                    )
                )
            else:
                existing.calculated_data = serialized
                existing.created_at = now_dt
                existing.expires_at = exp_dt
            db.commit()
    except Exception:
        # Never fail live calculation if DB cache write hits a transient conflict/error
        pass


def cached_compute(
    cache_type: str,
    parts: tuple[Any, ...],
    compute_fn: Callable[[], Any],
    ttl_seconds: Optional[int] = None,
) -> Any:
    """Return cached value or compute once under a per-key singleflight lock."""
    hit, val = get_cached(cache_type, parts)
    if hit:
        return val

    key = _make_key(cache_type, parts)
    with _get_key_lock(key):
        hit, val = get_cached(cache_type, parts)
        if hit:
            return val
        val = compute_fn()
        put_cached(cache_type, parts, val, ttl_seconds=ttl_seconds)
        return val
