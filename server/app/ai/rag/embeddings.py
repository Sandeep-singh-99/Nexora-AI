import asyncio
import hashlib
import logging
from typing import List, Optional

from app.core.config import settings

logger = logging.getLogger(__name__)

_embedding_model = None
TARGET_DIM = 768


class EmbeddingGenerationError(Exception):
    """Raised when vector embedding generation fails or returns an invalid dimension."""


class GeminiQuotaExceededError(Exception):
    """Raised when Google Gemini embedding token quota or rate limit is exceeded."""
    def __init__(self, message: str = "Google Gemini embedding token quota exceeded. Please wait a moment or check your Gemini API quota."):
        super().__init__(message)
        self.message = message


def is_gemini_quota_error(err: Exception) -> bool:
    """Detects whether an exception represents a Google Gemini 429 / quota / rate limit error."""
    err_str = str(err).lower()
    return (
        "resource_exhausted" in err_str
        or "429" in err_str
        or "quota" in err_str
        or "rate_limit" in err_str
        or "rate limit" in err_str
        or "tokens per minute" in err_str
        or "requests per minute" in err_str
    )


def _get_or_create_model(api_key: Optional[str] = None):
    """Get active embeddings model (using custom BYOK key, provider & model if provided, else prebuilt)."""
    global _embedding_model
    from app.ai.core.embedding import (
        active_embedding_api_key_var,
        active_embedding_provider_var,
        active_embedding_model_var,
        get_embeddings,
    )
    custom_key = (api_key or active_embedding_api_key_var.get() or "").strip() or None
    if custom_key:
        try:
            return get_embeddings(
                provider=active_embedding_provider_var.get(),
                model=active_embedding_model_var.get(),
                api_key=custom_key,
            )
        except Exception as err:
            logger.error(f"Failed to initialize custom embedding model: {err}")
            return None

    if _embedding_model is None:
        try:
            _embedding_model = get_embeddings()
        except Exception as err:
            logger.error(f"Failed to initialize Google Gemini embedding model: {err}")
            _embedding_model = None
    return _embedding_model


def _validate_vector_dim(vector: List[float], target_dim: int = TARGET_DIM) -> List[float]:
    """Ensures vector matches exact required dimension for pgvector."""
    if len(vector) != target_dim:
        raise EmbeddingGenerationError(
            f"Embedding dimension mismatch: expected {target_dim}, got {len(vector)}. "
            "Check your configured embedding model dimensions."
        )
    return vector


def get_embedding_vector(text: str, custom_api_key: Optional[str] = None) -> List[float]:
    """Generates a 768-dimensional float vector embedding for a single text string."""
    clean_text = text.strip() if text else ""
    if not clean_text:
        return [0.0] * TARGET_DIM

    model = _get_or_create_model(api_key=custom_api_key)
    if model is None:
        raise EmbeddingGenerationError("Embedding model is not initialized or API key is missing.")

    try:
        if hasattr(model, "embed_query"):
            raw_vec = model.embed_query(clean_text)
        else:
            raw_vec = model.encode(clean_text).tolist()
        return _validate_vector_dim(raw_vec)
    except EmbeddingGenerationError:
        raise
    except Exception as e:
        if is_gemini_quota_error(e):
            logger.error(f"Google Gemini embedding token quota exceeded: {e}")
            raise GeminiQuotaExceededError(f"Google Gemini embedding token quota exceeded: {e}") from e
        logger.error(f"Error computing embedding: {e}")
        raise EmbeddingGenerationError(f"Failed to generate embedding: {e}") from e


def get_batch_embedding_vectors(texts: List[str], custom_api_key: Optional[str] = None) -> List[List[float]]:
    """Generates 768-dimensional float vector embeddings for a list of texts in batch."""
    if not texts:
        return []

    model = _get_or_create_model(api_key=custom_api_key)
    if model is None:
        raise EmbeddingGenerationError("Embedding model is not initialized or API key is missing.")

    try:
        if hasattr(model, "embed_documents"):
            raw_vectors = model.embed_documents(texts)
        else:
            raw_vectors = model.encode(texts, show_progress_bar=False).tolist()
        return [_validate_vector_dim(v) for v in raw_vectors]
    except EmbeddingGenerationError:
        raise
    except Exception as e:
        if is_gemini_quota_error(e):
            logger.error(f"Google Gemini embedding token quota exceeded: {e}")
            raise GeminiQuotaExceededError(f"Google Gemini embedding token quota exceeded: {e}") from e
        logger.warning(f"Error computing batch embeddings: {e}; falling back to individual generation.")
        return [get_embedding_vector(t, custom_api_key=custom_api_key) for t in texts]


async def aget_embedding_vector(text: str) -> List[float]:
    """Async wrapper that offloads embedding computation to worker thread."""
    return await asyncio.to_thread(get_embedding_vector, text)


async def aget_batch_embedding_vectors(texts: List[str]) -> List[List[float]]:
    """Async wrapper that offloads batch embedding computation to worker thread."""
    return await asyncio.to_thread(get_batch_embedding_vectors, texts)
