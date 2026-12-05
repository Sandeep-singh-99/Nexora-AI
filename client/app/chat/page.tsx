"use client"

import React, { useState, useEffect, useRef } from "react"
import "katex/dist/katex.min.css"
import "prismjs/themes/prism-tomorrow.css"
import { useRouter } from "next/navigation"
import { motion } from "motion/react"
import { MessageSquare } from "lucide-react"
import { useAuth } from "@/components/providers/auth-provider"
import { useArtifact } from "@/components/providers/artifact-provider"
import { ArtifactCanvas } from "@/components/chat/artifacts/artifact-canvas"
import { extractArtifactsFromContent } from "@/lib/artifacts"
import { Artifact } from "@/types/artifact"
import { ChatSidebar } from "@/components/chat/chat-sidebar"
import { ChatSidebarSkeleton } from "@/components/chat/chat-sidebar-skeleton"
import { ChatHeader } from "@/components/chat/chat-header"
import { AssistantMessage } from "@/components/chat/assistant-message"
import { UserMessage } from "@/components/chat/user-message"
import { EmptyState } from "@/components/chat/empty-state"
import { ChatInput } from "@/components/chat/chat-input"
import { ScrollToBottom } from "@/components/chat/scroll-to-bottom"
import { SettingsDialog } from "@/components/chat/settings-dialog"
import { DocumentsDialog } from "@/components/chat/documents-dialog"
import { ChatMessage, ConversationSession, ApiConversation, ApiMessage } from "@/types/chat"
import { UserDocument } from "@/types/document"
import { sendStreamingChatMessageApi, extractSafeString } from "@/lib/api/ai"
import {
  fetchConversationsApi,
  createConversationApi,
  generateConversationTitleApi,
  fetchConversationMessagesApi,
  deleteConversationApi,
  updateConversationApi,
  addMessageApi,
} from "@/lib/api/chat"
import { fetchPinsApi, pinMessageApi, unpinMessageByMessageIdApi } from "@/lib/api/pin"
import { fetchDocumentsApi, ingestYouTubeVideoApi, fetchYouTubeDocumentDetailsApi } from "@/lib/api/documents"
import { PinItem } from "@/types/pin"
import { isGeminiQuotaError, showGeminiQuotaToast } from "@/lib/gemini-quota"
import { getCustomApiKeys } from "@/lib/custom-keys"


function ChatSkeleton() {
  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-8 pt-4 animate-pulse">
      {/* Assistant bubble skeleton */}
      <div className="flex w-full gap-3 my-5">
        <div className="h-8 w-8 rounded-xl bg-slate-200 dark:bg-emerald-500/10 border border-slate-300 dark:border-emerald-500/20 shrink-0" />
        <div className="flex-1 space-y-3 max-w-2xl">
          <div className="h-4 w-36 rounded-md bg-slate-200 dark:bg-white/[0.08]" />
          <div className="space-y-2 pt-1">
            <div className="h-3.5 w-full rounded bg-slate-200/70 dark:bg-white/[0.05]" />
            <div className="h-3.5 w-5/6 rounded bg-slate-200/70 dark:bg-white/[0.05]" />
            <div className="h-3.5 w-2/3 rounded bg-slate-200/50 dark:bg-white/[0.04]" />
          </div>
        </div>
      </div>

      {/* User bubble skeleton */}
      <div className="flex w-full justify-end gap-3 my-5">
        <div className="w-1/3 h-11 rounded-2xl rounded-tr-sm bg-slate-200 dark:bg-emerald-600/15 border border-slate-300 dark:border-emerald-500/20" />
        <div className="h-8 w-8 rounded-full bg-slate-200 dark:bg-emerald-950/40 border border-slate-300 dark:border-emerald-500/20 shrink-0" />
      </div>

      {/* Another Assistant bubble skeleton */}
      <div className="flex w-full gap-3 my-5">
        <div className="h-8 w-8 rounded-xl bg-slate-200 dark:bg-emerald-500/10 border border-slate-300 dark:border-emerald-500/20 shrink-0" />
        <div className="flex-1 space-y-3 max-w-2xl">
          <div className="h-3.5 w-4/5 rounded bg-slate-200/70 dark:bg-white/[0.05]" />
          <div className="h-28 w-full rounded-xl bg-slate-100 dark:bg-white/[0.03] border border-slate-200 dark:border-white/5" />
          <div className="h-3.5 w-1/2 rounded bg-slate-200/50 dark:bg-white/[0.04]" />
        </div>
      </div>
    </div>
  )
}

function mapApiToSession(apiConv: ApiConversation): ConversationSession {
  return {
    id: apiConv.id,
    title: apiConv.title,
    updatedAt: new Date(apiConv.updated_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    preview: "Chat session",
    model: apiConv.model || "groq",
    category: "Today",
    isPinned: apiConv.is_pinned,
    isArchived: apiConv.is_archived,
  }
}

function mapApiToChatMessage(apiMsg: ApiMessage): ChatMessage {
  const meta = (apiMsg.metadata || {}) as Record<string, any>
  const isCustomKey = Boolean(
    meta.is_custom_key || meta.isCustomKey || meta.custom_chat_key_used || meta.custom_key_used
  )

  return {
    id: apiMsg.id,
    role: apiMsg.role as "user" | "assistant",
    content: apiMsg.content,
    createdAt: new Date(apiMsg.created_at),
    isCustomKey,
    customProvider: (meta.provider || meta.custom_provider) as string | undefined,
    customModel: (meta.model || meta.custom_model) as string | undefined,
  }
}

export default function ChatPage() {
  const router = useRouter()
  const { user, isLoading: isAuthLoading } = useAuth()

  // Redirect unauthenticated users back to landing page with sign-in prompt
  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.replace("/?auth=signin")
    }
  }, [user, isAuthLoading, router])

  const [conversations, setConversations] = useState<ConversationSession[]>([])
  const [activeId, setActiveId] = useState<string>("")
  const [messagesMap, setMessagesMap] = useState<Record<string, ChatMessage[]>>({})

  const [isConversationsLoading, setIsConversationsLoading] = useState<boolean>(true)
  const [isMessagesLoading, setIsMessagesLoading] = useState<boolean>(false)

  const [input, setInput] = useState<string>("")
  const [selectedModel, setSelectedModel] = useState<string>("groq")
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false)
  const [showScrollBottom, setShowScrollBottom] = useState<boolean>(false)

  const handleToggleSidebar = () => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setMobileSidebarOpen((prev) => !prev)
    } else {
      setIsSidebarCollapsed((prev) => !prev)
    }
  }

  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false)
  const [settingsDefaultTab, setSettingsDefaultTab] = useState<"appearance" | "account" | "keys" | "analytics" | "memory" | "data" | "security">("appearance")

  const handleOpenSettings = (tab?: "appearance" | "account" | "keys" | "analytics" | "memory" | "data" | "security") => {
    if (tab) {
      setSettingsDefaultTab(tab)
    }
    setIsSettingsOpen(true)
  }
  const [isDocumentsOpen, setIsDocumentsOpen] = useState<boolean>(false)
  const [documents, setDocuments] = useState<UserDocument[]>([])
  const [activeDocument, setActiveDocument] = useState<UserDocument | null>(null)

  // Pinned Messages state
  const [pinnedItems, setPinnedItems] = useState<PinItem[]>([])
  const [pinnedMessageIds, setPinnedMessageIds] = useState<Set<string>>(new Set())


  const messagesEndRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const isSubmittingRef = useRef<boolean>(false)

  const activeMessages = activeId ? messagesMap[activeId] || [] : []

  const {
    isOpen: isCanvasOpen,
    isMaximized: isCanvasMaximized,
    splitRatio,
    setSplitRatio,
    registerArtifacts,
    clearArtifacts,
  } = useArtifact()

  // Automatically discover and register artifacts from messages in the active conversation
  useEffect(() => {
    if (activeMessages.length > 0) {
      const found: Artifact[] = []
      activeMessages.forEach((msg) => {
        if (msg.role === "assistant" && msg.content) {
          const { artifacts } = extractArtifactsFromContent(msg.content, msg.id)
          if (artifacts.length > 0) {
            found.push(...artifacts)
          }
        }
      })
      if (found.length > 0) {
        registerArtifacts(found)
      }
    }
  }, [activeMessages, registerArtifacts])

  // Mouse drag handler for resizing the split pane
  const handleMouseDownResizer = (e: React.MouseEvent) => {
    e.preventDefault()
    const startX = e.clientX
    const startRatio = splitRatio

    const onMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX
      const containerWidth = window.innerWidth - (isSidebarCollapsed ? 0 : 268)
      if (containerWidth <= 0) return
      const deltaPercent = (deltaX / containerWidth) * 100
      const newRatio = startRatio - deltaPercent
      setSplitRatio(newRatio)
    }

    const onMouseUp = () => {
      window.removeEventListener("mousemove", onMouseMove)
      window.removeEventListener("mouseup", onMouseUp)
    }

    window.addEventListener("mousemove", onMouseMove)
    window.addEventListener("mouseup", onMouseUp)
  }

  // Refresh conversation list from backend
  const refreshConversations = async () => {
    try {
      const remoteConvs = await fetchConversationsApi()
      const sessions = remoteConvs.map(mapApiToSession)
      setConversations(sessions)
      return sessions
    } catch (err) {
      console.error("Failed to refresh conversations:", err)
      return []
    }
  }

  // Load user conversations on initial render
  // Helper to load messages for a given conversation safely
  const loadConversationMessages = async (convId: string) => {
    if (!convId) return
    if (messagesMap[convId] && messagesMap[convId].length > 0) return

    setIsMessagesLoading(true)
    try {
      const msgs = await fetchConversationMessagesApi(convId)
      const formatted = msgs.map(mapApiToChatMessage).filter((msg, idx, arr) => {
        if (idx === 0) return true
        const prev = arr[idx - 1]
        return !(prev.role === msg.role && prev.content.trim() === msg.content.trim())
      })
      setMessagesMap((prev) => {
        // Never overwrite if this conversation already has active or streaming messages
        if (prev[convId] && prev[convId].length > 0) return prev
        return { ...prev, [convId]: formatted }
      })
    } catch (err) {
      console.error(`Failed to load messages for conversation ${convId}:`, err)
    } finally {
      setIsMessagesLoading(false)
    }
  }

  // Load user conversations on initial render
  useEffect(() => {
    let isMounted = true
    async function initConversations() {
      setIsConversationsLoading(true)
      try {
        const remoteConvs = await fetchConversationsApi()
        if (!isMounted) return

        if (remoteConvs.length > 0) {
          const sessions = remoteConvs.map(mapApiToSession)
          setConversations(sessions)

          // If a specific conversation ID was requested via query param (e.g. ?id=...), load it
          const urlParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null
          const requestedId = urlParams?.get("id") || urlParams?.get("c")

          if (requestedId && sessions.some((s) => s.id === requestedId)) {
            setActiveId(requestedId)
            loadConversationMessages(requestedId)
          } else {
            // Default: Always open a fresh new chat on /chat navigation
            setActiveId("")
          }
        } else {
          // If no conversations exist, set activeId to blank draft state
          setConversations([])
          setActiveId("")
        }
      } catch (err) {
        console.error("Failed to fetch conversations:", err)
      } finally {
        if (isMounted) {
          setIsConversationsLoading(false)
        }
      }
    }

    if (user) {
      initConversations()
      fetchDocumentsApi()
        .then((docs) => {
          if (isMounted) setDocuments(docs)
        })
        .catch((e) => console.error("Failed to load documents:", e))
    } else if (!isAuthLoading) {
      setIsConversationsLoading(false)
    }

    return () => {
      isMounted = false
    }
  }, [user, isAuthLoading])


  // Auto-scroll to bottom on message change
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [activeMessages.length, isLoading, isMessagesLoading])

  // Track scroll position for floating button
  const handleScroll = () => {
    if (scrollContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current
      const isFarFromBottom = scrollHeight - scrollTop - clientHeight > 150
      setShowScrollBottom(isFarFromBottom)
    }
  }

  // Handle New Chat (Switch to fresh blank draft state without creating empty DB rows)
  const handleNewChat = () => {
    clearArtifacts()
    setActiveId("")
    setInput("")
    setActiveDocument(null)
    setMobileSidebarOpen(false)
  }

  // Handle selecting a conversation from sidebar
  const handleSelectConversation = (id: string) => {
    if (id === activeId) {
      setMobileSidebarOpen(false)
      return
    }
    clearArtifacts()
    setActiveId(id)
    setMobileSidebarOpen(false)

    // Load active conversation's model preference
    const found = conversations.find((c) => c.id === id)
    if (found && found.model) {
      setSelectedModel(found.model)
    }

    if (!messagesMap[id] || messagesMap[id].length === 0) {
      loadConversationMessages(id)
    }
  }

  // Handle model change per chat session
  const handleModelChange = async (newModel: string) => {
    setSelectedModel(newModel)
    if (activeId) {
      setConversations((prev) =>
        prev.map((c) => (c.id === activeId ? { ...c, model: newModel } : c))
      )
      try {
        await updateConversationApi(activeId, { model: newModel })
      } catch (err) {
        console.error("Failed to update model preference in database:", err)
      }
    }
  }

  // Rename Conversation
  const handleRenameConversation = async (id: string, newTitle: string) => {
    try {
      await updateConversationApi(id, { title: newTitle })
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c))
      )
    } catch (err) {
      console.error("Failed to rename conversation:", err)
    }
  }

  // Pin / Unpin Conversation
  const handleTogglePinConversation = async (id: string, isPinned: boolean) => {
    try {
      await updateConversationApi(id, { is_pinned: isPinned })
      setConversations((prev) => {
        const updated = prev.map((c) =>
          c.id === id ? { ...c, isPinned } : c
        )
        return [...updated].sort((a, b) => {
          if (a.isPinned && !b.isPinned) return -1
          if (!a.isPinned && b.isPinned) return 1
          return 0
        })
      })
    } catch (err) {
      console.error("Failed to update pin state:", err)
    }
  }

  // Load pinned messages whenever activeId changes
  useEffect(() => {
    if (!activeId) {
      setPinnedItems([])
      setPinnedMessageIds(new Set())
      return
    }

    const loadPins = async () => {
      try {
        const pins = await fetchPinsApi(activeId)
        setPinnedItems(pins)
        setPinnedMessageIds(new Set(pins.map((p) => p.message_id)))
      } catch (err) {
        console.error("Failed to load pinned messages:", err)
      }
    }

    loadPins()
  }, [activeId])

  // Pin / Unpin Individual Message
  const handleTogglePinMessage = async (messageId: string) => {
    if (!activeId) return
    const isCurrentlyPinned = pinnedMessageIds.has(messageId)
    try {
      if (isCurrentlyPinned) {
        await unpinMessageByMessageIdApi(messageId, activeId)
        setPinnedMessageIds((prev) => {
          const next = new Set(prev)
          next.delete(messageId)
          return next
        })
        setPinnedItems((prev) => prev.filter((p) => p.message_id !== messageId))
      } else {
        const newPin = await pinMessageApi(activeId, messageId)
        setPinnedMessageIds((prev) => new Set(prev).add(messageId))
        setPinnedItems((prev) => [newPin, ...prev])
      }
    } catch (err) {
      console.error("Failed to toggle pin for message:", err)
    }
  }

  // Scroll to a pinned message
  const handleSelectPinnedMessage = (messageId: string) => {
    const el = document.getElementById(`msg-${messageId}`)
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" })
      el.classList.add("ring-2", "ring-amber-400", "rounded-2xl", "transition-all")
      setTimeout(() => {
        el.classList.remove("ring-2", "ring-amber-400", "rounded-2xl")
      }, 2000)
    }
  }

  // Delete Single Conversation
  const handleDeleteConversation = async (id: string) => {
    try {
      await deleteConversationApi(id)
      const nextConvs = conversations.filter((c) => c.id !== id)
      setConversations(nextConvs)

      setMessagesMap((prev) => {
        const nextMap = { ...prev }
        delete nextMap[id]
        return nextMap
      })

      if (activeId === id) {
        if (nextConvs.length > 0) {
          setActiveId(nextConvs[0].id)
        } else {
          setActiveId("")
        }
      }
    } catch (err) {
      console.error("Failed to delete conversation:", err)
    }
  }

  // Delete All Conversations
  const handleDeleteAllConversations = async () => {
    for (const conv of conversations) {
      try {
        await deleteConversationApi(conv.id)
      } catch (e) {
        console.error(`Failed to delete conversation ${conv.id}:`, e)
      }
    }
    setConversations([])
    setMessagesMap({})
    setActiveId("")
    setIsSettingsOpen(false)
  }

  // Stop Generation Handler
  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
    setIsLoading(false)
    if (activeId) {
      setMessagesMap((prev) => {
        const currentList = prev[activeId] || []
        const updatedList = currentList.map((msg) => ({
          ...msg,
          statusLabel: undefined,
          isSearching: false,
        }))
        return { ...prev, [activeId]: updatedList }
      })
    }
  }

  // Ingest YouTube video and render interactive player
  const handleYouTubeIngest = async (
    url: string,
    currentConvId: string,
    originalText: string,
    isNewConversation: boolean = false
  ) => {
    // Cancel any previous stream
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: "user",
      content: originalText,
      createdAt: new Date(),
    }

    const assistantMsgId = `msg-ai-${Date.now()}`
    const initialAssistantMsg: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      statusLabel: "Transcribing YouTube captions & indexing into pgvector RAG...",
      createdAt: new Date(),
    }

    setMessagesMap((prev) => ({
      ...prev,
      [currentConvId]: [...(prev[currentConvId] || []), userMsg, initialAssistantMsg],
    }))

    setInput("")
    setIsLoading(true)

    const userPromptTokens = Math.max(5, Math.ceil(originalText.length / 4))
    addMessageApi(currentConvId, originalText, "user", {
      prompt_tokens: userPromptTokens,
      tokens_used: userPromptTokens,
    }).catch((err) =>
      console.error("Failed to persist user message:", err)
    )

    try {
      const ytDoc = await ingestYouTubeVideoApi(url)

      setActiveDocument(ytDoc)
      setDocuments((prev) => {
        if (prev.some((d) => d.id === ytDoc.id)) return prev
        return [ytDoc, ...prev]
      })

      const finalContent = 
`### 🎬 Transcribed & Indexed: **${ytDoc.title}**

- **Channel / Creator**: ${ytDoc.author_name}
- **Transcript Segments**: ${ytDoc.snippets?.length || 0}
- **Vector Chunks**: ${ytDoc.total_chunks}
- **RAG Scoped**: Questions will now be answered directly from this video.

Click any line in the transcript above to seek the video player to that timestamp, or ask questions below to explore what the video is about!`

      const finalMsg: ChatMessage = {
        id: assistantMsgId,
        role: "assistant",
        content: finalContent,
        statusLabel: undefined,
        ui: {
          type: "youtube_player",
          props: {
            videoId: ytDoc.video_id,
            title: ytDoc.title,
            authorName: ytDoc.author_name,
            url: ytDoc.url,
            thumbnailUrl: ytDoc.thumbnail_url,
            snippets: ytDoc.snippets,
          },
        },
        createdAt: new Date(),
      }

      setMessagesMap((prev) => ({
        ...prev,
        [currentConvId]: (prev[currentConvId] || []).map((m) => (m.id === assistantMsgId ? finalMsg : m)),
      }))

      const ytPromptTokens = Math.max(5, Math.ceil(originalText.length / 4))
      const ytCompletionTokens = Math.max(20, Math.ceil(finalContent.length / 4))
      const ytTotalTokens = ytPromptTokens + ytCompletionTokens

      await addMessageApi(currentConvId, finalContent, "assistant", {
        is_custom_key: false,
        provider: "gemini",
        model: "gemini-1.5-flash",
        prompt_tokens: ytPromptTokens,
        completion_tokens: ytCompletionTokens,
        tokens_used: ytTotalTokens,
      }).catch((err) =>
        console.error("Failed to persist assistant message:", err)
      )

      if (isNewConversation) {
        generateConversationTitleApi(currentConvId, originalText, ytDoc.filename, finalContent)
          .then((updatedConv) => {
            if (updatedConv && updatedConv.title) {
              setConversations((prev) =>
                prev.map((c) => (c.id === currentConvId ? { ...c, title: updatedConv.title } : c))
              )
            }
          })
          .catch((e) => console.debug("Auto title generation:", e))
      }
    } catch (err: any) {
      console.error("YouTube ingestion failed:", err)
      const errorDetail =
        err.response?.data?.detail ||
        err.message ||
        "Could not retrieve video captions or transcripts."
      const errorContent = `⚠️ **Could not process YouTube video:**\n\n${errorDetail}\n\n*Please ensure the video has captions/subtitles enabled, is publicly accessible, and the URL is formatted correctly.*`

      setMessagesMap((prev) => ({
        ...prev,
        [currentConvId]: (prev[currentConvId] || []).map((m) =>
          m.id === assistantMsgId
            ? { ...m, content: errorContent, statusLabel: undefined }
            : m
        ),
      }))

      addMessageApi(currentConvId, errorContent, "assistant").catch((e) =>
        console.error("Failed to persist error message:", e)
      )
    } finally {
      setIsLoading(false)
    }
  }

  // Listen for quick questions clicked from YouTube Card or other UI components
  useEffect(() => {
    const handleAskRag = (e: any) => {
      if (e.detail?.prompt) {
        handleSubmitMessage(e.detail.prompt)
      }
    }
    window.addEventListener("nexora:ask-rag", handleAskRag)
    return () => window.removeEventListener("nexora:ask-rag", handleAskRag)
  }, [activeId, activeDocument, isLoading])

  // Submit User Message
  const handleSubmitMessage = async (customPrompt?: string) => {
    const textToSend = customPrompt || input
    if (!textToSend.trim() || isLoading || isSubmittingRef.current) return

    // Immediately acquire lock and clear input to prevent race conditions or double clicks
    isSubmittingRef.current = true
    setIsLoading(true)
    if (!customPrompt) {
      setInput("")
    }

    const isNewConversation = !activeId
    let currentConvId = activeId

    // If draft mode (no active conversation), create conversation in DB now
    if (!currentConvId) {
      try {
        const created = await createConversationApi(
          undefined,
          textToSend,
          activeDocument?.filename,
          selectedModel
        )
        const session = mapApiToSession(created)
        setConversations((prev) => [session, ...prev])
        setActiveId(session.id)
        currentConvId = session.id
      } catch (err) {
        console.error("Failed to create conversation on message submit:", err)
        setIsLoading(false)
        isSubmittingRef.current = false
        return
      }
    }

    // Ingest YouTube video if /youtube command or YouTube URL detected
    const isYouTubeCommand = textToSend.trim().startsWith("/youtube")
    const ytUrlMatch = textToSend.match(/(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)[A-Za-z0-9_-]{11}/i)
    const rawYtId = isYouTubeCommand && !ytUrlMatch ? textToSend.replace("/youtube", "").trim() : null

    if (isYouTubeCommand || (ytUrlMatch && !activeDocument)) {
      const targetUrl = ytUrlMatch ? ytUrlMatch[0] : rawYtId || ""
      if (targetUrl) {
        try {
          await handleYouTubeIngest(targetUrl, currentConvId, textToSend, isNewConversation)
        } finally {
          setIsLoading(false)
          isSubmittingRef.current = false
        }
        return
      }
    }

    // Cancel any previous stream
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }
    const controller = new AbortController()
    abortControllerRef.current = controller

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: "user",
      content: textToSend,
      createdAt: new Date(),
    }

    const customKeys = getCustomApiKeys()
    const isUsingCustomChatKey = Boolean(customKeys.chatApiKey)

    const assistantMsgId = `msg-ai-${Date.now()}`
    const initialAssistantMsg: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      thinkingText: "",
      statusLabel: "Connecting...",
      createdAt: new Date(),
      isCustomKey: isUsingCustomChatKey,
      customProvider: isUsingCustomChatKey ? customKeys.chatProvider : undefined,
      customModel: isUsingCustomChatKey ? customKeys.chatModel : undefined,
    }

    setMessagesMap((prev) => ({
      ...prev,
      [currentConvId]: [...(prev[currentConvId] || []), userMsg, initialAssistantMsg],
    }))

    // Save user message to backend DB asynchronously with estimated prompt tokens
    const userPromptTokens = Math.max(5, Math.ceil(textToSend.length / 4))
    addMessageApi(currentConvId, textToSend, "user", {
      prompt_tokens: userPromptTokens,
      tokens_used: userPromptTokens,
    }).catch((err) =>
      console.error("Failed to persist user message:", err)
    )

    const startTime = Date.now()
    let finalAssistantText = ""
    let accumulatedThinking = ""

    try {
      await sendStreamingChatMessageApi(
        {
          message: textToSend,
          thread_id: currentConvId,
          document_id: activeDocument?.id,
          model: selectedModel,
        },
        (event) => {
          const durationSeconds = ((Date.now() - startTime) / 1000).toFixed(1)

          if (event.type === "token") {
            const tokenStr = typeof event.content === "string" ? event.content : extractSafeString(event.content)
            finalAssistantText += tokenStr
          } else if (event.type === "thinking") {
            const thinkStr = typeof event.content === "string" ? event.content : extractSafeString(event.content)
            accumulatedThinking += thinkStr
          }

          setMessagesMap((prev) => {
            const currentList = prev[currentConvId] || []
            const updatedList = currentList.map((msg) => {
              if (msg.id !== assistantMsgId) return msg

              if (event.type === "status") {
                return {
                  ...msg,
                  statusLabel: event.label,
                  activeAgent: event.agent || msg.activeAgent,
                  activeNode: event.node || msg.activeNode,
                  thinkingTime: `${durationSeconds}s`,
                }
              } else if (event.type === "search") {
                return {
                  ...msg,
                  isSearching: event.status === "searching",
                  searchQuery: event.query || msg.searchQuery,
                  searchResults: event.results && event.results.length > 0 ? event.results : msg.searchResults,
                }
              } else if (event.type === "thinking") {
                return {
                  ...msg,
                  thinkingText: accumulatedThinking,
                  thinkingTime: `${durationSeconds}s`,
                }
              } else if (event.type === "token") {
                return {
                  ...msg,
                  content: finalAssistantText,
                  statusLabel: undefined,
                  thinkingTime: `${durationSeconds}s`,
                }
              } else if (event.type === "custom_key_meta") {
                return {
                  ...msg,
                  isCustomKey: true,
                  customProvider: event.provider || msg.customProvider,
                  customModel: event.model || msg.customModel,
                }
              } else if (event.type === "ui") {
                return {
                  ...msg,
                  ui: event.ui,
                }
              } else if (event.type === "end") {
                return {
                  ...msg,
                  statusLabel: undefined,
                  isSearching: false,
                }
              }
              return msg
            })
            return { ...prev, [currentConvId]: updatedList }
          })
        },
        controller.signal
      )

      // Ensure any status badges and search indicators are cleared on completion
      setMessagesMap((prev) => {
        const currentList = prev[currentConvId] || []
        const updatedList = currentList.map((msg) => {
          if (msg.id !== assistantMsgId) return msg
          return {
            ...msg,
            statusLabel: undefined,
            isSearching: false,
          }
        })
        return { ...prev, [currentConvId]: updatedList }
      })

      // Persist assistant message to DB after streaming completes
      if (finalAssistantText) {
        const promptTokens = Math.max(5, Math.ceil(textToSend.length / 4))
        const completionTokens = Math.max(10, Math.ceil(finalAssistantText.length / 4))
        const totalEstimatedTokens = promptTokens + completionTokens

        const assistantMetadata = isUsingCustomChatKey
          ? {
              is_custom_key: true,
              provider: customKeys.chatProvider || "custom",
              model: customKeys.chatModel || "custom-model",
              prompt_tokens: promptTokens,
              completion_tokens: completionTokens,
              tokens_used: totalEstimatedTokens,
            }
          : {
              is_custom_key: false,
              provider: selectedModel.includes("gemini") ? "gemini" : "groq",
              model: selectedModel || "llama-3.3-70b-versatile",
              prompt_tokens: promptTokens,
              completion_tokens: completionTokens,
              tokens_used: totalEstimatedTokens,
            }

        await addMessageApi(currentConvId, finalAssistantText, "assistant", assistantMetadata).catch((err) =>
          console.error("Failed to persist assistant message:", err)
        )

        // Only generate/refine title if this is the first exchange of a brand new conversation
        // and it hasn't established a title yet (i.e. is still "New Chat")
        if (isNewConversation) {
          const currentConv = conversations.find((c) => c.id === currentConvId)
          if (!currentConv || currentConv.title === "New Chat") {
            generateConversationTitleApi(
              currentConvId,
              textToSend,
              activeDocument?.filename,
              finalAssistantText
            )
              .then((updatedConv) => {
                if (updatedConv && updatedConv.title) {
                  setConversations((prev) =>
                    prev.map((c) => (c.id === currentConvId ? { ...c, title: updatedConv.title } : c))
                  )
                }
              })
              .catch((e) => console.error("Failed to refine conversation title:", e))
          }
        }
      }

      // Re-sync conversation list from backend so titles & timestamps update
      await refreshConversations()
    } catch (err: any) {
      if (err.name !== "AbortError") {
        console.error("Chat error:", err)
        const isQuota = isGeminiQuotaError(err)
        if (isQuota) {
          showGeminiQuotaToast()
        }
        setMessagesMap((prev) => {
          const currentList = prev[currentConvId] || []
          const updatedList = currentList.map((msg) => {
            if (msg.id === assistantMsgId) {
              return {
                ...msg,
                content: isQuota
                  ? "Google Gemini embedding token quota has been exceeded. Please wait a moment or check your Gemini API quota limits."
                  : "An error occurred while communicating with Nexora AI. Please try again.",
                statusLabel: undefined,
                isSearching: false,
              }
            }
            return msg
          })
          return { ...prev, [currentConvId]: updatedList }
        })
      }
    } finally {
      setIsLoading(false)
      isSubmittingRef.current = false
      abortControllerRef.current = null
      setMessagesMap((prev) => {
        const currentList = prev[currentConvId] || []
        const updatedList = currentList.map((msg) => {
          if (msg.id !== assistantMsgId) return msg
          return {
            ...msg,
            statusLabel: undefined,
            isSearching: false,
          }
        })
        return { ...prev, [currentConvId]: updatedList }
      })
    }
  }

  // Render loading state while verifying auth session or redirecting
  if (isAuthLoading || !user) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#05070B] text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-slate-400">Verifying session...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-white dark:bg-[#090D14] text-slate-900 dark:text-slate-100 font-sans transition-colors duration-150">
      {/* Sidebar Component */}
      <ChatSidebar
        conversations={conversations}
        activeId={activeId}
        onSelectConversation={handleSelectConversation}
        onNewChat={handleNewChat}
        onDeleteConversation={handleDeleteConversation}
        onRenameConversation={handleRenameConversation}
        onTogglePinConversation={handleTogglePinConversation}
        onOpenSettings={handleOpenSettings}
        isOpenMobile={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
        isMessagesLoading={isMessagesLoading}
        isLoading={isConversationsLoading}
      />

      {/* Main Chat Interface */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex flex-1 flex-col h-full overflow-hidden relative focus:outline-none"
      >
        {/* Subtle ambient accent glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-24 h-64 opacity-40 dark:opacity-25 blur-3xl"
          style={{
            background: "radial-gradient(ellipse 60% 50% at 50% 0%, var(--accent-tint), transparent)",
          }}
        />

        {/* Fixed Header */}
        <ChatHeader
          onToggleSidebar={handleToggleSidebar}
          isSidebarOpen={!isSidebarCollapsed}
          onNewChat={handleNewChat}
          selectedModel={selectedModel}
          setSelectedModel={handleModelChange}
          pinnedCount={pinnedItems.length}
          pinnedItems={pinnedItems}
          onSelectPinnedMessage={handleSelectPinnedMessage}
          onOpenSettings={handleOpenSettings}
        />


        {/* Chat & Canvas Split Container */}
        <div className="flex flex-1 min-h-0 overflow-hidden relative">
          {/* Chat Column */}
          <div
            style={
              isCanvasOpen && !isCanvasMaximized
                ? { width: `${100 - splitRatio}%` }
                : undefined
            }
            className={`flex flex-col h-full overflow-hidden transition-[width] duration-75 ${
              isCanvasOpen && isCanvasMaximized
                ? "hidden"
                : isCanvasOpen
                ? "shrink-0"
                : "w-full flex-1"
            }`}
          >
            {/* Scrollable Messages Area Wrapper */}
            <div className="relative flex-1 min-h-0">
              <div
                ref={scrollContainerRef}
                onScroll={handleScroll}
                className="h-full overflow-y-auto px-4 md:px-8 py-6 space-y-6 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-white/10"
              >
                {isConversationsLoading ? (
                  <ChatSkeleton />
                ) : isLoading ? (
                  <div className="max-w-4xl mx-auto space-y-6 pb-8">
                    {activeMessages.map((msg) => {
                      const isMsgPinned = pinnedMessageIds.has(msg.id)
                      if (msg.role === "user") {
                        return (
                          <div key={msg.id} id={`msg-${msg.id}`}>
                            <UserMessage content={msg.content} />
                          </div>
                        )
                      } else {
                        return (
                          <div key={msg.id} id={`msg-${msg.id}`}>
                            <AssistantMessage
                              message={msg}
                              isPinned={isMsgPinned}
                              onTogglePin={() => handleTogglePinMessage(msg.id)}
                            />
                          </div>
                        )
                      }
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                ) : activeId === "" ? (
                  <motion.div
                    key="empty-state"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col justify-center min-h-full py-8"
                  >
                    <EmptyState onSelectSuggestion={(promptText: string) => handleSubmitMessage(promptText)} />
                  </motion.div>
                ) : isMessagesLoading ? (
                  <ChatSkeleton />
                ) : activeMessages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full min-h-[45vh] py-8 text-center text-slate-500 dark:text-slate-400">
                    <div className="h-12 w-12 rounded-2xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex items-center justify-center mb-3 text-emerald-500 dark:text-emerald-400 shadow-sm dark:shadow-inner">
                      <MessageSquare className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">No messages in this chat yet</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">Ask a question or enter a prompt below to start chatting.</p>
                  </div>
                ) : (
                  <motion.div
                    key={activeId || "active-chat"}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="max-w-4xl mx-auto space-y-6 pb-8"
                  >
                    {activeMessages.map((msg) => {
                      const isMsgPinned = pinnedMessageIds.has(msg.id)
                      if (msg.role === "user") {
                        return (
                          <div key={msg.id} id={`msg-${msg.id}`}>
                            <UserMessage content={msg.content} />
                          </div>
                        )
                      } else {
                        return (
                          <div key={msg.id} id={`msg-${msg.id}`}>
                            <AssistantMessage
                              message={msg}
                              isPinned={isMsgPinned}
                              onTogglePin={() => handleTogglePinMessage(msg.id)}
                            />
                          </div>
                        )
                      }
                    })}
                    <div ref={messagesEndRef} />
                  </motion.div>
                )}
              </div>

              {/* Floating Scroll to Bottom Button */}
              {showScrollBottom && <ScrollToBottom onClick={scrollToBottom} />}
            </div>

            {/* Floating Chat Input Dock */}
            <div className="shrink-0 px-4 md:px-8 pt-5 pb-5 bg-gradient-to-t from-white via-white/95 to-transparent dark:from-[#090D14] dark:via-[#090D14]/95 dark:to-transparent transition-colors">
              <div className="max-w-4xl mx-auto">
                <ChatInput
                  input={input}
                  setInput={setInput}
                  isLoading={isLoading}
                  onSubmit={(promptText) => handleSubmitMessage(promptText)}
                  onStop={handleStopGeneration}
                  onOpenDocuments={() => setIsDocumentsOpen(true)}
                  documentCount={documents.length}
                  onDocumentAttached={(doc) => {
                    setDocuments((prev) => [doc, ...prev])
                    setActiveDocument(doc)
                  }}
                  activeDocument={activeDocument}
                  onClearActiveDocument={() => setActiveDocument(null)}
                />
              </div>
            </div>
          </div>

          {/* Draggable Divider Bar */}
          {isCanvasOpen && !isCanvasMaximized && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize artifact canvas"
              onMouseDown={handleMouseDownResizer}
              className="w-1.5 hover:w-2 bg-slate-200/80 dark:bg-white/[0.07] hover:bg-emerald-500/80 active:bg-emerald-500 cursor-col-resize transition-all shrink-0 z-20 flex items-center justify-center group select-none"
              title="Drag to resize split pane"
            >
              <div className="w-0.5 h-8 rounded-full bg-slate-400 dark:bg-white/25 group-hover:bg-white" />
            </div>
          )}

          {/* Right-Hand Split Pane (Artifact Canvas) */}
          {isCanvasOpen && (
            <div
              style={!isCanvasMaximized ? { width: `${splitRatio}%` } : undefined}
              className={`h-full overflow-hidden ${
                isCanvasMaximized ? "w-full" : "shrink-0"
              }`}
            >
              <ArtifactCanvas />
            </div>
          )}
        </div>
      </main>

      {/* Settings & Personalization Dialog */}
      <SettingsDialog
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onDeleteAllChats={handleDeleteAllConversations}
        defaultTab={settingsDefaultTab}
      />

      {/* Document Knowledge Base / Agentic RAG Dialog */}
      <DocumentsDialog
        isOpen={isDocumentsOpen}
        onClose={() => setIsDocumentsOpen(false)}
        onDocumentUploaded={(doc) => {
          setDocuments((prev) => [doc, ...prev])
          setActiveDocument(doc)
        }}
        activeDocumentId={activeDocument?.id}
        onSelectDocument={(doc) => {
          setActiveDocument(doc)
          if (activeId && (messagesMap[activeId] || []).length > 0) {
            setActiveId("")
          }
        }}
        onUnselectDocument={() => setActiveDocument(null)}
      />
    </div>
  )
}

