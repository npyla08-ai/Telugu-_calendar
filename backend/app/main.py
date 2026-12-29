"""FastAPI Application Entrypoint for తెలుగు కాలమానం."""

from __future__ import annotations

import datetime as dt
import os
import threading
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from zoneinfo import ZoneInfo

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import router as v1_router
from app.astronomy.engine import find_current_tithi_interval
from app.calendar.service import build_gregorian_month, build_gregorian_year
from app.core.config import settings
from app.core.database import init_db
from app.panchangam.service import get_daily_panchangam
from app.schemas.models import LocationInput


def _prewarm_defaults() -> None:
    """Warm ephemeris and PostgreSQL calculation_cache non-blockingly on startup."""
    try:
        now_utc = dt.datetime.now(dt.timezone.utc)
        find_current_tithi_interval(now_utc)
        default_locs = [
            LocationInput(
                id="visakhapatnam-in",
                city="Visakhapatnam",
                country="India",
                latitude=17.6868,
                longitude=83.2185,
                timezone="Asia/Kolkata",
            ),
            LocationInput(
                id="hyderabad-in",
                city="Hyderabad",
                country="India",
                latitude=17.3850,
                longitude=78.4867,
                timezone="Asia/Kolkata",
            ),
        ]
        for loc in default_locs:
            today_local = now_utc.astimezone(ZoneInfo(loc.timezone)).date()
            build_gregorian_month(today_local.year, today_local.month, loc)
            get_daily_panchangam(today_local, loc, include_current=False)
            build_gregorian_year(today_local.year, loc)
    except Exception:
        # Prewarming must never crash the server
        pass


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    if "PYTEST_CURRENT_TEST" not in os.environ:
        threading.Thread(target=_prewarm_defaults, name="prewarm", daemon=True).start()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.engine_version,
    lifespan=lifespan,
)

origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=settings.cors_origin_regex or None,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Family-Profile-Id"],
)

_rate_buckets: dict[str, deque[float]] = defaultdict(deque)


@app.middleware("http")
async def security_and_rate_limit(request: Request, call_next):
    # Sliding-window rate limiting per client IP (bypassed in testclient if needed, still fast)
    client_ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    bucket = _rate_buckets[client_ip]
    while bucket and (now - bucket[0]) > 60.0:
        bucket.popleft()
    if len(bucket) >= settings.rate_limit_per_minute:
        return JSONResponse(status_code=429, content={"detail": "Rate limit exceeded"})
    bucket.append(now)

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


app.include_router(v1_router)
