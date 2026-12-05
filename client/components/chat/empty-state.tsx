"use client"

import React from "react"
import {
  Sparkles,
  BarChart3,
  Code2,
  Calculator,
  Rocket,
  ArrowUpRight,
  Globe,
  FileText,
  Terminal,
} from "lucide-react"
import { useAppearance } from "@/components/providers/theme-provider"
import { cn } from "@/lib/utils"

interface EmptyStateProps {
  onSelectSuggestion: (text: string) => void
}

const SUGGESTIONS = [
  {
    icon: Calculator,
    title: "Solve math & algebra",
    prompt: "Factor x^2 + 5x + 6 and calculate derivative of sin(x)*x^2",
    description: "Symbolic algebra, calculus, matrices & step-by-step proofs",
  },
  {
    icon: Code2,
    title: "Write production code",
    prompt: "Write a FastAPI endpoint with Pydantic validation.",
    description: "Clean backend APIs, React components & live sandbox execution",
  },
  {
    icon: BarChart3,
    title: "Analyze data & metrics",
    prompt: "Show me my monthly revenue.",
    description: "Interactive charts, financial insights & structured tables",
  },
  {
    icon: Rocket,
    title: "Explore workspace",
    prompt: "Show me my project overview.",
    description: "Inspect project milestones, architecture & tech stack",
  },
]

const CAPABILITIES = [
  { icon: Globe, label: "Web Search" },
  { icon: FileText, label: "Agentic RAG" },
  { icon: Terminal, label: "Code Sandbox" },
  { icon: Sparkles, label: "Generative UI" },
]

export function EmptyState({ onSelectSuggestion }: EmptyStateProps) {
  const { accentConfig } = useAppearance()

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-8 text-center max-w-2xl mx-auto my-auto animate-in fade-in-0 zoom-in-95 duration-300">
      {/* Ambient Hero Icon */}
      <div className="relative mb-5">
        <div
          aria-hidden="true"
          className="absolute -inset-3 rounded-full blur-2xl opacity-35"
          style={{ background: "var(--accent-glow)" }}
        />
        <div className={cn("relative h-12 w-12 rounded-2xl p-[1.5px] shadow-lg", accentConfig.gradient)}>
          <div className="h-full w-full rounded-[14.5px] bg-white dark:bg-[#090D14] flex items-center justify-center">
            <Sparkles className={cn("h-5 w-5", accentConfig.activeText)} />
          </div>
        </div>
      </div>

      {/* Header text */}
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-2">
        How can I help you today?
      </h1>
      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mb-5 leading-relaxed">
        Ask questions, analyze documents or YouTube videos, run code, and generate interactive UI.
      </p>

      {/* Capability Pills */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 mb-8">
        {CAPABILITIES.map((cap) => {
          const CapIcon = cap.icon
          return (
            <span
              key={cap.label}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100/90 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/[0.07]"
            >
              <CapIcon className={cn("h-3 w-3", accentConfig.activeText)} />
              {cap.label}
            </span>
          )
        })}
      </div>

      {/* Suggestion cards grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
        {SUGGESTIONS.map((item, idx) => {
          const Icon = item.icon
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectSuggestion(item.prompt)}
              className="group relative flex flex-col items-start p-4 rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white/90 dark:bg-[#0D131D]/75 hover:bg-white dark:hover:bg-[#111927] hover:border-slate-300 dark:hover:border-white/15 hover:-translate-y-0.5 transition-all duration-200 text-left cursor-pointer shadow-xs hover:shadow-md dark:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
            >
              <div className="flex w-full items-center justify-between mb-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      "p-1.5 rounded-xl transition-transform duration-200 group-hover:scale-105",
                      accentConfig.badgeBg,
                      accentConfig.activeText
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 group-hover:text-slate-950 dark:group-hover:text-white transition-colors">
                    {item.title}
                  </span>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600 group-hover:text-slate-600 dark:group-hover:text-slate-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                {item.description}
              </p>
            </button>
          )
        })}
      </div>
    </div>
  )
}
