"use client";

import * as React from "react"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"

interface SheetProps {
  isOpen: boolean
  onClose: () => void
  children: React.ReactNode
  side?: "left" | "right"
  className?: string
  showCloseButton?: boolean
  ariaLabel?: string
}

export function Sheet({
  isOpen,
  onClose,
  children,
  side = "right",
  className,
  showCloseButton = true,
  ariaLabel = "Drawer",
}: SheetProps) {
  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden"
    } else {
      document.body.style.overflow = ""
    }
    return () => {
      document.body.style.overflow = ""
    }
  }, [isOpen])

  React.useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const isLeft = side === "left"

  return (
    <div
      className={cn("fixed inset-0 z-50 flex", isLeft ? "justify-start" : "justify-end")}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
        aria-hidden="true"
      />
      {/* Content */}
      <div
        className={cn(
          "relative z-50 h-full w-4/5 max-w-[300px] bg-slate-50 dark:bg-[#06090F] shadow-2xl transition-transform duration-300 flex flex-col justify-between animate-in",
          isLeft
            ? "border-r border-slate-200/80 dark:border-white/[0.08] slide-in-from-left"
            : "border-l border-slate-200/80 dark:border-white/[0.08] slide-in-from-right p-6",
          className
        )}
      >
        {showCloseButton && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3.5 right-3.5 z-50 rounded-lg p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <div className={cn("flex-1 h-full w-full overflow-hidden", isLeft ? "" : "mt-8")}>{children}</div>
      </div>
    </div>
  )
}
