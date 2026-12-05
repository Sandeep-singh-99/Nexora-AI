import hashlib
import logging
import time
import uuid
from dataclasses import dataclass
from typing import Optional
from uuid import UUID

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)


@dataclass
class StoredDocumentAsset:
    """Metadata returned after persisting a document to external object storage."""
    provider: str
    public_id: str
    secure_url: str


def _cloudinary_signature(params: dict[str, str], api_secret: str) -> str:
    """Generate Cloudinary SHA-1 signature for signed API requests."""
    sorted_pairs = "&".join(f"{k}={v}" for k, v in sorted(params.items()) if v != "")
    payload = f"{sorted_pairs}{api_secret}"
    return hashlib.sha1(payload.encode("utf-8")).hexdigest()


def is_cloudinary_configured() -> bool:
    """Return True when all required Cloudinary credentials are configured."""
    return settings.cloudinary_enabled


async def upload_document_to_cloudinary(
    file_bytes: bytes,
    filename: str,
    user_id: UUID,
    document_id: UUID,
) -> Optional[StoredDocumentAsset]:
    """
    Upload a raw document to Cloudinary using authenticated access mode.
    Returns None when Cloudinary is not configured.
    """
    if not is_cloudinary_configured():
        return None

    timestamp = str(int(time.time()))
    safe_name = "".join(c if c.isalnum() or c in "._-" else "_" for c in filename)[:80]
    folder = f"{settings.CLOUDINARY_FOLDER}/{user_id}"
    public_id = f"{document_id}_{safe_name}"

    sign_params = {
        "folder": folder,
        "public_id": public_id,
        "timestamp": timestamp,
        "type": "authenticated",
    }
    signature = _cloudinary_signature(sign_params, settings.CLOUDINARY_API_SECRET)

    upload_url = (
        f"https://api.cloudinary.com/v1_1/{settings.CLOUDINARY_CLOUD_NAME}/raw/upload"
    )

    form_data = {
        **sign_params,
        "api_key": settings.CLOUDINARY_API_KEY,
        "signature": signature,
    }

    async with httpx.AsyncClient(timeout=120.0) as client:
        response = await client.post(
            upload_url,
            data=form_data,
            files={"file": (filename, file_bytes)},
        )

    if response.status_code >= 400:
        logger.error(
            "Cloudinary upload failed (%s): %s",
            response.status_code,
            response.text[:300],
        )
        raise RuntimeError(f"Cloudinary upload failed with status {response.status_code}")

    data = response.json()
    return StoredDocumentAsset(
        provider="cloudinary",
        public_id=data["public_id"],
        secure_url=data.get("secure_url", ""),
    )


async def delete_document_from_cloudinary(public_id: str) -> bool:
    """
    Delete an authenticated raw document from Cloudinary.
    Best-effort: logs warnings on failure without blocking database cleanup.
    """
    if not is_cloudinary_configured() or not public_id:
        return False

    timestamp = str(int(time.time()))
    sign_params = {
        "public_id": public_id,
        "timestamp": timestamp,
        "type": "authenticated",
    }
    signature = _cloudinary_signature(sign_params, settings.CLOUDINARY_API_SECRET)

    destroy_url = (
        f"https://api.cloudinary.com/v1_1/{settings.CLOUDINARY_CLOUD_NAME}/raw/destroy"
    )

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                destroy_url,
                data={
                    **sign_params,
                    "api_key": settings.CLOUDINARY_API_KEY,
                    "signature": signature,
                },
            )
        if response.status_code >= 400:
            logger.warning(
                "Cloudinary delete failed for '%s' (%s): %s",
                public_id,
                response.status_code,
                response.text[:200],
            )
            return False
        return True
    except Exception as exc:
        logger.warning("Cloudinary delete error for '%s': %s", public_id, exc)
        return False


def generate_cloudinary_signed_url(public_id: str, expires_in_seconds: int = 300) -> Optional[str]:
    """
    Generate a short-lived signed download URL for an authenticated Cloudinary raw asset.
    """
    if not is_cloudinary_configured() or not public_id:
        return None

    expires_at = str(int(time.time()) + expires_in_seconds)
    sign_params = {
        "public_id": public_id,
        "timestamp": expires_at,
        "type": "authenticated",
    }
    signature = _cloudinary_signature(sign_params, settings.CLOUDINARY_API_SECRET)
    return (
        f"https://api.cloudinary.com/v1_1/{settings.CLOUDINARY_CLOUD_NAME}/raw/download"
        f"?public_id={public_id}&type=authenticated&timestamp={expires_at}"
        f"&api_key={settings.CLOUDINARY_API_KEY}&signature={signature}"
    )
