"use client"

import React, { useState, useEffect, useRef, useCallback } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  FileText,
  UploadCloud,
  Trash2,
  Eye,
  Download,
  Search,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Menu,
  X,
  Cloud,
  HardDrive,
  FileType,
  Layers,
  ExternalLink,
} from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/providers/auth-provider"
import { useAppearance } from "@/components/providers/theme-provider"
import { ChatSidebar } from "@/components/chat/chat-sidebar"
import { GuardrailsDialog } from "@/components/chat/guardrails-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

import { ConversationSession, ApiConversation } from "@/types/chat"
import { UserDocument, DocumentViewResponse } from "@/types/document"
import { fetchConversationsApi, deleteConversationApi } from "@/lib/api/chat"
import {
  fetchUploadedDocumentsApi,
  fetchDocumentViewApi,
  fetchDocumentByIdApi,
  uploadDocumentApi,
  deleteDocumentApi,
  validateDocumentFile,
  SensitiveDataFinding,
  SensitiveDataError,
} from "@/lib/api/documents"
import { isGeminiQuotaError, showGeminiQuotaToast } from "@/lib/gemini-quota"

function formatBytes(bytes: number): string {
  if (!bytes || bytes === 0) return "0 B"
  const k = 1024
  const sizes = ["B", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}

function mapApiToSession(apiConv: ApiConversation): ConversationSession {
  return {
    id: apiConv.id,
    title: apiConv.title,
    updatedAt: new Date(apiConv.updated_at).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
    preview: "Chat session",
    model: apiConv.model || "groq",
    category: "Today",
    isPinned: apiConv.is_pinned,
    isArchived: apiConv.is_archived,
  }
}

export default function UploadedDocumentsPage() {
  const router = useRouter()
  const { user, isLoading: isAuthLoading } = useAuth()
  const { accentConfig } = useAppearance()

  // Sidebar state
  const [conversations, setConversations] = useState<ConversationSession[]>([])
  const [isSidebarLoading, setIsSidebarLoading] = useState(true)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)

  // Documents state
  const [documents, setDocuments] = useState<UserDocument[]>([])
  const [stats, setStats] = useState({
    total_count: 0,
    pdf_count: 0,
    docx_count: 0,
    total_size_bytes: 0,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [fileFilter, setFileFilter] = useState<"all" | "pdf" | "docx">("all")
  const [searchQuery, setSearchQuery] = useState("")

  // Upload state
  const [isUploading, setIsUploading] = useState(false)
  const [sensitivePrompt, setSensitivePrompt] = useState<{
    file: File
    findings: SensitiveDataFinding[]
  } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // View modal state
  const [viewingDoc, setViewingDoc] = useState<DocumentViewResponse | null>(null)
  const [isViewLoading, setIsViewLoading] = useState(false)
  const [viewModalOpen, setViewModalOpen] = useState(false)

  // Delete state
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<UserDocument | null>(null)

  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.replace("/?auth=signin")
    }
  }, [user, isAuthLoading, router])

  // Load sidebar conversations
  useEffect(() => {
    if (!user) return
    let mounted = true
    setIsSidebarLoading(true)
    fetchConversationsApi()
      .then((list) => {
        if (mounted) setConversations(list.map(mapApiToSession))
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setIsSidebarLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [user])

  const loadDocuments = useCallback(async () => {
    if (!user) return
    setIsLoading(true)
    try {
      const data = await fetchUploadedDocumentsApi({
        fileType: fileFilter === "all" ? undefined : fileFilter,
        search: searchQuery.trim() || undefined,
      })
      setDocuments(data.documents)
      setStats({
        total_count: data.total_count,
        pdf_count: data.pdf_count,
        docx_count: data.docx_count,
        total_size_bytes: data.total_size_bytes,
      })
    } catch (err) {
      console.error("Failed to fetch uploaded documents:", err)
      toast.error("Failed to load uploaded documents.")
    } finally {
      setIsLoading(false)
    }
  }, [user, fileFilter, searchQuery])

  useEffect(() => {
    if (!user) return
    const timer = setTimeout(() => {
      loadDocuments()
    }, 150)
    return () => clearTimeout(timer)
  }, [user, loadDocuments])

  // Poll processing documents
  useEffect(() => {
    const processingDocs = documents.filter((d) => d.status === "processing")
    if (processingDocs.length === 0) return

    const timer = setInterval(async () => {
      try {
        const updatedList = await Promise.all(
          processingDocs.map((d) => fetchDocumentByIdApi(d.id).catch(() => d))
        )
        const byId = new Map(updatedList.map((d) => [d.id, d]))
        setDocuments((prev) => prev.map((d) => byId.get(d.id) ?? d))
      } catch {
        // Ignore transient polling errors
      }
    }, 2500)

    return () => clearInterval(timer)
  }, [documents])

  const handleFileUpload = async (file: File, confirmSensitive: boolean = false) => {
    const validation = validateDocumentFile(file)
    if (!validation.isValid) {
      toast.error(validation.error || "Invalid file")
      return
    }

    setIsUploading(true)
    try {
      const doc = await uploadDocumentApi(file, confirmSensitive)
      toast.success(
        doc.status === "processing"
          ? `"${file.name}" uploaded. Indexing in background...`
          : `"${file.name}" uploaded and indexed.`
      )
      await loadDocuments()
    } catch (err: any) {
      if (err instanceof SensitiveDataError) {
        setSensitivePrompt({
          file,
          findings: err.payload.findings,
        })
        return
      }
      if (isGeminiQuotaError(err)) {
        showGeminiQuotaToast()
        return
      }
      const detail = err.response?.data?.detail || err.message || "Failed to upload document."
      toast.error(typeof detail === "object" ? detail.message || JSON.stringify(detail) : detail)
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }
  }

  const handleViewDocument = async (doc: UserDocument) => {
    setViewModalOpen(true)
    setIsViewLoading(true)
    setViewingDoc(null)
    try {
      const data = await fetchDocumentViewApi(doc.id)
      setViewingDoc(data)
    } catch (err) {
      console.error("Failed to view document:", err)
      toast.error("Failed to load document preview.")
      setViewModalOpen(false)
    } finally {
      setIsViewLoading(false)
    }
  }

  const handleDeleteConfirmed = async (doc: UserDocument) => {
    if (deletingId) return
    setDeletingId(doc.id)
    try {
      await deleteDocumentApi(doc.id)
      setConfirmDeleteDoc(null)
      if (viewingDoc?.document.id === doc.id) {
        setViewModalOpen(false)
        setViewingDoc(null)
      }
      toast.success(
        doc.storage_provider === "cloudinary"
          ? `Deleted "${doc.filename}" from database and Cloudinary.`
          : `Deleted "${doc.filename}".`
      )
      await loadDocuments()
    } catch (err) {
      console.error("Failed to delete document:", err)
      toast.error("Failed to delete document. Please try again.")
    } finally {
      setDeletingId(null)
    }
  }

  const handleDeleteConversation = async (id: string) => {
    try {
      await deleteConversationApi(id)
      setConversations((prev) => prev.filter((c) => c.id !== id))
    } catch {
      toast.error("Failed to delete conversation")
    }
  }

  if (isAuthLoading || !user) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 dark:bg-[#05070B]">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50 dark:bg-[#05070B] text-slate-900 dark:text-slate-100">
      <ChatSidebar
        conversations={conversations}
        activeId=""
        onSelectConversation={() => router.push("/chat")}
        onNewChat={() => router.push("/chat")}
        onDeleteConversation={handleDeleteConversation}
        onOpenSettings={() => router.push("/chat")}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((p) => !p)}
        isLoading={isSidebarLoading}
      />

      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Top Header */}
        <header className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#05070B]/80 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="md:hidden h-9 w-9 rounded-xl"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>

            <Link
              href="/chat"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Back to Chat</span>
            </Link>

            <div className="h-4 w-px bg-slate-200 dark:bg-white/10 hidden sm:block" />

            <div className="flex items-center gap-2 min-w-0">
              <FileText className={cn("h-5 w-5 shrink-0", accentConfig.activeText)} />
              <h1 className="text-base sm:text-lg font-bold truncate">Uploaded Documents</h1>
              <Badge variant="secondary" className="text-[11px] font-mono">
                {stats.total_count}
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleFileUpload(file)
              }}
            />
            <Button
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className={cn(
                "h-9 px-3.5 rounded-xl text-xs font-semibold text-white border-0 shadow-sm cursor-pointer",
                accentConfig.gradient,
                accentConfig.hoverGradient
              )}
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <UploadCloud className="h-4 w-4 mr-1.5" />
                  Upload PDF / DOCX
                </>
              )}
            </Button>
          </div>
        </header>

        {/* Main Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* Summary Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Total Documents</span>
                <Layers className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-2xl font-bold">{stats.total_count}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>PDF Files</span>
                <FileType className="h-4 w-4 text-rose-500" />
              </div>
              <p className="mt-2 text-2xl font-bold">{stats.pdf_count}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Word (DOCX)</span>
                <FileText className="h-4 w-4 text-blue-500" />
              </div>
              <p className="mt-2 text-2xl font-bold">{stats.docx_count}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Total Size</span>
                <HardDrive className="h-4 w-4 text-emerald-500" />
              </div>
              <p className="mt-2 text-2xl font-bold">{formatBytes(stats.total_size_bytes)}</p>
            </div>
          </div>

          {/* Filters & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 rounded-xl bg-slate-200/60 dark:bg-white/[0.04] p-1 border border-slate-200 dark:border-white/10 w-fit">
              {(["all", "pdf", "docx"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setFileFilter(tab)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-semibold uppercase transition-all cursor-pointer",
                    fileFilter === tab
                      ? "bg-white dark:bg-white/10 text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                  )}
                >
                  {tab === "all" ? `All (${stats.total_count})` : `${tab} (${tab === "pdf" ? stats.pdf_count : stats.docx_count})`}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search uploaded files..."
                className="h-9 pl-9 text-xs bg-white dark:bg-white/[0.03] border-slate-200 dark:border-white/10"
              />
            </div>
          </div>

          {/* Documents List */}
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
              <Loader2 className="h-7 w-7 animate-spin mb-2" />
              <p className="text-xs">Loading your uploaded documents...</p>
            </div>
          ) : documents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-white/50 dark:bg-white/[0.02] p-12 text-center">
              <FileText className="h-10 w-10 mx-auto text-slate-400 mb-3" />
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No uploaded documents found
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
                Upload a PDF or DOCX file to index it for RAG and manage it here.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-xl text-xs cursor-pointer"
              >
                <UploadCloud className="h-3.5 w-3.5 mr-1.5" />
                Upload Document
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {documents.map((doc) => {
                const isPdf = doc.file_type.toLowerCase() === "pdf"
                const isCloud = doc.storage_provider === "cloudinary"
                return (
                  <div
                    key={doc.id}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-4 hover:border-slate-300 dark:hover:border-white/20 transition-all shadow-sm"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={cn(
                              "h-9 w-9 rounded-xl flex items-center justify-center shrink-0 border",
                              isPdf
                                ? "bg-rose-500/10 border-rose-500/20 text-rose-500"
                                : "bg-blue-500/10 border-blue-500/20 text-blue-500"
                            )}
                          >
                            <FileText className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate" title={doc.filename}>
                              {doc.filename}
                            </p>
                            <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="uppercase font-mono font-semibold">
                                {doc.file_type}
                              </span>
                              <span>•</span>
                              <span>{formatBytes(doc.file_size_bytes)}</span>
                              <span>•</span>
                              <span>{doc.total_pages} pg</span>
                            </div>
                          </div>
                        </div>

                        {doc.status === "processing" ? (
                          <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 text-[10px]">
                            <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                            Indexing
                          </Badge>
                        ) : doc.status === "failed" ? (
                          <Badge className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20 text-[10px]">
                            <AlertCircle className="h-3 w-3 mr-1" />
                            Failed
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[10px]">
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            Ready
                          </Badge>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{doc.total_chunks} chunks</span>
                        <span>•</span>
                        <span>{new Date(doc.created_at).toLocaleDateString()}</span>
                        {isCloud && (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400">
                              <Cloud className="h-3 w-3" />
                              Cloudinary
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-white/5 flex items-center justify-between gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleViewDocument(doc)}
                        className="flex-1 h-8 rounded-xl text-xs cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5 mr-1.5" />
                        View
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmDeleteDoc(doc)}
                        disabled={deletingId === doc.id}
                        className="h-8 px-2.5 rounded-xl text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 hover:text-rose-600 cursor-pointer"
                        title="Delete document and Cloudinary file"
                      >
                        {deletingId === doc.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </main>

      {/* Document Viewer Modal */}
      {viewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F17] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-white/10">
              <div className="min-w-0">
                <h2 className="text-sm font-bold truncate">
                  {viewingDoc?.document.filename || "Loading document..."}
                </h2>
                {viewingDoc && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {viewingDoc.document.file_type.toUpperCase()} •{" "}
                    {formatBytes(viewingDoc.document.file_size_bytes)} •{" "}
                    {viewingDoc.document.total_pages} pages • {viewingDoc.chunks.length} chunks
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {viewingDoc?.view_url && (
                  <a
                    href={viewingDoc.view_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 hover:bg-sky-500/20 transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Open / Download</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setViewModalOpen(false)}
                  className="h-8 w-8 rounded-xl"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {isViewLoading ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                  <Loader2 className="h-6 w-6 animate-spin mb-2" />
                  <p className="text-xs">Loading document content...</p>
                </div>
              ) : viewingDoc && viewingDoc.chunks.length > 0 ? (
                viewingDoc.chunks.map((chunk) => (
                  <div
                    key={chunk.id}
                    className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02] p-3.5"
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1.5">
                      <span>Chunk #{chunk.chunk_index + 1}</span>
                      {chunk.page_number != null && <span>Page {chunk.page_number}</span>}
                    </div>
                    <p className="text-xs leading-relaxed whitespace-pre-wrap text-slate-700 dark:text-slate-300">
                      {chunk.content}
                    </p>
                  </div>
                ))
              ) : (
                <div className="text-center py-12 text-xs text-slate-500">
                  No extracted text chunks available yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F17] p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold">Delete Document?</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  This will permanently delete{" "}
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {confirmDeleteDoc.filename}
                  </span>{" "}
                  and its vector embeddings
                  {confirmDeleteDoc.storage_provider === "cloudinary"
                    ? " as well as the stored file in Cloudinary."
                    : "."}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmDeleteDoc(null)}
                disabled={deletingId === confirmDeleteDoc.id}
                className="rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                variant="default"
                size="sm"
                onClick={() => handleDeleteConfirmed(confirmDeleteDoc)}
                disabled={deletingId === confirmDeleteDoc.id}
                className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs cursor-pointer"
              >
                {deletingId === confirmDeleteDoc.id ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  "Delete Permanently"
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Guardrails Sensitive Data Prompt */}
      {sensitivePrompt && (
        <GuardrailsDialog
          isOpen={true}
          filename={sensitivePrompt.file.name}
          findings={sensitivePrompt.findings}
          onCancel={() => {
            setSensitivePrompt(null)
            if (fileInputRef.current) fileInputRef.current.value = ""
          }}
          onProceed={async () => {
            const file = sensitivePrompt.file
            setSensitivePrompt(null)
            await handleFileUpload(file, true)
          }}
        />
      )}
    </div>
  )
}
