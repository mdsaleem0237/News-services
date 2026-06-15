import base64
import json
import os
from typing import Any

import httpx
from fastapi import FastAPI, Header, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware


SPRING_BACKEND_URL = os.getenv("SPRING_BACKEND_URL", "http://localhost:8080")
NEWS_SERVICE_URL = os.getenv("NEWS_SERVICE_URL", "http://localhost:5001")

app = FastAPI(title="News Aggregation API Gateway")

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("ALLOWED_ORIGINS", "*").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def decode_role_id(authorization: str | None) -> int | None:
    if not authorization or not authorization.startswith("Bearer "):
        return None

    token = authorization.replace("Bearer ", "", 1)
    parts = token.split(".")

    if len(parts) != 3:
        return None

    payload = parts[1] + "=" * (-len(parts[1]) % 4)

    try:
        claims = json.loads(base64.urlsafe_b64decode(payload.encode()).decode())
    except (ValueError, json.JSONDecodeError):
        return None

    return claims.get("role_id")


async def forward_to_spring(
    request: Request,
    path: str,
    authorization: str | None = None,
) -> Response:
    headers = {}

    if authorization:
        headers["Authorization"] = authorization

    content_type = request.headers.get("content-type")
    if content_type:
        headers["Content-Type"] = content_type

    body = await request.body()

    try:
        async with httpx.AsyncClient(timeout=20) as client:
            backend_response = await client.request(
                request.method,
                f"{SPRING_BACKEND_URL}{path}",
                content=body,
                headers=headers,
            )
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Spring Boot auth service is not reachable: {exc}",
        ) from exc

    return Response(
        content=backend_response.content,
        status_code=backend_response.status_code,
        media_type=backend_response.headers.get("content-type"),
    )


async def forward_to_news_service(
    request: Request,
    path: str,
    authorization: str | None = None,
) -> Response:
    headers = {}

    if authorization:
        headers["Authorization"] = authorization

    content_type = request.headers.get("content-type")
    if content_type:
        headers["Content-Type"] = content_type

    body = await request.body()

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            backend_response = await client.request(
                request.method,
                f"{NEWS_SERVICE_URL}{path}",
                content=body,
                headers=headers,
                params=dict(request.query_params)
            )
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"News service is not reachable: {exc}",
        ) from exc

    return Response(
        content=backend_response.content,
        status_code=backend_response.status_code,
        media_type=backend_response.headers.get("content-type"),
    )


@app.get("/health")
async def health() -> dict[str, Any]:
    return {
        "status": "UP",
        "spring_backend": SPRING_BACKEND_URL,
        "news_backend": NEWS_SERVICE_URL
    }


@app.api_route("/api/auth/{path:path}", methods=["GET", "POST", "PUT", "DELETE"])
async def auth_gateway(
    path: str,
    request: Request,
    authorization: str | None = Header(default=None),
) -> Response:
    return await forward_to_spring(request, f"/api/auth/{path}", authorization)


@app.api_route("/api/users", methods=["GET"])
async def api_users_gateway(
    request: Request,
    authorization: str | None = Header(default=None),
) -> Response:
    return await forward_to_spring(request, "/api/users", authorization)


@app.api_route("/api/users/{path:path}", methods=["GET", "POST", "PUT", "DELETE"])
async def api_user_detail_gateway(
    path: str,
    request: Request,
    authorization: str | None = Header(default=None),
) -> Response:
    return await forward_to_spring(request, f"/api/users/{path}", authorization)


@app.api_route("/api/news/{path:path}", methods=["GET", "POST", "PUT", "DELETE"])
async def news_gateway(
    path: str,
    request: Request,
    authorization: str | None = Header(default=None),
) -> Response:
    return await forward_to_news_service(request, f"/api/news/{path}", authorization)


@app.api_route("/api/reading-activity/{path:path}", methods=["GET", "POST"])
async def reading_activity_gateway(
    path: str,
    request: Request,
    authorization: str | None = Header(default=None),
) -> Response:
    return await forward_to_news_service(request, f"/api/reading-activity/{path}", authorization)


@app.post("/api/reading-activity")
async def reading_activity_root(
    request: Request,
    authorization: str | None = Header(default=None),
) -> Response:
    return await forward_to_news_service(request, "/api/reading-activity", authorization)


@app.get("/api/reading-activity/me")
async def reading_activity_me(
    request: Request,
    authorization: str | None = Header(default=None),
) -> Response:
    return await forward_to_news_service(request, "/api/reading-activity/me", authorization)


@app.api_route("/users/{path:path}", methods=["GET", "POST", "PUT", "DELETE"])
async def legacy_users_gateway(
    path: str,
    request: Request,
    authorization: str | None = Header(default=None),
) -> Response:
    return await forward_to_spring(request, f"/users/{path}", authorization)

