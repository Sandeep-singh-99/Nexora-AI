"use client"

import React, { useRef, useEffect, useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip } from "@/components/ui/tooltip"
import {
  ArrowUp,
  Paperclip,
  Mic,
  Square,
  Globe,
  Code2,
  FileText,
  Loader2,
  X,
  CheckCircle2,
  AlertCircle,
  Database,
  Tv,
} from "lucide-react"
import {
  uploadDocumentApi,
  validateDocumentFile,
  MAX_DOCUMENT_SIZE_BYTES,
  SensitiveDataFinding,
  SensitiveDataError,
} from "@/lib/api/documents"
import { GuardrailsDialog } from "./guardrails-dialog"
import { UserDocument } from "@/types/document"
import { useAppearance } from "@/components/providers/theme-provider"
import { cn } from "@/lib/utils"

interface AttachedFileState {
  file: File
  status: "validating" | "uploading" | "ready" | "error"
  error?: string
  docRecord?: UserDocument
}

interface ChatInputProps {
  input: string
  setInput: (val: string) => void
  onSubmit: (customPrompt?: string) => void
  isLoading?: boolean
  onStop?: () => void
  onOpenDocuments?: () => void
  documentCount?: number
  onDocumentAttached?: (doc: UserDocument) => void
  activeDocument?: UserDocument | null
  onClearActiveDocument?: () => void
}

export function ChatInput({
  input,
  setInput,
  onSubmit,
  isLoading = false,
  onStop,
  onOpenDocuments,
  documentCount = 0,
  onDocumentAttached,
  activeDocument,
  onClearActiveDocument,
}: ChatInputProps) {
  const { accentConfig } = useAppearance()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [attachedFile, setAttachedFile] = useState<AttachedFileState | null>(null)
  const [sensitivePrompt, setSensitivePrompt] = useState<{
    file: File
    findings: SensitiveDataFinding[]
  } | null>(null)
  const [isUploadingSensitive, setIsUploadingSensitive] = useState(false)

  const isSubmittingLocalRef = useRef(false)
  const lastSubmitTimeRef = useRef(0)

  // Auto-grow textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto"
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`
    }
  }, [input])

  const isYouTubeInput = input.trim().startsWith("/youtube") || /youtube\.com|youtu\.be/.test(input)
  const showSlashMenu = input.startsWith("/") && !input.includes(" ") && "/youtube".startsWith(input.toLowerCase())

  const handleSafeSubmit = (customPrompt?: string) => {
    const now = Date.now()
    // Debounce rapid triggers (e.g. pressing Enter and clicking Submit immediately)
    if (now - lastSubmitTimeRef.current < 600) return
    if (isLoading || isSubmittingLocalRef.current) return

    const val = customPrompt !== undefined ? customPrompt : input
    if (!val.trim()) return

    lastSubmitTimeRef.current = now
    isSubmittingLocalRef.current = true
    setTimeout(() => {
      isSubmittingLocalRef.current = false
    }, 600)

    onSubmit(customPrompt)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab" && showSlashMenu) {
      e.preventDefault()
      setInput("/youtube ")
      return
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSafeSubmit()
    }
  }

  const processFileUpload = async (file: File, confirmSensitive: boolean = false) => {
    setAttachedFile({
      file,
      status: "uploading",
    })

    try {
      const doc = await uploadDocumentApi(file, confirmSensitive)
      setAttachedFile({
        file,
        status: "ready",
        docRecord: doc,
      })
      onDocumentAttached?.(doc)
    } catch (err: any) {
      if (err instanceof SensitiveDataError) {
        setSensitivePrompt({
          file,
          findings: err.payload.findings,
        })
        setAttachedFile(null)
        return
      }
      const msg = err.response?.data?.detail || err.message || "Failed to index document."
      setAttachedFile({
        file,
        status: "error",
        error: msg,
      })
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // 50 MB & extension validation
    const validation = validateDocumentFile(file)
    if (!validation.isValid) {
      setAttachedFile({
        file,
        status: "error",
        error: validation.error || "File must be a PDF or DOCX under 50 MB",
      })
      if (fileInputRef.current) fileInputRef.current.value = ""
      return
    }

    await processFileUpload(file, false)
  }

  const handleCancelSensitive = () => {
    setSensitivePrompt(null)
    setAttachedFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  const handleProceedSensitive = async () => {
    if (!sensitivePrompt) return
    const fileToUpload = sensitivePrompt.file
    setSensitivePrompt(null)
    setIsUploadingSensitive(true)
    try {
      await processFileUpload(fileToUpload, true)
    } finally {
      setIsUploadingSensitive(false)
    }
  }

  const removeAttachedFile = () => {
    setAttachedFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  return (
    <div className="relative w-full max-w-4xl mx-auto">
      {/* Scoped Active Document Focus Banner */}
      {activeDocument && (
        <div className="mb-2 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border border-emerald-500/30 bg-emerald-50/95 dark:bg-emerald-950/40 text-xs shadow-sm backdrop-blur-md animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 shrink-0">
              <FileText className="h-3 w-3" />
            </span>
            <span className="text-emerald-950 dark:text-white font-medium truncate max-w-[200px] sm:max-w-xs">
              {activeDocument.filename}
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 dark:bg-emerald-500/20 px-1.5 py-0.5 rounded border border-emerald-500/25">
              <CheckCircle2 className="h-2.5 w-2.5" /> Chat Scoped
            </span>
          </div>
          {onClearActiveDocument && (
            <button
              type="button"
              onClick={onClearActiveDocument}
              className="flex items-center gap-1 text-[11px] text-emerald-700/80 dark:text-slate-400 hover:text-emerald-950 dark:hover:text-white px-2 py-0.5 rounded-lg hover:bg-emerald-500/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
              title="Exit document focus"
            >
              <X className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Exit Scope</span>
            </button>
          )}
        </div>
      )}

      {/* Suggestion Chips when Scoped Document is Active */}
      {activeDocument && !input.trim() && (
        <div className="mb-2 flex items-center gap-1.5 overflow-x-auto py-0.5 text-xs">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono shrink-0 mr-1">Suggestions:</span>
          <button
            type="button"
            onClick={() => handleSafeSubmit("Summarize this document")}
            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white/90 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-emerald-500/40 hover:bg-emerald-500/10 transition-all text-xs shrink-0 cursor-pointer shadow-2xs"
          >
            📄 Summarize this document
          </button>
          <button
            type="button"
            onClick={() => handleSafeSubmit("What is the context of this PDF?")}
            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white/90 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-emerald-500/40 hover:bg-emerald-500/10 transition-all text-xs shrink-0 cursor-pointer shadow-2xs"
          >
            💡 What is the context of this PDF?
          </button>
          <button
            type="button"
            onClick={() => handleSafeSubmit("What are the key points and takeaways?")}
            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white/90 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-emerald-500/40 hover:bg-emerald-500/10 transition-all text-xs shrink-0 cursor-pointer shadow-2xs"
          >
            🔍 Key points & takeaways
          </button>
        </div>
      )}

      {/* Attached Document Status Chip */}
      {attachedFile && (
        <div className="mb-2 flex items-center gap-2 max-w-fit px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0D131D]/90 text-xs shadow-md backdrop-blur-md animate-in fade-in slide-in-from-bottom-2">
          {attachedFile.status === "uploading" && (
            <>
              <Loader2 className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400 animate-spin" />
              <span className="text-slate-700 dark:text-slate-300 truncate max-w-[200px]">
                {attachedFile.file.name}
              </span>
              <span className="text-emerald-600 dark:text-emerald-400 font-mono text-[11px]">Indexing (pgvector)...</span>
            </>
          )}

          {attachedFile.status === "ready" && (
            <>
              <FileText className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
              <span className="text-slate-800 dark:text-slate-200 font-medium truncate max-w-[220px]">
                {attachedFile.file.name}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                <CheckCircle2 className="h-2.5 w-2.5" /> Ready for RAG
              </span>
            </>
          )}

          {attachedFile.status === "error" && (
            <>
              <AlertCircle className="h-3.5 w-3.5 text-rose-500 dark:text-rose-400 shrink-0" />
              <span className="text-rose-600 dark:text-rose-300 font-medium truncate max-w-[280px]">
                {attachedFile.error}
              </span>
            </>
          )}

          <button
            type="button"
            onClick={removeAttachedFile}
            className="p-1 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors ml-1 cursor-pointer"
            aria-label="Remove attached document"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* YouTube Video Detection Banner */}
      {isYouTubeInput && !activeDocument && (
        <div className="mb-2 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border border-red-500/30 bg-red-50/95 dark:bg-red-950/40 text-xs shadow-sm backdrop-blur-md animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-red-500/15 dark:bg-red-500/20 text-red-500 dark:text-red-400 shrink-0">
              <Tv className="h-3 w-3" />
            </span>
            <span className="text-red-950 dark:text-white font-medium truncate">
              YouTube Mode: Transcribes video into RAG & interactive timestamp player
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] font-mono text-red-600 dark:text-red-300 bg-red-500/15 dark:bg-red-500/20 px-1.5 py-0.5 rounded border border-red-500/30 shrink-0">
            /youtube
          </span>
        </div>
      )}

      {/* Slash Commands Dropdown Popover */}
      {showSlashMenu && (
        <div className="absolute bottom-[calc(100%+8px)] left-0 mb-1 w-80 rounded-xl border border-slate-200 dark:border-white/15 bg-white/95 dark:bg-[#0D131D]/95 p-1.5 shadow-2xl backdrop-blur-xl animate-in fade-in slide-in-from-bottom-2 z-40">
          <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 px-2 py-1 flex items-center justify-between">
            <span>Slash Commands</span>
            <span className="text-[9px] bg-slate-100 dark:bg-white/10 px-1 py-0.5 rounded text-slate-600 dark:text-slate-300">Tab to complete</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setInput("/youtube ")
              textareaRef.current?.focus()
            }}
            className="w-full flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-left transition-colors cursor-pointer group"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-600/20 text-red-400 border border-red-500/30 shrink-0 group-hover:scale-105 transition-transform">
              <Tv className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-white font-mono flex items-center gap-1.5">
                <span>/youtube</span>
                <span className="text-slate-500 dark:text-slate-400 font-normal font-sans text-[11px]">&lt;URL&gt;</span>
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                Transcribe video, index into RAG & play on click
              </p>
            </div>
          </button>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          handleSafeSubmit()
        }}
        className="relative rounded-2xl border border-slate-200/90 dark:border-white/[0.1] bg-white/95 dark:bg-[#0D131D]/95 p-3 shadow-lg dark:shadow-2xl backdrop-blur-2xl transition-all focus-within:border-[var(--accent-border)] focus-within:ring-2 focus-within:ring-[var(--accent-tint)]"
      >
        {/* Hidden File Input for PDF/DOCX */}
        <input
          type="file"
          ref={fileInputRef}
          accept=".pdf,.docx"
          onChange={handleFileChange}
          hidden
        />

        <Textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            isYouTubeInput
              ? "Paste a YouTube link (e.g. /youtube https://www.youtube.com/watch?v=...) to transcribe & analyze..."
              : activeDocument
              ? `Ask anything about "${activeDocument.filename}" (AI answers only from this doc)...`
              : attachedFile?.status === "ready"
              ? `Ask questions about "${attachedFile.file.name}"...`
              : "Ask Nexora anything, type /youtube <URL>, or attach PDF/DOCX... (Shift+Enter for newline)"
          }
          rows={1}
          className="min-h-[44px] max-h-[200px] border-none bg-transparent px-2 text-sm text-slate-900 dark:text-[#F5F7FA] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus-visible:ring-0"
        />

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/5">
          {/* Quick tool / context badges */}
          <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 text-xs">
            <Tooltip content="Attach PDF or Word document (Max 50 MB)">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading || attachedFile?.status === "uploading"}
                className={cn(
                  "p-1.5 rounded-lg transition-colors cursor-pointer",
                  attachedFile?.status === "ready"
                    ? cn(accentConfig.activeText, accentConfig.activeBg, accentConfig.activeBorder, "border")
                    : "hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10"
                )}
                aria-label="Attach document"
              >
                <Paperclip className="h-4 w-4" />
              </button>
            </Tooltip>

            <Tooltip content="Transcribe YouTube Video (/youtube)">
              <button
                type="button"
                onClick={() => {
                  if (!input.startsWith("/youtube")) {
                    setInput("/youtube " + input.trim())
                  }
                  textareaRef.current?.focus()
                }}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  isYouTubeInput
                    ? "text-red-400 bg-red-500/15 border border-red-500/30"
                    : "hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400"
                }`}
                aria-label="YouTube Transcribe"
              >
                <Tv className="h-4 w-4" />
              </button>
            </Tooltip>

            {onOpenDocuments && (
              <Tooltip content="Manage indexed documents library">
                <button
                  type="button"
                  onClick={onOpenDocuments}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer text-[11px]"
                >
                  <Database className={cn("h-3.5 w-3.5", accentConfig.activeText)} />
                  <span className="hidden sm:inline">Docs</span>
                  {documentCount > 0 && (
                    <span className={cn("text-[10px] font-mono px-1 rounded", accentConfig.badgeBg, accentConfig.badgeText)}>
                      {documentCount}
                    </span>
                  )}
                </button>
              </Tooltip>
            )}

            <Tooltip content="Voice Input (UI Mock)">
              <button
                type="button"
                aria-label="Voice input"
                className="p-1.5 rounded-lg hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Mic className="h-4 w-4" />
              </button>
            </Tooltip>

            <div className="hidden sm:flex items-center gap-1.5 ml-2 border-l border-slate-200 dark:border-white/10 pl-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-white/5 px-2 py-0.5 rounded-md border border-slate-200 dark:border-white/5">
                <Globe className={cn("h-3 w-3", accentConfig.activeText)} /> Web Search
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-white/5 px-2 py-0.5 rounded-md border border-slate-200 dark:border-white/5">
                <Code2 className="h-3 w-3 text-teal-400" /> Generative UI
              </span>
              {activeDocument ? (
                <span className={cn("inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md border truncate max-w-[180px] animate-in fade-in", accentConfig.activeBg, accentConfig.activeBorder, accentConfig.activeText)}>
                  <FileText className="h-3 w-3 shrink-0" />
                  <span className="truncate">{activeDocument.filename}</span>
                </span>
              ) : (documentCount > 0 || attachedFile?.status === "ready") ? (
                <span className={cn("inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md border animate-in fade-in", accentConfig.activeBg, accentConfig.activeBorder, accentConfig.activeText)}>
                  <FileText className="h-3 w-3" /> RAG Active
                </span>
              ) : null}
            </div>
          </div>

          {/* Submit / Stop button */}
          <div className="flex items-center gap-2">
            {isLoading ? (
              <button
                type="button"
                onClick={onStop}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/20 text-rose-500 dark:text-rose-300 border border-rose-500/30 hover:bg-rose-500/30 transition-all cursor-pointer"
                aria-label="Stop generating"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-xl transition-all",
                  input.trim() && !isLoading
                    ? cn("text-white shadow-md cursor-pointer", accentConfig.gradient, accentConfig.hoverGradient)
                    : "bg-slate-100 dark:bg-white/5 text-slate-400 dark:text-slate-600 border border-slate-200 dark:border-white/5 cursor-not-allowed"
                )}
                aria-label="Send message"
              >
                <ArrowUp className="h-4 w-4 stroke-[2.5]" />
              </button>
            )}
          </div>
        </div>
      </form>
      <p className="mt-2 text-center text-[11px] text-slate-400 dark:text-slate-500 font-sans">
        Nexora AI • Powered by LangGraph Agentic RAG • 50 MB max per document (zero permanent storage).
      </p>

      {/* Sensitive Data Guardrails Confirmation Dialog */}
      <GuardrailsDialog
        isOpen={!!sensitivePrompt}
        filename={sensitivePrompt?.file.name || ""}
        findings={sensitivePrompt?.findings || []}
        onProceed={handleProceedSensitive}
        onCancel={handleCancelSensitive}
        isProcessing={isUploadingSensitive}
      />
    </div>
  )
}
