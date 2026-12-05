"use client"

import React from "react"
import { ArrowDown } from "lucide-react"

interface ScrollToBottomProps {
  onClick: () => void
  visible?: boolean
  className?: string
}

export function ScrollToBottom({ onClick, visible = true, className }: ScrollToBottomProps) {
  if (!visible) return null

  return (
    <button
      type="button"
      onClick={onClick}
      className={
        className ||
        "absolute bottom-5 right-6 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 dark:border-white/12 bg-white/95 dark:bg-[#0D131D]/95 text-slate-600 dark:text-slate-200 shadow-lg dark:shadow-xl backdrop-blur-xl hover:bg-slate-100 dark:hover:bg-white/15 hover:text-slate-950 dark:hover:text-white transition-all transform hover:scale-105 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
      }
      aria-label="Scroll to bottom"
    >
      <ArrowDown className="h-4 w-4" />
    </button>
  )
}
