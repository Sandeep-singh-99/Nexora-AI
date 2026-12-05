"use client"

import React, { useState, useRef, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ConversationSession } from "@/types/chat"
import {
  Plus,
  Search,
  MessageSquare,
  Trash2,
  Edit3,
  Settings,
  Sparkles,
  MoreHorizontal,
  Loader2,
  Pin,
  Brain,
  FileText,
  X,
  Check,
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Tooltip } from "@/components/ui/tooltip"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu"
import { Sheet } from "@/components/ui/sheet"
import { useCurrentUser } from "@/hooks/use-auth"
import { ChatSidebarSkeleton } from "@/components/chat/chat-sidebar-skeleton"
import { useAppearance } from "@/components/providers/theme-provider"
import { cn } from "@/lib/utils"

export interface ChatSidebarProps {
  conversations: ConversationSession[]
  activeId: string
  onSelectConversation: (id: string) => void
  onNewChat: () => void
  onDeleteConversation: (id: string) => void
  onRenameConversation?: (id: string, newTitle: string) => void
  onTogglePinConversation?: (id: string, isPinned: boolean) => void
  onOpenSettings?: (tab?: "appearance" | "account" | "memory" | "data" | "security") => void
  isOpenMobile?: boolean
  onCloseMobile?: () => void
  isCollapsed?: boolean
  onToggleCollapse?: () => void
  isMessagesLoading?: boolean
  isLoading?: boolean
}

export function SidebarContent({
  conversations,
  activeId,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  onRenameConversation,
  onTogglePinConversation,
  onOpenSettings,
  onCloseMobile,
  isMessagesLoading,
}: ChatSidebarProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState("")
  const renameInputRef = useRef<HTMLInputElement>(null)

  const pathname = usePathname()
  const isDocumentsRoute = pathname?.startsWith("/chat/documents")
  const { data: user } = useCurrentUser()
  const { accentConfig } = useAppearance()

  useEffect(() => {
    if (editingId && renameInputRef.current) {
      renameInputRef.current.focus()
      renameInputRef.current.select()
    }
  }, [editingId])

  const userInitials = user?.email
    ? user.email.slice(0, 2).toUpperCase()
    : "US"

  const filtered = conversations.filter((c) =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const startRename = (id: string, currentTitle: string) => {
    setEditingId(id)
    setEditingTitle(currentTitle)
  }

  const commitRename = (id: string) => {
    const trimmed = editingTitle.trim()
    if (trimmed && onRenameConversation) {
      onRenameConversation(id, trimmed)
    }
    setEditingId(null)
    setEditingTitle("")
  }

  const cancelRename = () => {
    setEditingId(null)
    setEditingTitle("")
  }

  const pinnedItems = filtered.filter((item) => item.isPinned)
  const unpinnedItems = filtered.filter((item) => !item.isPinned)

  const renderConversationRow = (item: ConversationSession) => {
    const isActive = item.id === activeId
    const isLoadingThis = isActive && isMessagesLoading
    const isEditing = editingId === item.id

    if (isEditing) {
      return (
        <li key={item.id} className="px-1 py-0.5">
          <div className="flex items-center gap-1 rounded-xl border border-[var(--accent-border)] bg-white dark:bg-[#0D131D] px-2 py-1 shadow-xs">
            <input
              ref={renameInputRef}
              type="text"
              value={editingTitle}
              onChange={(e) => setEditingTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  commitRename(item.id)
                } else if (e.key === "Escape") {
                  e.preventDefault()
                  cancelRename()
                }
              }}
              onBlur={() => commitRename(item.id)}
              aria-label="Rename conversation"
              className="flex-1 min-w-0 bg-transparent text-xs font-medium text-slate-900 dark:text-white outline-none py-1"
            />
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                commitRename(item.id)
              }}
              className="p-1 rounded-md text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
              aria-label="Save title"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          </div>
        </li>
      )
    }

    return (
      <li
        key={item.id}
        className={cn(
          "group relative flex items-center rounded-xl transition-all duration-150",
          isActive
            ? cn(
                accentConfig.activeBg,
                accentConfig.activeBorder,
                "border shadow-xs"
              )
            : "border border-transparent hover:bg-slate-200/60 dark:hover:bg-white/[0.04]"
        )}
      >
        {isActive && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-[3px] rounded-r-full bg-[var(--accent-primary)]"
          />
        )}

        <button
          type="button"
          onClick={() => onSelectConversation(item.id)}
          aria-current={isActive ? "page" : undefined}
          className={cn(
            "flex flex-1 items-center gap-2.5 overflow-hidden px-3 py-2 text-left text-xs transition-colors cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]",
            isActive
              ? cn(accentConfig.activeText, "font-semibold")
              : "font-medium text-slate-600 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white"
          )}
        >
          {isLoadingThis ? (
            <Loader2 className={cn("h-3.5 w-3.5 shrink-0 animate-spin", accentConfig.activeText)} />
          ) : item.isPinned ? (
            <Pin className="h-3.5 w-3.5 shrink-0 text-amber-500 dark:text-amber-400 fill-amber-400/30 rotate-45" />
          ) : (
            <MessageSquare
              className={cn(
                "h-3.5 w-3.5 shrink-0 transition-colors",
                isActive ? accentConfig.activeText : "text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300"
              )}
            />
          )}
          <span className="truncate">{item.title}</span>
        </button>

        {/* Dropdown Options on hover/focus/open */}
        <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 has-[[data-state=open]]:opacity-100 transition-opacity shrink-0 pr-1.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 p-0 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/80 dark:hover:bg-white/10"
                title="Conversation options"
                aria-label={`Options for ${item.title}`}
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="right" side="auto" className="w-36 min-w-[8.5rem] z-50">
              <DropdownMenuItem
                onClick={() => onTogglePinConversation?.(item.id, !item.isPinned)}
              >
                <Pin
                  className={cn(
                    "h-3.5 w-3.5 mr-2",
                    item.isPinned ? "text-amber-400 fill-amber-400/40 rotate-45" : "text-slate-400"
                  )}
                />
                <span>{item.isPinned ? "Unpin" : "Pin"}</span>
              </DropdownMenuItem>
              {onRenameConversation && (
                <DropdownMenuItem onClick={() => startRename(item.id, item.title)}>
                  <Edit3 className="h-3.5 w-3.5 mr-2 text-slate-400" />
                  <span>Rename</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={() => onDeleteConversation(item.id)}
                className="text-rose-500 dark:text-rose-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/10"
              >
                <Trash2 className="h-3.5 w-3.5 mr-2" />
                <span>Delete</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </li>
    )
  }

  return (
    <div className="flex h-full w-full flex-col bg-slate-50/90 dark:bg-[#06090F] px-3.5 py-3.5 text-slate-800 dark:text-slate-200 select-none">
      {/* Top Header & Primary Actions */}
      <div className="shrink-0">
        {/* Branding */}
        <div className="flex items-center justify-between pb-3.5 pr-7 md:pr-0">
          <Link
            href="/chat"
            onClick={() => {
              if (!isDocumentsRoute) onNewChat()
              onCloseMobile?.()
            }}
            className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] rounded-xl"
          >
            <div className={cn("h-8 w-8 rounded-xl p-[1.5px] shadow-sm flex items-center justify-center transition-transform group-hover:scale-105", accentConfig.gradient)}>
              <div className="h-full w-full rounded-[10px] bg-white dark:bg-[#06090F] flex items-center justify-center">
                <Sparkles className={cn("h-4 w-4", accentConfig.activeText)} />
              </div>
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                  Nexora AI
                </span>
                <span className={cn("text-[9px] font-mono font-bold uppercase px-1.5 py-0.2 rounded-full border", accentConfig.badgeBg, accentConfig.badgeText, accentConfig.activeBorder)}>
                  Pro
                </span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                Agentic Workspace
              </p>
            </div>
          </Link>
        </div>

        {/* New Chat Button */}
        <Button
          onClick={onNewChat}
          className={cn(
            "w-full mb-2 flex items-center justify-center gap-2 rounded-xl h-9.5 px-3.5 text-xs font-semibold text-white shadow-sm hover:shadow-md active:scale-[0.98] transition-all cursor-pointer border-0",
            accentConfig.gradient,
            accentConfig.hoverGradient
          )}
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>New Chat</span>
        </Button>

        {/* Secondary Route: Uploaded Documents */}
        <Link
          href="/chat/documents"
          onClick={() => onCloseMobile?.()}
          className={cn(
            "w-full mb-3 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-all border",
            isDocumentsRoute
              ? cn(accentConfig.activeBg, accentConfig.activeText, accentConfig.activeBorder, "shadow-xs font-semibold")
              : "border-slate-200/80 dark:border-white/[0.07] bg-white/70 dark:bg-white/[0.02] text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-white"
          )}
        >
          <FileText
            className={cn(
              "h-3.5 w-3.5 shrink-0",
              isDocumentsRoute ? accentConfig.activeText : "text-slate-500 dark:text-slate-400"
            )}
          />
          <span>Uploaded Documents</span>
        </Link>

        {/* Search Bar */}
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search chats..."
            aria-label="Search conversations"
            className="h-8.5 pl-8 pr-8 text-xs rounded-xl bg-white dark:bg-white/[0.03] border-slate-200/90 dark:border-white/[0.08] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-2xs focus-visible:ring-1 focus-visible:ring-[var(--accent-primary)]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Conversations List */}
      <nav
        aria-label="Chat history"
        className="flex-1 min-h-0 overflow-y-auto -mx-1 px-1 pb-6 scrollbar-thin"
      >
        {filtered.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {searchQuery ? "No matching chats" : "No conversations yet"}
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className={cn("mt-2 text-[11px] font-medium hover:underline cursor-pointer", accentConfig.activeText)}
              >
                Clear search
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Pinned Section */}
            {pinnedItems.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400/90">
                  <Pin className="h-2.5 w-2.5 rotate-45 fill-amber-400/40" />
                  <span>Pinned</span>
                  <Badge
                    variant="default"
                    className="ml-auto text-[9px] px-1.5 py-0 h-4 rounded-full bg-amber-500/10 dark:bg-amber-400/10 text-amber-600 dark:text-amber-300 font-mono border-amber-500/20 dark:border-amber-400/20"
                  >
                    {pinnedItems.length}
                  </Badge>
                </div>
                <ul className="space-y-0.5">{pinnedItems.map(renderConversationRow)}</ul>
              </div>
            )}

            {/* Unpinned / Recent Section */}
            {unpinnedItems.length > 0 && (
              <div className="space-y-1">
                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {pinnedItems.length > 0 ? "All Chats" : "Recent"}
                </div>
                <ul className="space-y-0.5">{unpinnedItems.map(renderConversationRow)}</ul>
              </div>
            )}
          </div>
        )}
      </nav>

      {/* User Footer Profile & Quick Settings */}
      <div className="pt-3 mt-1 border-t border-slate-200/80 dark:border-white/[0.07] flex items-center justify-between gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onOpenSettings?.("account")}
          className="flex flex-1 items-center gap-2.5 overflow-hidden cursor-pointer rounded-xl p-1.5 -ml-1.5 hover:bg-slate-200/60 dark:hover:bg-white/[0.05] transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
          title="Account & Session Settings"
        >
          <div className="relative shrink-0">
            <Avatar className={cn("h-8 w-8 border", accentConfig.badgeBg, accentConfig.activeBorder)}>
              <AvatarFallback className={cn("text-xs font-bold bg-transparent", accentConfig.activeText)}>
                {userInitials}
              </AvatarFallback>
            </Avatar>
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-slate-50 dark:ring-[#06090F]"
            />
          </div>
          <div className="overflow-hidden min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {user?.email || "User Account"}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              Pro Workspace
            </p>
          </div>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <Tooltip content="Knowledge Graph & Memory" side="top">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onOpenSettings?.("memory")}
              className="h-8 w-8 rounded-xl text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-500/10 dark:hover:bg-indigo-500/15 transition-colors cursor-pointer"
              aria-label="Knowledge Graph & Memory"
            >
              <Brain className="h-4 w-4" />
            </Button>
          </Tooltip>

          <Tooltip content="Settings" side="top">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onOpenSettings?.()}
              className="h-8 w-8 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Settings"
            >
              <Settings className="h-4 w-4" />
            </Button>
          </Tooltip>
        </div>
      </div>
    </div>
  )
}

export function ChatSidebar(props: ChatSidebarProps) {
  if (props.isLoading) {
    return (
      <ChatSidebarSkeleton
        isOpenMobile={props.isOpenMobile}
        onCloseMobile={props.onCloseMobile}
        isCollapsed={props.isCollapsed}
      />
    )
  }

  return (
    <>
      {/* Desktop Sidebar (Smooth Minimize / Maximize transition) */}
      <aside
        aria-label="Workspace sidebar"
        className={cn(
          "hidden md:flex h-screen shrink-0 flex-col border-r border-slate-200/80 dark:border-white/[0.07] bg-slate-50/90 dark:bg-[#06090F] transition-[width,opacity] duration-250 ease-out overflow-hidden",
          props.isCollapsed ? "w-0 border-r-0 opacity-0 pointer-events-none" : "w-[268px] opacity-100"
        )}
      >
        <div className="w-[268px] h-full flex flex-col">
          <SidebarContent {...props} />
        </div>
      </aside>

      {/* Mobile Drawer (Sheet) */}
      {props.isOpenMobile && (
        <Sheet
          isOpen={props.isOpenMobile}
          onClose={props.onCloseMobile || (() => {})}
          side="left"
          showCloseButton={true}
          ariaLabel="Workspace navigation"
        >
          <div className="h-full w-full">
            <SidebarContent {...props} />
          </div>
        </Sheet>
      )}
    </>
  )
}
