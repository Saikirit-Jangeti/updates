import os
import httpx


def _cfg():
    url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    bucket = os.getenv("SUPABASE_BUCKET", "daily-tracker-media").strip() or "daily-tracker-media"
    return url, key, bucket


def is_supabase_storage_enabled() -> bool:
    url, key, _ = _cfg()
    return bool(url and key)


def _headers(key: str, content_type: str | None = None) -> dict:
    h = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
    }
    if content_type:
        h["Content-Type"] = content_type
    return h


async def ensure_bucket_exists() -> None:
    url, key, bucket = _cfg()
    if not url or not key:
        return
    async with httpx.AsyncClient(timeout=15.0) as client:
        check = await client.get(
            f"{url}/storage/v1/bucket/{bucket}",
            headers=_headers(key),
        )
        if check.status_code == 200:
            return
        await client.post(
            f"{url}/storage/v1/bucket",
            headers=_headers(key, "application/json"),
            json={"id": bucket, "name": bucket, "public": False},
        )


async def upload_bytes(object_path: str, data: bytes, content_type: str) -> str:
    url, key, bucket = _cfg()
    await ensure_bucket_exists()
    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(
            f"{url}/storage/v1/object/{bucket}/{object_path}",
            headers={
                **_headers(key, content_type),
                "x-upsert": "true",
            },
            content=data,
        )
        resp.raise_for_status()
    return object_path


async def download_bytes(object_path: str) -> bytes:
    url, key, bucket = _cfg()
    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.get(
            f"{url}/storage/v1/object/{bucket}/{object_path}",
            headers=_headers(key),
        )
        resp.raise_for_status()
        return resp.content


async def delete_object(object_path: str) -> None:
    url, key, bucket = _cfg()
    async with httpx.AsyncClient(timeout=15.0) as client:
        await client.delete(
            f"{url}/storage/v1/object/{bucket}/{object_path}",
            headers=_headers(key),
        )
