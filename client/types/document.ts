export type DocumentStatus = "processing" | "ready" | "failed";

export interface UserDocument {
  id: string;
  filename: string;
  file_type: string;
  file_size_bytes: number;
  total_pages: number;
  total_chunks: number;
  status?: DocumentStatus;
  error_message?: string | null;
  storage_provider?: string | null;
  storage_url?: string | null;
  created_at: string;
}

export interface DocumentListResponse {
  documents: UserDocument[];
}

export interface UploadedDocumentsResponse {
  total_count: number;
  pdf_count: number;
  docx_count: number;
  total_size_bytes: number;
  documents: UserDocument[];
}

export interface DocumentChunkItem {
  id: string;
  document_id: string;
  chunk_index: number;
  page_number?: number | null;
  content: string;
  metadata?: Record<string, unknown> | null;
}

export interface DocumentViewResponse {
  document: UserDocument;
  view_url?: string | null;
  chunks: DocumentChunkItem[];
}

export interface DocumentSourceItem {
  filename: string;
  page_number?: number;
  chunk_index?: number;
  similarity_score?: number;
}

export interface DocumentQueryRequest {
  query: string;
  document_id?: string;
}

export interface DocumentQueryResponse {
  query: string;
  answer: string;
  is_grounded: boolean;
  sources: DocumentSourceItem[];
}

export interface YouTubeSnippet {
  text: string;
  start: number;
  duration: number;
  timestamp: string;
}

export interface YouTubeDocumentResponse extends UserDocument {
  video_id: string;
  url: string;
  title: string;
  author_name: string;
  thumbnail_url: string;
  snippets: YouTubeSnippet[];
}

export interface YouTubeIngestRequest {
  url: string;
}

