"""S3-compatible storage abstraction (MinIO in dev, S3 in prod).

Usage:
    storage = get_storage()
    url = storage.upload(file_bytes, filename, content_type)
    storage.delete(object_key)
    presigned = storage.presign(object_key)
"""
import logging
import uuid
from pathlib import Path

logger = logging.getLogger(__name__)


def _slugify_filename(name: str) -> str:
    stem = Path(name).stem[:60]
    suffix = Path(name).suffix[:10]
    safe = "".join(c if c.isalnum() or c in "-_." else "_" for c in stem)
    return f"{safe}{suffix}"


class StorageService:
    def __init__(self) -> None:
        from app.core.config import settings
        import boto3
        from botocore.config import Config

        self._bucket = settings.STORAGE_BUCKET
        self._public_url = settings.STORAGE_PUBLIC_URL

        self._s3 = boto3.client(
            "s3",
            endpoint_url=settings.STORAGE_ENDPOINT_URL or None,
            aws_access_key_id=settings.STORAGE_ACCESS_KEY,
            aws_secret_access_key=settings.STORAGE_SECRET_KEY,
            region_name=settings.STORAGE_REGION,
            config=Config(signature_version="s3v4"),
        )
        self._ensure_bucket()

    def _ensure_bucket(self) -> None:
        try:
            self._s3.head_bucket(Bucket=self._bucket)
        except Exception:
            try:
                self._s3.create_bucket(Bucket=self._bucket)
                logger.info("Created storage bucket: %s", self._bucket)
            except Exception as e:
                logger.warning("Could not create bucket %s: %s", self._bucket, e)

    def upload(self, data: bytes, original_filename: str, content_type: str) -> str:
        """Upload bytes and return the object key."""
        safe_name = _slugify_filename(original_filename)
        key = f"uploads/{uuid.uuid4().hex[:8]}_{safe_name}"
        self._s3.put_object(
            Bucket=self._bucket,
            Key=key,
            Body=data,
            ContentType=content_type,
        )
        return key

    def delete(self, key: str) -> None:
        try:
            self._s3.delete_object(Bucket=self._bucket, Key=key)
        except Exception as e:
            logger.warning("Failed to delete storage object %s: %s", key, e)

    def presign(self, key: str, expires: int = 3600) -> str:
        """Return a pre-signed download URL (valid for `expires` seconds)."""
        return self._s3.generate_presigned_url(
            "get_object",
            Params={"Bucket": self._bucket, "Key": key},
            ExpiresIn=expires,
        )


_instance: StorageService | None = None


def get_storage() -> StorageService:
    global _instance
    if _instance is None:
        _instance = StorageService()
    return _instance
