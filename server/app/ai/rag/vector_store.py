import hashlib
import uuid
import logging
from dataclasses import dataclass, field
from typing import List, Optional, Dict, Any
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select, delete, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import AsyncSessionLocal
from app.models.document import Document, DocumentChunk
from app.ai.rag.loaders import load_document, DocumentItem
from app.ai.rag.chunking import chunk_document_items
from app.ai.rag.embeddings import (
    aget_embedding_vector,
    aget_batch_embedding_vectors,
    EmbeddingGenerationError,
    GeminiQuotaExceededError,
)
from app.ai.rag.youtube_loader import fetch_youtube_video_data, YouTubeVideoData
from app.services.storage_service import delete_document_from_cloudinary

logger = logging.getLogger(__name__)


@dataclass
class RetrievedChunk:
    """Represents a retrieved document chunk with relevance scoring."""
    content: str
    chunk_index: int
    page_number: Optional[int]
    document_id: UUID
    filename: str
    similarity_score: float
    metadata: Dict[str, Any] = field(default_factory=dict)


class DocumentVectorStore:
    """
    Manages document chunk storage, multi-tenant isolation, and semantic similarity search
    using PostgreSQL + pgvector.
    """

    @staticmethod
    def compute_file_hash(file_bytes: bytes) -> str:
        """Compute deterministic SHA-256 hash of uploaded file bytes."""
        return hashlib.sha256(file_bytes).hexdigest()

    @staticmethod
    async def find_duplicate_document(
        db: AsyncSession,
        user_id: UUID,
        file_hash: str,
    ) -> Optional[Document]:
        """Return an existing ready document with the same SHA-256 hash for this user."""
        stmt = (
            select(Document)
            .where(
                Document.user_id == user_id,
                Document.file_hash == file_hash,
                Document.status == "ready",
            )
            .order_by(Document.created_at.desc())
            .limit(1)
        )
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    @staticmethod
    async def create_pending_document(
        db: AsyncSession,
        user_id: UUID,
        doc_id: UUID,
        filename: str,
        file_type: str,
        file_size_bytes: int,
        total_pages: int,
        file_hash: str,
        storage_provider: Optional[str] = None,
        storage_public_id: Optional[str] = None,
        storage_url: Optional[str] = None,
    ) -> Document:
        """Create a Document record in 'processing' status prior to background chunking/embedding."""
        doc_record = Document(
            id=doc_id,
            user_id=user_id,
            filename=filename,
            file_type=file_type,
            file_size_bytes=file_size_bytes,
            total_pages=total_pages,
            total_chunks=0,
            status="processing",
            file_hash=file_hash,
            storage_provider=storage_provider,
            storage_public_id=storage_public_id,
            storage_url=storage_url,
        )
        db.add(doc_record)
        await db.commit()
        await db.refresh(doc_record)
        return doc_record

    @staticmethod
    async def process_document_background(
        doc_id: UUID,
        user_id: UUID,
        filename: str,
        items: List[DocumentItem],
        embedding_api_key: Optional[str] = None,
        embedding_provider: Optional[str] = None,
        embedding_model: Optional[str] = None,
    ) -> None:
        """
        Background worker task: chunks pre-parsed document items, generates embeddings,
        writes DocumentChunk rows, and marks Document status as 'ready' or 'failed'.
        """
        from app.ai.core.embedding import (
            set_active_embedding_key,
            set_active_embedding_provider,
            set_active_embedding_model,
        )

        set_active_embedding_key(embedding_api_key)
        set_active_embedding_provider(embedding_provider)
        set_active_embedding_model(embedding_model)

        async with AsyncSessionLocal() as db:
            try:
                chunk_items = chunk_document_items(
                    items=items,
                    document_id=doc_id,
                    user_id=user_id,
                    filename=filename,
                )
                if not chunk_items:
                    raise ValueError(f"No text chunks could be created from document '{filename}'.")

                texts_to_embed = [c.content for c in chunk_items]
                embeddings = await aget_batch_embedding_vectors(texts_to_embed)

                for chunk_item, emb in zip(chunk_items, embeddings):
                    db.add(
                        DocumentChunk(
                            document_id=doc_id,
                            user_id=user_id,
                            content=chunk_item.content,
                            chunk_index=chunk_item.chunk_index,
                            page_number=chunk_item.page_number,
                            extra_metadata=chunk_item.metadata,
                            embedding=emb,
                        )
                    )

                stmt = select(Document).where(Document.id == doc_id, Document.user_id == user_id)
                res = await db.execute(stmt)
                doc_record = res.scalar_one_or_none()
                if doc_record:
                    doc_record.total_chunks = len(chunk_items)
                    doc_record.status = "ready"
                    doc_record.error_message = None

                await db.commit()
                logger.info(
                    f"Background ingestion complete for '{filename}' (ID: {doc_id}, chunks={len(chunk_items)})."
                )
            except Exception as exc:
                await db.rollback()
                logger.exception(f"Background ingestion failed for '{filename}' (ID: {doc_id}): {exc}")
                try:
                    stmt = select(Document).where(Document.id == doc_id, Document.user_id == user_id)
                    res = await db.execute(stmt)
                    doc_record = res.scalar_one_or_none()
                    if doc_record:
                        doc_record.status = "failed"
                        doc_record.error_message = str(exc)[:1000]
                        await db.commit()
                except Exception as update_err:
                    logger.error(f"Failed to mark document {doc_id} as failed: {update_err}")

    @staticmethod
    async def ingest_document(
        db: AsyncSession,
        user_id: UUID,
        filename: str,
        file_bytes: bytes,
        items: Optional[List[DocumentItem]] = None,
        file_hash: Optional[str] = None,
        storage_provider: Optional[str] = None,
        storage_public_id: Optional[str] = None,
        storage_url: Optional[str] = None,
    ) -> Document:
        """
        Synchronous ingestion helper (used by tests or direct callers):
        1. Uses pre-parsed items if provided, otherwise extracts text in-memory.
        2. Chunks text with metadata.
        3. Generates 768-dim vector embeddings in batch.
        4. Saves Document metadata and DocumentChunk records into pgvector.
        """
        if items is None:
            try:
                items = load_document(filename, file_bytes)
            except Exception as e:
                logger.error(f"Failed to parse document '{filename}': {e}")
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Could not parse document '{filename}': {str(e)}",
                )

        if not items:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Document '{filename}' contains no readable content.",
            )

        doc_id = uuid.uuid4()
        file_type = "pdf" if filename.lower().endswith(".pdf") else "docx"
        total_pages = max(item.page_number for item in items) if items else 1
        computed_hash = file_hash or DocumentVectorStore.compute_file_hash(file_bytes)

        # Step 2: In-memory chunking
        chunk_items = chunk_document_items(
            items=items,
            document_id=doc_id,
            user_id=user_id,
            filename=filename,
        )

        if not chunk_items:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"No text chunks could be created from document '{filename}'.",
            )

        # Step 3: Generate batch embeddings
        texts_to_embed = [c.content for c in chunk_items]
        try:
            embeddings = await aget_batch_embedding_vectors(texts_to_embed)
        except GeminiQuotaExceededError as qe:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "error_code": "GEMINI_QUOTA_EXCEEDED",
                    "message": "Google Gemini embedding token quota exceeded. Please wait a moment or check your Gemini API quota."
                }
            ) from qe
        except EmbeddingGenerationError as ee:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(ee),
            ) from ee

        # Step 4: Persist metadata and chunks in DB
        doc_record = Document(
            id=doc_id,
            user_id=user_id,
            filename=filename,
            file_type=file_type,
            file_size_bytes=len(file_bytes),
            total_pages=total_pages,
            total_chunks=len(chunk_items),
            status="ready",
            file_hash=computed_hash,
            storage_provider=storage_provider,
            storage_public_id=storage_public_id,
            storage_url=storage_url,
        )
        db.add(doc_record)

        for chunk_item, emb in zip(chunk_items, embeddings):
            chunk_record = DocumentChunk(
                document_id=doc_id,
                user_id=user_id,
                content=chunk_item.content,
                chunk_index=chunk_item.chunk_index,
                page_number=chunk_item.page_number,
                extra_metadata=chunk_item.metadata,
                embedding=emb,
            )
            db.add(chunk_record)

        await db.commit()
        await db.refresh(doc_record)

        logger.info(
            f"Successfully ingested document '{filename}' (ID: {doc_id}) "
            f"for user {user_id} with {len(chunk_items)} chunks."
        )
        return doc_record

    @staticmethod
    async def ingest_youtube_video(
        db: AsyncSession,
        user_id: UUID,
        url: str,
    ) -> tuple[Document, YouTubeVideoData]:
        """
        Ingests a YouTube video transcript into pgvector:
        1. Fetches metadata and timestamped transcript snippets via youtube_transcript_api & oEmbed.
        2. Chunks transcript with start/end timestamps and URLs.
        3. Generates 768-dim vector embeddings in batch.
        4. Saves Document metadata (file_type='youtube') and DocumentChunk records.
        """
        try:
            yt_data = await fetch_youtube_video_data(url)
        except Exception as e:
            logger.error(f"Failed to fetch YouTube video transcript for '{url}': {e}")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(e),
            )

        if not yt_data.chunks:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"No transcript chunks could be generated for YouTube video '{yt_data.title}'.",
            )

        doc_id = uuid.uuid4()
        texts_to_embed = [c.content for c in yt_data.chunks]
        try:
            embeddings = await aget_batch_embedding_vectors(texts_to_embed)
        except GeminiQuotaExceededError as qe:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "error_code": "GEMINI_QUOTA_EXCEEDED",
                    "message": "Google Gemini embedding token quota exceeded. Please wait a moment or check your Gemini API quota."
                }
            ) from qe

        filename = f"YouTube: {yt_data.title}"
        doc_record = Document(
            id=doc_id,
            user_id=user_id,
            filename=filename[:250],
            file_type="youtube",
            file_size_bytes=len(yt_data.full_text.encode("utf-8")),
            total_pages=1,
            total_chunks=len(yt_data.chunks),
        )
        db.add(doc_record)

        snippets_dict_list = [
            {
                "text": s.text,
                "start": s.start,
                "duration": s.duration,
                "timestamp": s.timestamp,
            }
            for s in yt_data.snippets
        ]

        for idx, (chunk_item, emb) in enumerate(zip(yt_data.chunks, embeddings)):
            chunk_meta = dict(chunk_item.metadata)
            chunk_meta["document_id"] = str(doc_id)
            chunk_meta["user_id"] = str(user_id)
            if idx == 0:
                chunk_meta["snippets"] = snippets_dict_list

            chunk_record = DocumentChunk(
                document_id=doc_id,
                user_id=user_id,
                content=chunk_item.content,
                chunk_index=chunk_item.chunk_index,
                page_number=1,
                extra_metadata=chunk_meta,
                embedding=emb,
            )
            db.add(chunk_record)

        await db.commit()
        await db.refresh(doc_record)

        logger.info(
            f"Successfully ingested YouTube video '{yt_data.title}' (ID: {doc_id}) "
            f"for user {user_id} with {len(yt_data.chunks)} chunks."
        )
        return doc_record, yt_data

    @staticmethod
    async def get_youtube_video_details(
        db: AsyncSession,
        user_id: UUID,
        document_id: UUID,
    ) -> Optional[Dict[str, Any]]:
        """Retrieves YouTube video metadata and transcript snippets for interactive playback."""
        doc = await DocumentVectorStore.get_document_by_id(db, user_id, document_id)
        if not doc or doc.file_type != "youtube":
            return None

        stmt = (
            select(DocumentChunk)
            .where(
                DocumentChunk.document_id == document_id,
                DocumentChunk.user_id == user_id,
                DocumentChunk.chunk_index == 0,
            )
        )
        res = await db.execute(stmt)
        chunk = res.scalar_one_or_none()
        meta = (chunk.extra_metadata or {}) if chunk else {}

        return {
            "document": doc,
            "video_id": meta.get("video_id", ""),
            "url": meta.get("url", ""),
            "title": meta.get("title", doc.filename),
            "author_name": meta.get("author_name", "YouTube"),
            "thumbnail_url": meta.get("thumbnail_url", ""),
            "snippets": meta.get("snippets", []),
        }

    @staticmethod
    async def similarity_search(
        db: AsyncSession,
        user_id: UUID,
        query: str,
        limit: int = 6,
        document_id: Optional[UUID] = None,
        threshold: float = 0.0,
    ) -> List[RetrievedChunk]:
        """
        Executes hybrid search (pgvector cosine similarity + PostgreSQL full-text search
        combined via Reciprocal Rank Fusion) with strict multi-tenant isolation.
        Always filters by DocumentChunk.user_id == user_id and Document.status == 'ready'.
        """
        clean_query = query.strip()
        if not clean_query:
            return []

        # If document_id not specified, check if user has exactly one ready document
        if not document_id:
            user_docs = await DocumentVectorStore.get_user_documents(db, user_id, limit=2)
            ready_docs = [d for d in user_docs if getattr(d, "status", "ready") == "ready"]
            if len(ready_docs) == 1:
                document_id = ready_docs[0].id

        try:
            query_vector = await aget_embedding_vector(clean_query)
        except GeminiQuotaExceededError as qe:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "error_code": "GEMINI_QUOTA_EXCEEDED",
                    "message": "Google Gemini embedding token quota exceeded. Please wait a moment or check your Gemini API quota."
                }
            ) from qe

        candidate_limit = max(limit * 3, 15)

        # 1. Vector similarity search
        cosine_dist = DocumentChunk.embedding.cosine_distance(query_vector)
        vec_stmt = (
            select(
                DocumentChunk,
                cosine_dist.label("distance"),
                Document.filename,
            )
            .join(Document, Document.id == DocumentChunk.document_id)
            .where(
                DocumentChunk.user_id == user_id,
                Document.status == "ready",
            )
        )
        if document_id:
            vec_stmt = vec_stmt.where(DocumentChunk.document_id == document_id)
        vec_stmt = vec_stmt.order_by("distance").limit(candidate_limit)

        vec_res = await db.execute(vec_stmt)
        vec_rows = vec_res.all()

        # 2. Full-text keyword search (PostgreSQL tsvector / plainto_tsquery)
        fts_rows = []
        try:
            ts_query = func.plainto_tsquery("english", clean_query)
            ts_vector = func.to_tsvector("english", DocumentChunk.content)
            ts_rank = func.ts_rank_cd(ts_vector, ts_query)
            fts_stmt = (
                select(
                    DocumentChunk,
                    ts_rank.label("fts_score"),
                    Document.filename,
                )
                .join(Document, Document.id == DocumentChunk.document_id)
                .where(
                    DocumentChunk.user_id == user_id,
                    Document.status == "ready",
                    ts_vector.op("@@")(ts_query),
                )
            )
            if document_id:
                fts_stmt = fts_stmt.where(DocumentChunk.document_id == document_id)
            fts_stmt = fts_stmt.order_by(ts_rank.desc()).limit(candidate_limit)
            fts_res = await db.execute(fts_stmt)
            fts_rows = fts_res.all()
        except Exception as fts_err:
            # Gracefully degrade to pure vector search if FTS isn't supported (e.g. SQLite tests)
            logger.debug(f"FTS hybrid query skipped: {fts_err}")

        # 3. Reciprocal Rank Fusion (RRF) combining vector + keyword rankings
        rrf_k = 60
        fused: Dict[UUID, Dict[str, Any]] = {}

        for rank, (chunk, distance, filename) in enumerate(vec_rows, start=1):
            sim_score = max(0.0, 1.0 - float(distance))
            if sim_score < threshold:
                continue
            entry = fused.setdefault(
                chunk.id,
                {
                    "chunk": chunk,
                    "filename": filename or (chunk.extra_metadata or {}).get("filename", "Unknown Document"),
                    "sim_score": sim_score,
                    "rrf_score": 0.0,
                },
            )
            entry["rrf_score"] += 1.0 / (rrf_k + rank)

        for rank, (chunk, _fts_score, filename) in enumerate(fts_rows, start=1):
            entry = fused.setdefault(
                chunk.id,
                {
                    "chunk": chunk,
                    "filename": filename or (chunk.extra_metadata or {}).get("filename", "Unknown Document"),
                    "sim_score": max(threshold, 0.45),
                    "rrf_score": 0.0,
                },
            )
            # Boost RRF score for exact keyword matches
            entry["rrf_score"] += 1.0 / (rrf_k + rank)

        ranked_entries = sorted(
            fused.values(),
            key=lambda item: (item["rrf_score"], item["sim_score"]),
            reverse=True,
        )[:limit]

        retrieved: List[RetrievedChunk] = [
            RetrievedChunk(
                content=item["chunk"].content,
                chunk_index=item["chunk"].chunk_index,
                page_number=item["chunk"].page_number,
                document_id=item["chunk"].document_id,
                filename=item["filename"],
                similarity_score=item["sim_score"],
                metadata=item["chunk"].extra_metadata or {},
            )
            for item in ranked_entries
        ]

        # Check for overview/summary/context meta-questions
        overview_triggers = [
            "summarize",
            "summary",
            "overview",
            "context",
            "content",
            "what is this",
            "about this",
            "about the pdf",
            "about the document",
            "outline",
            "tell me about",
            "name",
            "explain this",
            "key points",
        ]
        q_lower = clean_query.lower()
        is_overview_request = any(t in q_lower for t in overview_triggers)

        # If overview request or if vector similarity produced no chunks, fetch introductory chunks
        if is_overview_request or len(retrieved) == 0:
            target_id = document_id
            if not target_id:
                latest_docs = await DocumentVectorStore.get_user_documents(db, user_id, limit=1)
                if latest_docs:
                    target_id = latest_docs[0].id

            if target_id:
                intro_limit = max(limit, 8) if is_overview_request else limit
                intro_stmt = (
                    select(DocumentChunk, Document.filename)
                    .join(Document, Document.id == DocumentChunk.document_id)
                    .where(
                        DocumentChunk.user_id == user_id,
                        DocumentChunk.document_id == target_id,
                    )
                    .order_by(DocumentChunk.chunk_index)
                    .limit(intro_limit)
                )
                intro_res = await db.execute(intro_stmt)
                intro_rows = intro_res.all()

                for chunk, filename in intro_rows:
                    if not any(r.content == chunk.content for r in retrieved):
                        retrieved.append(
                            RetrievedChunk(
                                content=chunk.content,
                                chunk_index=chunk.chunk_index,
                                page_number=chunk.page_number,
                                document_id=chunk.document_id,
                                filename=filename or (chunk.extra_metadata or {}).get("filename", "Document"),
                                similarity_score=0.88,
                                metadata=chunk.extra_metadata or {},
                            )
                        )

        # Guarantee strict scoping: if document_id was requested, NEVER return chunks from other documents
        if document_id:
            retrieved = [c for c in retrieved if str(c.document_id) == str(document_id)]

        return retrieved


    @staticmethod
    async def get_user_documents(
        db: AsyncSession,
        user_id: UUID,
        limit: int = 100,
        offset: int = 0,
    ) -> List[Document]:
        """Fetches list of all ingested documents owned by user."""
        stmt = (
            select(Document)
            .where(Document.user_id == user_id)
            .order_by(Document.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await db.execute(stmt)
        return list(result.scalars().all())

    @staticmethod
    async def get_document_by_id(
        db: AsyncSession,
        user_id: UUID,
        document_id: UUID,
    ) -> Optional[Document]:
        """Fetches document metadata ensuring strict ownership."""
        stmt = select(Document).where(
            Document.id == document_id,
            Document.user_id == user_id,
        )
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    @staticmethod
    async def get_uploaded_documents_with_stats(
        db: AsyncSession,
        user_id: UUID,
        file_type: Optional[str] = None,
        search: Optional[str] = None,
        limit: int = 100,
        offset: int = 0,
    ) -> tuple[List[Document], Dict[str, int]]:
        """Fetch uploaded PDF/DOCX documents owned by user along with aggregate counts."""
        base_filter = [
            Document.user_id == user_id,
            Document.file_type.in_(["pdf", "docx"]),
        ]

        # Aggregate counts across all user's PDF/DOCX uploads
        stats_stmt = select(
            func.count(Document.id),
            func.count(Document.id).filter(Document.file_type == "pdf"),
            func.count(Document.id).filter(Document.file_type == "docx"),
            func.coalesce(func.sum(Document.file_size_bytes), 0),
        ).where(*base_filter)
        stats_res = await db.execute(stats_stmt)
        total_count, pdf_count, docx_count, total_size_bytes = stats_res.one()

        list_filters = list(base_filter)
        if file_type in ("pdf", "docx"):
            list_filters.append(Document.file_type == file_type)
        if search and search.strip():
            list_filters.append(Document.filename.ilike(f"%{search.strip()}%"))

        docs_stmt = (
            select(Document)
            .where(*list_filters)
            .order_by(Document.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        docs_res = await db.execute(docs_stmt)
        docs = list(docs_res.scalars().all())

        stats = {
            "total_count": int(total_count or 0),
            "pdf_count": int(pdf_count or 0),
            "docx_count": int(docx_count or 0),
            "total_size_bytes": int(total_size_bytes or 0),
        }
        return docs, stats

    @staticmethod
    async def get_document_chunks(
        db: AsyncSession,
        user_id: UUID,
        document_id: UUID,
        limit: int = 200,
    ) -> List[DocumentChunk]:
        """Fetch ordered chunks for a specific document owned by user."""
        stmt = (
            select(DocumentChunk)
            .where(
                DocumentChunk.user_id == user_id,
                DocumentChunk.document_id == document_id,
            )
            .order_by(DocumentChunk.chunk_index.asc())
            .limit(limit)
        )
        result = await db.execute(stmt)
        return list(result.scalars().all())

    @staticmethod
    async def delete_document(
        db: AsyncSession,
        user_id: UUID,
        document_id: UUID,
    ) -> bool:
        """Deletes a document, its Cloudinary asset (if any), and cascades deletion of pgvector chunks."""
        doc = await DocumentVectorStore.get_document_by_id(db, user_id, document_id)
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Document not found or access denied.",
            )

        if doc.storage_provider == "cloudinary" and doc.storage_public_id:
            await delete_document_from_cloudinary(doc.storage_public_id)

        await db.delete(doc)
        await db.commit()
        logger.info(f"Deleted document {document_id} and associated chunks for user {user_id}.")
        return True
