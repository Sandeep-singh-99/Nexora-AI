"use client"

import React from "react"
import { useArtifact } from "@/components/providers/artifact-provider"
import { useAppearance } from "@/components/providers/theme-provider"
import {
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Sparkles,
  ChevronDown,
  Cpu,
  Zap,
  KeyRound,
  Check,
  SquarePen,
  Pin,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tooltip } from "@/components/ui/tooltip"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { useCustomApiKeys } from "@/lib/custom-keys"
import { cn } from "@/lib/utils"

export interface ChatHeaderProps {
  onToggleSidebar: () => void
  isSidebarOpen?: boolean
  onToggleMobileSidebar?: () => void
  onNewChat?: () => void
  selectedModel?: string
  setSelectedModel?: (model: string) => void
  pinnedCount?: number
  pinnedItems?: any[]
  onSelectPinnedMessage?: (messageId: string) => void
  documentsCount?: number
  onOpenDocuments?: () => void
  activeDocument?: any
  onClearActiveDocument?: () => void
  onOpenSettings?: (tab?: "appearance" | "account" | "keys" | "memory" | "data" | "security") => void
}

const MODELS = [
  {
    id: "groq",
    name: "Groq",
    modelName: "Llama 3.3 70B",
    speed: "Ultra-fast",
    icon: Zap,
    description: "Lightning-fast inference powered by Groq LPU engine",
  },
  {
    id: "gemini",
    name: "Google Gemini",
    modelName: "Gemini 2.0 Flash",
    speed: "High Speed",
    icon: Sparkles,
    description: "Multimodal reasoning & massive context",
  },
  {
    id: "openai",
    name: "OpenAI",
    modelName: "GPT-4o Mini",
    speed: "Standard",
    icon: Cpu,
    description: "High-capability reasoning and instruction following",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    modelName: "DeepSeek R1",
    speed: "Reasoning",
    icon: Cpu,
    description: "Open-weights reasoning model via OpenRouter API",
  },
]

export function ChatHeader({
  onToggleSidebar,
  isSidebarOpen = true,
  onToggleMobileSidebar,
  onNewChat,
  selectedModel = "groq",
  setSelectedModel,
  pinnedCount = 0,
  pinnedItems = [],
  onSelectPinnedMessage,
  onOpenSettings,
}: ChatHeaderProps) {
  const handleToggle = onToggleSidebar || onToggleMobileSidebar || (() => {})
  const { isOpen: isCanvasOpen, toggleCanvas, artifacts } = useArtifact()
  const { accentConfig } = useAppearance()
  const { hasChatKey } = useCustomApiKeys()

  const currentModelConfig =
    MODELS.find((m) => m.id === selectedModel) ||
    MODELS.find((m) => selectedModel.toLowerCase().includes(m.id)) || {
      id: selectedModel,
      name: selectedModel.includes("gemini")
        ? "Google Gemini"
        : selectedModel.includes("gpt") || selectedModel.includes("openai")
        ? "OpenAI"
        : selectedModel.includes("deepseek") || selectedModel.includes("qwen")
        ? "OpenRouter"
        : "Groq",
      modelName: selectedModel,
      speed: "Custom",
      icon: Cpu,
      description: "Custom user-selected model",
    }
  const IconComponent = currentModelConfig.icon

  return (
    <header className="sticky top-0 z-30 flex h-[52px] w-full items-center justify-between border-b border-slate-200/80 dark:border-white/[0.06] bg-white/80 dark:bg-[#090D14]/80 px-3 sm:px-4 backdrop-blur-xl shrink-0 transition-colors">
      <div className="flex items-center gap-2">
        <Tooltip
          content={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          side="bottom"
        >
          <Button
            variant="ghost"
            size="icon"
            onClick={handleToggle}
            className="h-8 w-8 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.08] rounded-xl cursor-pointer transition-colors"
            aria-label={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          >
            {isSidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" />
            )}
          </Button>
        </Tooltip>

        {/* Quick New Chat button when sidebar is collapsed on desktop */}
        {!isSidebarOpen && onNewChat && (
          <Tooltip content="New Chat" side="bottom">
            <Button
              variant="ghost"
              size="icon"
              onClick={onNewChat}
              className="hidden md:inline-flex h-8 w-8 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.08] rounded-xl cursor-pointer transition-colors"
              aria-label="Start new chat"
            >
              <SquarePen className="h-4 w-4" />
            </Button>
          </Tooltip>
        )}

        {/* Model Selector Dropdown (Per-Session Model Preference) */}
        {setSelectedModel && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-2 h-8 px-2.5 rounded-xl border border-slate-200/90 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/20 bg-slate-50/90 dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.06] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-all cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
              >
                <span className={cn("flex h-5 w-5 items-center justify-center rounded-md", accentConfig.badgeBg)}>
                  <IconComponent className={cn("h-3 w-3", accentConfig.activeText)} />
                </span>
                <span className="truncate max-w-[140px] sm:max-w-[220px]">
                  {currentModelConfig.name}{" "}
                  <span className="text-slate-400 dark:text-slate-500 font-normal hidden sm:inline">
                    · {currentModelConfig.modelName}
                  </span>
                </span>
                {hasChatKey && (
                  <Badge className="text-[9px] px-1.5 py-0 h-4 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                    BYOK
                  </Badge>
                )}
                <ChevronDown className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="left" className="w-72 p-1.5 z-50">
              <div className="px-2.5 py-1.5 text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                Select Model for this Chat
              </div>

              {MODELS.map((item) => {
                const isSelected = item.id === selectedModel
                const ItemIcon = item.icon
                return (
                  <DropdownMenuItem
                    key={item.id}
                    onClick={() => setSelectedModel(item.id)}
                    className={cn(
                      "flex items-start justify-between p-2 rounded-xl cursor-pointer transition-colors",
                      isSelected && accentConfig.activeBg
                    )}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={cn(
                          "mt-0.5 p-1.5 rounded-lg",
                          isSelected
                            ? cn(accentConfig.badgeBg, accentConfig.activeText)
                            : "bg-slate-100 dark:bg-white/[0.07] text-slate-600 dark:text-slate-300"
                        )}
                      >
                        <ItemIcon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {item.name}
                          </span>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                            {item.modelName}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight line-clamp-1 mt-0.5">
                          {item.description}
                        </p>
                      </div>
                    </div>
                    {isSelected && (
                      <Check className={cn("h-4 w-4 shrink-0 ml-2 mt-1", accentConfig.activeText)} />
                    )}
                  </DropdownMenuItem>
                )
              })}

              <Separator className="my-1.5 bg-slate-200 dark:bg-white/10" />

              <DropdownMenuItem
                onClick={() => onOpenSettings?.("keys")}
                className="flex items-center justify-between p-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <KeyRound className={cn("h-3.5 w-3.5", accentConfig.activeText)} />
                  <span>Custom API Keys (BYOK)...</span>
                </div>
                {hasChatKey ? (
                  <Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4 text-emerald-500 border-emerald-500/30">
                    Active
                  </Badge>
                ) : (
                  <span className="text-[10px] text-slate-400">Default</span>
                )}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Right side: Pinned messages + Canvas toggle */}
      <div className="flex items-center gap-2">
        {pinnedCount > 0 && onSelectPinnedMessage && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-1.5 h-8 px-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 hover:bg-amber-500/15 text-xs font-medium text-amber-600 dark:text-amber-300 transition-colors cursor-pointer"
                aria-label={`${pinnedCount} pinned messages`}
              >
                <Pin className="h-3.5 w-3.5 rotate-45 fill-amber-400/30" />
                <span className="hidden sm:inline">Pinned</span>
                <span className="font-mono text-[10px] font-bold">{pinnedCount}</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="right" className="w-64 p-1.5 z-50">
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Pinned Messages
              </div>
              {pinnedItems.map((pin: any) => (
                <DropdownMenuItem
                  key={pin.id || pin.message_id}
                  onClick={() => onSelectPinnedMessage(pin.message_id)}
                  className="flex items-center gap-2 p-2 rounded-lg text-xs cursor-pointer"
                >
                  <Pin className="h-3 w-3 text-amber-500 shrink-0 rotate-45" />
                  <span className="truncate">
                    {pin.content_preview || pin.title || "Jump to pinned message"}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {artifacts.length > 0 && (
          <Tooltip content={isCanvasOpen ? "Hide Canvas" : "Open Canvas"} side="bottom">
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleCanvas}
              className={cn(
                "h-8 px-2.5 text-xs font-medium rounded-xl cursor-pointer transition-all flex items-center gap-1.5 border",
                isCanvasOpen
                  ? cn(accentConfig.activeBg, accentConfig.activeText, accentConfig.activeBorder)
                  : "border-slate-200/80 dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.08]"
              )}
            >
              {isCanvasOpen ? (
                <PanelRightClose className={cn("h-4 w-4", accentConfig.activeText)} />
              ) : (
                <PanelRightOpen className="h-4 w-4" />
              )}
              <span className="font-medium">Canvas</span>
              <span
                className={cn(
                  "px-1.5 py-0 rounded-full text-[10px] font-mono font-bold",
                  accentConfig.badgeBg,
                  accentConfig.badgeText
                )}
              >
                {artifacts.length}
              </span>
            </Button>
          </Tooltip>
        )}
      </div>
    </header>
  )
}
