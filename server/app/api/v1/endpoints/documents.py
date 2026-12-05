import uuid
import logging
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, UploadFile, File, Form, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.dependencies.auth import get_current_user
from app.models.auth import User
from app.schemas.document import (
    DocumentResponse,
    DocumentListResponse,
    UploadedDocumentsResponse,
    DocumentChunkResponse,
    DocumentViewResponse,
    DocumentQueryRequest,
    DocumentQueryResponse,
    YouTubeIngestRequest,
    YouTubeDocumentResponse,
    YouTubeSnippetResponse,
)
from app.ai.rag.vector_store import DocumentVectorStore
from app.ai.rag.rag_agent import run_agentic_rag
from app.ai.rag.loaders import load_document
from app.ai.guardrails.document_guardrails import scan_document_sensitive_data
from app.ai.core.embedding import (
    active_embedding_api_key_var,
    active_embedding_provider_var,
    active_embedding_model_var,
)
from app.services.storage_service import (
    upload_document_to_cloudinary,
    generate_cloudinary_signed_url,
    is_cloudinary_configured,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="", tags=["Documents & RAG"])

ALLOWED_EXTENSIONS = {".pdf", ".docx"}
MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024  # 50 MB max



@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_202_ACCEPTED)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    confirm_sensitive: bool = Form(False),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Upload and asynchronously ingest a document (PDF or DOCX) into the vector database.
    - Deduplicates by SHA-256 hash per user.
    - Parses document once in-memory and scans for sensitive PII/secrets.
    - If sensitive data is found and confirm_sensitive is False, returns HTTP 409 without persisting anything.
    - Optionally stores raw file in Cloudinary (authenticated access) when configured.
    - Runs chunking & pgvector embedding in a background task and returns HTTP 202 with status='processing'.
    """
    filename = file.filename or "uploaded_document"
    ext = "." + filename.split(".")[-1].lower() if "." in filename else ""

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Only PDF (.pdf) and Word (.docx) files are supported.",
        )

    try:
        content_bytes = await file.read()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to read uploaded file: {str(e)}",
        )

    if len(content_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    if len(content_bytes) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {MAX_FILE_SIZE_BYTES // (1024 * 1024)} MB.",
        )

    # Deduplication check before parsing/embedding
    file_hash = DocumentVectorStore.compute_file_hash(content_bytes)
    existing_doc = await DocumentVectorStore.find_duplicate_document(
        db=db,
        user_id=current_user.id,
        file_hash=file_hash,
    )
    if existing_doc:
        return existing_doc

    # Parse once and run sensitive data guardrails
    try:
        items = load_document(filename, content_bytes)
    except Exception as parse_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not parse document '{filename}': {str(parse_err)}",
        )

    if not items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Document '{filename}' contains no readable content.",
        )

    try:
        pages_to_scan = [{"text": it.content, "page": it.page_number} for it in items]
        has_sensitive, findings = scan_document_sensitive_data(pages_to_scan)

        if has_sensitive and not confirm_sensitive:
            logger.warning(
                f"Sensitive data detected in '{filename}' for user {current_user.id}: {len(findings)} categories flagged."
            )
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "error_code": "SENSITIVE_DATA_DETECTED",
                    "message": "Sensitive data detected by Nexora Safety Guardrails. Confirmation required to proceed.",
                    "filename": filename,
                    "findings": findings,
                },
            )
    except HTTPException:
        raise
    except Exception as scan_err:
        logger.warning(f"Guardrails scan encountered an issue for '{filename}': {scan_err}")

    doc_id = uuid.uuid4()
    file_type = "pdf" if ext == ".pdf" else "docx"
    total_pages = max(item.page_number for item in items) if items else 1

    storage_provider = None
    storage_public_id = None
    storage_url = None

    if is_cloudinary_configured():
        try:
            asset = await upload_document_to_cloudinary(
                file_bytes=content_bytes,
                filename=filename,
                user_id=current_user.id,
                document_id=doc_id,
            )
            if asset:
                storage_provider = asset.provider
                storage_public_id = asset.public_id
                storage_url = asset.secure_url
        except Exception as storage_err:
            logger.error(f"Cloudinary upload error for '{filename}': {storage_err}")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Failed to store document in Cloudinary. Please try again.",
            )

    doc_record = await DocumentVectorStore.create_pending_document(
        db=db,
        user_id=current_user.id,
        doc_id=doc_id,
        filename=filename,
        file_type=file_type,
        file_size_bytes=len(content_bytes),
        total_pages=total_pages,
        file_hash=file_hash,
        storage_provider=storage_provider,
        storage_public_id=storage_public_id,
        storage_url=storage_url,
    )

    background_tasks.add_task(
        DocumentVectorStore.process_document_background,
        doc_id=doc_id,
        user_id=current_user.id,
        filename=filename,
        items=items,
        embedding_api_key=active_embedding_api_key_var.get(),
        embedding_provider=active_embedding_provider_var.get(),
        embedding_model=active_embedding_model_var.get(),
    )

    return doc_record


@router.post("/youtube", response_model=YouTubeDocumentResponse, status_code=status.HTTP_201_CREATED)
async def ingest_youtube_video(
    payload: YouTubeIngestRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Ingest a YouTube video transcript into pgvector RAG:
    - Fetches video metadata and caption transcript snippets.
    - Chunks transcript with start/end timestamps and URLs.
    - Generates 768-dim embeddings and stores in pgvector.
    - Returns full snippet list with timestamps for interactive playback.
    """
    try:
        doc, yt_data = await DocumentVectorStore.ingest_youtube_video(
            db=db,
            user_id=current_user.id,
            url=payload.url,
        )

        snippets_resp = [
            YouTubeSnippetResponse(
                text=s.text,
                start=s.start,
                duration=s.duration,
                timestamp=s.timestamp,
            )
            for s in yt_data.snippets
        ]

        return YouTubeDocumentResponse(
            id=doc.id,
            filename=doc.filename,
            file_type=doc.file_type,
            file_size_bytes=doc.file_size_bytes,
            total_pages=doc.total_pages,
            total_chunks=doc.total_chunks,
            created_at=doc.created_at,
            video_id=yt_data.video_id,
            url=yt_data.url,
            title=yt_data.title,
            author_name=yt_data.author_name,
            thumbnail_url=yt_data.thumbnail_url,
            snippets=snippets_resp,
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Unexpected error ingesting YouTube video '{payload.url}': {e}")
        if "gemini" in str(e).lower() and ("quota" in str(e).lower() or "429" in str(e).lower() or "resource_exhausted" in str(e).lower()):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "error_code": "GEMINI_QUOTA_EXCEEDED",
                    "message": "Google Gemini embedding token quota exceeded. Please wait a moment or check your Gemini API quota."
                }
            )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to process and index YouTube video: {str(e)}",
        )


@router.get("", response_model=DocumentListResponse)
async def list_documents(
    limit: int = 50,
    offset: int = 0,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List all ingested documents belonging to the authenticated user."""
    docs = await DocumentVectorStore.get_user_documents(
        db=db,
        user_id=current_user.id,
        limit=limit,
        offset=offset,
    )
    return DocumentListResponse(documents=docs)


@router.get("/uploads", response_model=UploadedDocumentsResponse)
async def list_uploaded_documents(
    file_type: Optional[str] = Query(None, description="Filter by 'pdf' or 'docx'"),
    search: Optional[str] = Query(None, description="Search by filename"),
    limit: int = Query(100, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List all uploaded PDF and DOCX documents with aggregate upload counts and total size."""
    normalized_type = file_type.lower().strip() if file_type else None
    if normalized_type and normalized_type not in ("pdf", "docx"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file_type filter. Allowed values are 'pdf' or 'docx'.",
        )

    docs, stats = await DocumentVectorStore.get_uploaded_documents_with_stats(
        db=db,
        user_id=current_user.id,
        file_type=normalized_type,
        search=search,
        limit=limit,
        offset=offset,
    )
    return UploadedDocumentsResponse(
        total_count=stats["total_count"],
        pdf_count=stats["pdf_count"],
        docx_count=stats["docx_count"],
        total_size_bytes=stats["total_size_bytes"],
        documents=docs,
    )


@router.get("/{document_id}/view", response_model=DocumentViewResponse)
async def view_document(
    document_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve document details, signed Cloudinary view URL (if stored), and ordered text chunks."""
    doc = await DocumentVectorStore.get_document_by_id(
        db=db,
        user_id=current_user.id,
        document_id=document_id,
    )
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found or access denied.",
        )

    view_url = None
    if doc.storage_provider == "cloudinary" and doc.storage_public_id:
        view_url = generate_cloudinary_signed_url(doc.storage_public_id, expires_in_seconds=600)

    chunks = await DocumentVectorStore.get_document_chunks(
        db=db,
        user_id=current_user.id,
        document_id=document_id,
    )
    chunk_responses = [
        DocumentChunkResponse(
            id=c.id,
            document_id=c.document_id,
            chunk_index=c.chunk_index,
            page_number=c.page_number,
            content=c.content,
            metadata=c.extra_metadata,
        )
        for c in chunks
    ]

    return DocumentViewResponse(
        document=doc,
        view_url=view_url,
        chunks=chunk_responses,
    )


@router.get("/{document_id}", response_model=DocumentResponse)
async def get_document(
    document_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve metadata of a specific uploaded document owned by the user."""
    doc = await DocumentVectorStore.get_document_by_id(
        db=db,
        user_id=current_user.id,
        document_id=document_id,
    )
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found or access denied.",
        )
    return doc


@router.get("/{document_id}/youtube", response_model=YouTubeDocumentResponse)
async def get_youtube_document(
    document_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve detailed metadata and all transcript snippets for an indexed YouTube video."""
    details = await DocumentVectorStore.get_youtube_video_details(
        db=db,
        user_id=current_user.id,
        document_id=document_id,
    )
    if not details:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="YouTube video document not found or access denied.",
        )

    doc = details["document"]
    raw_snippets = details.get("snippets", [])
    snippets_resp = [
        YouTubeSnippetResponse(
            text=s.get("text", ""),
            start=float(s.get("start", 0.0)),
            duration=float(s.get("duration", 0.0)),
            timestamp=s.get("timestamp", "00:00"),
        )
        for s in raw_snippets
    ]

    return YouTubeDocumentResponse(
        id=doc.id,
        filename=doc.filename,
        file_type=doc.file_type,
        file_size_bytes=doc.file_size_bytes,
        total_pages=doc.total_pages,
        total_chunks=doc.total_chunks,
        created_at=doc.created_at,
        video_id=details.get("video_id", ""),
        url=details.get("url", ""),
        title=details.get("title", doc.filename),
        author_name=details.get("author_name", "YouTube"),
        thumbnail_url=details.get("thumbnail_url", ""),
        snippets=snippets_resp,
    )


@router.get("/{document_id}/download")
async def get_document_download_url(
    document_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Generate a short-lived signed download URL for a document stored in Cloudinary."""
    doc = await DocumentVectorStore.get_document_by_id(
        db=db,
        user_id=current_user.id,
        document_id=document_id,
    )
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found or access denied.",
        )
    if doc.storage_provider != "cloudinary" or not doc.storage_public_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Original file is not stored in cloud object storage.",
        )

    signed_url = generate_cloudinary_signed_url(doc.storage_public_id)
    if not signed_url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Cloudinary storage is not configured.",
        )
    return {"download_url": signed_url}


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    document_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Delete a document and permanently remove all its vector embeddings and chunks."""
    await DocumentVectorStore.delete_document(
        db=db,
        user_id=current_user.id,
        document_id=document_id,
    )
    return None


@router.post("/query", response_model=DocumentQueryResponse)
async def query_documents(
    payload: DocumentQueryRequest,
    current_user: User = Depends(get_current_user),
):
    """
    Directly query user documents using the Agentic RAG engine.
    - Evaluates retrieval sufficiency.
    - Re-retrieves with refined query if needed.
    - Generates grounded response with citations.
    """
    doc_id_str = str(payload.document_id) if payload.document_id else None
    try:
        result = await run_agentic_rag(
            query=payload.query,
            user_id=str(current_user.id),
            document_id=doc_id_str,
        )
    except HTTPException:
        raise
    except Exception as e:
        if "gemini" in str(e).lower() and ("quota" in str(e).lower() or "429" in str(e).lower() or "resource_exhausted" in str(e).lower()):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "error_code": "GEMINI_QUOTA_EXCEEDED",
                    "message": "Google Gemini embedding token quota exceeded. Please wait a moment or check your Gemini API quota."
                }
            )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error executing document query: {str(e)}",
        )

    return DocumentQueryResponse(
        query=payload.query,
        answer=result.get("answer", ""),
        is_grounded=result.get("is_grounded", False),
        sources=result.get("sources", []),
    )
