"use client"

import React, { useState } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import remarkMath from "remark-math"
import rehypeKatex from "rehype-katex"
import { ChatMessage, SearchResultItem } from "@/types/chat"
import { GenerativeUIRenderer } from "./generative-ui"
import { AIThinking } from "./ai-thinking"
import { MessageActions } from "./message-actions"
import { Sparkles, Copy, Check, Terminal, Globe, ExternalLink, Pin, FileText, Play, Square, Tv, PanelRight, KeyRound } from "lucide-react"
import { useAppearance } from "@/components/providers/theme-provider"
import { useArtifact } from "@/components/providers/artifact-provider"
import { extractArtifactsFromContent, createArtifactFromCode } from "@/lib/artifacts"
import { ArtifactCard } from "./artifact-card"
import { useCodeRunner } from "@/hooks/use-code-runner"
import { CodeExecutionSandbox } from "./code-execution-sandbox"
import { cn } from "@/lib/utils"


interface AssistantMessageProps {
  message: ChatMessage
  onRegenerate?: () => void
  isPinned?: boolean
  onTogglePin?: () => void
}

function SourceCitations({ results }: { results: SearchResultItem[] }) {
  if (!results || results.length === 0) return null

  // Deduplicate sources by URL
  const uniqueResults = results.filter(
    (item, index, self) => index === self.findIndex((t) => t.url === item.url)
  )

  return (
    <div className="my-3 p-3 rounded-2xl bg-slate-50/90 dark:bg-[#0D131D]/90 border border-slate-200/80 dark:border-white/[0.08] shadow-xs">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-600 dark:text-teal-400 mb-2.5 font-mono">
        <Globe className="h-3.5 w-3.5" />
        <span>Grounded Web Sources ({uniqueResults.length})</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {uniqueResults.map((res, idx) => {
          let domain = res.source || "web"
          if (res.url) {
            try {
              domain = new URL(res.url).hostname.replace("www.", "")
            } catch {
              domain = res.source || "web"
            }
          }
          const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=32`

          return (
            <a
              key={idx}
              href={res.url}
              target="_blank"
              rel="noopener noreferrer"
              title={`${res.title}\n${res.url}`}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 hover:bg-slate-200/60 dark:hover:bg-white/10 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-all group shrink-0 max-w-[240px]"
            >
              <img
                src={faviconUrl}
                alt=""
                className="h-3.5 w-3.5 rounded-full shrink-0 bg-slate-200 dark:bg-slate-800"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = "none"
                }}
              />
              <span className="truncate font-medium text-[11px]">{res.title || domain}</span>
              <ExternalLink className="h-3 w-3 text-slate-500 group-hover:text-emerald-400 shrink-0 ml-auto" />
            </a>
          )
        })}
      </div>
    </div>
  )
}

function DocumentCitations({ content }: { content: string }) {
  if (!content) return null

  // Match citations like [Document: report.pdf, Page 3] or [Source 1: spec.docx, Page 2] or [contract.pdf, Page 1]
  const regex = /\[(?:(?:Source \d+|Document):\s*)?([^,\]\n]+?\.(?:pdf|docx))(?:,\s*Page\s*(\d+|N\/A))?\]/gi
  const matches = Array.from(content.matchAll(regex))

  if (matches.length === 0) return null

  const seen = new Set<string>()
  const citations: Array<{ filename: string; page?: string }> = []

  for (const m of matches) {
    const filename = m[1].trim()
    const page = m[2]
    const key = `${filename}-${page || ""}`
    if (!seen.has(key)) {
      seen.add(key)
      citations.push({ filename, page })
    }
  }

  return (
    <div className="my-3 p-3 rounded-2xl bg-slate-50/90 dark:bg-[#0D131D]/90 border border-slate-200/80 dark:border-teal-500/20 shadow-xs">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-2 font-mono">
        <FileText className="h-3.5 w-3.5" />
        <span>Grounded Document Sources ({citations.length})</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {citations.map((c, idx) => {
          const isYouTube = c.filename.toLowerCase().includes("youtube")
          const isPdf = c.filename.toLowerCase().endsWith(".pdf")
          return (
            <div
              key={idx}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-xs text-slate-700 dark:text-slate-300 shrink-0 hover:border-emerald-500/40 transition-colors"
            >
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-bold flex items-center gap-1 ${
                  isYouTube
                    ? "bg-red-500/20 text-red-500 dark:text-red-300 border border-red-500/30"
                    : isPdf
                    ? "bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/30"
                    : "bg-teal-500/20 text-teal-600 dark:text-teal-300 border border-teal-500/30"
                }`}
              >
                {isYouTube ? <Tv className="h-2.5 w-2.5 inline" /> : null}
                {isYouTube ? "YouTube" : isPdf ? "PDF" : "DOCX"}
              </span>
              <span className="truncate max-w-[200px] font-medium text-[11px] text-slate-800 dark:text-slate-200">
                {c.filename}
              </span>
              {c.page && c.page !== "N/A" && (
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                  p. {c.page}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function preprocessLaTeX(content: string): string {

  if (!content) return ""

  // Convert literal escaped "\\n" to real newlines "\n" if present from database storage
  let processed = typeof content === "string" ? content.replace(/\\n/g, "\n") : String(content)

  return processed
    // Convert display math delimiters \[ ... \] -> $$ ... $$
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, eq) => `\n$$\n${eq.trim()}\n$$\n`)
    // Convert inline math delimiters \( ... \) -> $ ... $
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, eq) => `$${eq.trim()}$`)
    // Convert bracketed single lines [ equation ] into $$ equation $$ if math characters present
    .replace(/(^|\n)\[\s*([^\[\]\n\(\)]*?(?:\\boxed|\\Rightarrow|\\pm|=|\\quad|\^|_|\+|-|\*|\/|\\cdot)[^\[\]\n]*?)\s*\](?=\n|$)/g,
      (_, p1, eq) => `${p1}\n$$\n${eq.trim()}\n$$\n`
    )
}

function CodeBlock({ language, value, messageId }: { language: string; value: string; messageId?: string }) {
  const [copied, setCopied] = useState(false)
  const { openArtifact } = useArtifact()

  const {
    status,
    statusMessage,
    runtimeMode,
    setRuntimeMode,
    logs,
    executionTimeMs,
    isRunning,
    isExecutable,
    isOpen,
    setIsOpen,
    run,
    stop,
    clearLogs,
  } = useCodeRunner({
    initialCode: value,
    language,
    defaultMode: "client",
  })

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback
    }
  }

  const handleOpenCanvas = () => {
    const artifact = createArtifactFromCode(value, language, undefined, messageId)
    openArtifact(artifact)
  }

  const handleRunToggle = () => {
    if (isRunning) {
      stop()
    } else {
      run(value)
    }
  }

  return (
    <div className="my-3 rounded-xl border border-white/10 bg-[#070A0F] overflow-hidden shadow-xl">
      <div className="flex items-center justify-between px-3.5 py-1.5 bg-white/[0.03] border-b border-white/10 text-xs text-slate-400 font-mono">
        <div className="flex items-center gap-1.5">
          <Terminal className="h-3.5 w-3.5 text-emerald-400" />
          <span>{language || "code"}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {/* Interactive Run Button for executable snippets */}
          {isExecutable && (
            <button
              type="button"
              onClick={handleRunToggle}
              className={cn(
                "flex items-center gap-1 text-[11px] transition-all cursor-pointer px-2 py-0.5 rounded border font-semibold",
                isRunning
                  ? "bg-rose-500/20 text-rose-300 border-rose-500/30 hover:bg-rose-500/30"
                  : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25 hover:shadow-sm"
              )}
              title={isRunning ? "Stop execution" : `Run ${language} code directly in sandbox`}
            >
              {isRunning ? (
                <>
                  <Square className="h-3 w-3 fill-current" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3 fill-current text-emerald-400" />
                  <span>Run</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleOpenCanvas}
            className="flex items-center gap-1 text-[11px] text-slate-300 hover:text-emerald-400 transition-colors cursor-pointer px-2 py-0.5 rounded bg-white/5 hover:bg-emerald-500/10 border border-white/10 hover:border-emerald-500/20"
            title="Open in Canvas split pane"
          >
            <PanelRight className="h-3 w-3" />
            <span>Open in Canvas</span>
          </button>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 text-[11px] hover:text-white transition-colors cursor-pointer px-2 py-0.5 rounded bg-white/5 border border-white/10"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" /> Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" /> Copy code
              </>
            )}
          </button>
        </div>
      </div>
      <div className="p-4 overflow-x-auto font-mono text-xs text-emerald-200 leading-relaxed">
        <pre>{value}</pre>
      </div>

      {/* Inline Execution Sandbox Terminal Drawer */}
      {isExecutable && isOpen && (
        <div className="border-t border-white/10">
          <CodeExecutionSandbox
            code={value}
            language={language}
            status={status}
            statusMessage={statusMessage}
            logs={logs}
            executionTimeMs={executionTimeMs}
            runtimeMode={runtimeMode}
            isRunning={isRunning}
            onRun={() => run(value)}
            onStop={stop}
            onClear={clearLogs}
            onToggleMode={setRuntimeMode}
            onClose={() => setIsOpen(false)}
            compact={true}
          />
        </div>
      )}
    </div>
  )
}

export function AssistantMessage({ message, onRegenerate, isPinned, onTogglePin }: AssistantMessageProps) {
  const { accentConfig } = useAppearance()
  const { registerArtifacts } = useArtifact()

  // Extract any embedded artifact tags (<antArtifact ...> or <artifact ...>)
  const { cleanContent, artifacts } = React.useMemo(() => {
    return extractArtifactsFromContent(message.content, message.id)
  }, [message.content, message.id])

  React.useEffect(() => {
    if (artifacts.length > 0) {
      registerArtifacts(artifacts)
    }
  }, [artifacts, registerArtifacts])

  const showThinking = Boolean(
    message.thinkingText ||
    message.isSearching ||
    message.activeAgent ||
    (message.searchResults && message.searchResults.length > 0)
  )

  return (
    <div className={`flex w-full gap-3 my-5 group ${isPinned ? "relative pl-3 before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1 before:bg-amber-400 before:rounded-full" : ""}`}>
      {/* Nexora AI Icon Avatar */}
      <div className={cn("h-8 w-8 rounded-xl p-[1.5px] shadow-sm shrink-0 flex items-center justify-center", accentConfig.gradient)}>
        <div className="h-full w-full rounded-[10.5px] bg-white dark:bg-[#090D14] flex items-center justify-center">
          <Sparkles className={cn("h-4 w-4", accentConfig.activeText)} />
        </div>
      </div>

      <div className="flex flex-1 flex-col overflow-hidden max-w-full">
        {/* Pinned, Status & Custom API Key Badges */}
        {(isPinned || message.statusLabel || message.isCustomKey) && (
          <div className="flex flex-wrap items-center gap-2 mb-2">
            {isPinned && (
              <div className="flex items-center gap-1 text-[10px] font-semibold text-amber-500 dark:text-amber-400 bg-amber-500/10 dark:bg-amber-400/10 px-2 py-0.5 rounded-md border border-amber-500/20 dark:border-amber-400/20">
                <Pin className="h-2.5 w-2.5 fill-amber-400/40 rotate-45" />
                <span>Pinned</span>
              </div>
            )}
            {message.isCustomKey && (
              <div
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/25 px-2.5 py-0.5 rounded-full shadow-xs select-none"
                title="This response was generated using your custom API key."
              >
                <KeyRound className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>This response was generated by custom API key</span>
                {message.customProvider && (
                  <span className="text-[9px] uppercase font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 tracking-wider">
                    {message.customProvider}
                  </span>
                )}
              </div>
            )}
            {message.statusLabel && (
              <div className={cn("text-xs font-mono flex items-center gap-1.5 animate-pulse", accentConfig.activeText)}>
                <span className="h-1.5 w-1.5 rounded-full bg-current"></span>
                <span>{message.statusLabel}</span>
              </div>
            )}
          </div>
        )}

        {/* Optional Thinking state & Search status */}
        {showThinking && (
          <AIThinking
            thinkingTime={message.thinkingTime}
            thinkingText={message.thinkingText}
            searchQuery={message.searchQuery}
            isSearching={message.isSearching}
            searchResults={message.searchResults}
            activeAgent={message.activeAgent}
            activeNode={message.activeNode}
          />
        )}

        {/* Grounded Web Sources Badges (ChatGPT / Perplexity style) */}
        {message.searchResults && message.searchResults.length > 0 && (
          <SourceCitations results={message.searchResults} />
        )}

        {/* Grounded Document Sources Badges (Agentic RAG) */}
        {message.content && <DocumentCitations content={message.content} />}

        {/* Extracted Artifact Cards */}
        {artifacts && artifacts.length > 0 && (
          <div className="space-y-2 my-2">
            {artifacts.map((art) => (
              <ArtifactCard key={art.id} artifact={art} />
            ))}
          </div>
        )}

        {/* Message Content */}
        {cleanContent && (
          <div className="prose dark:prose-invert max-w-none text-sm text-slate-800 dark:text-slate-100 leading-relaxed font-sans">
            <ReactMarkdown
              remarkPlugins={[remarkGfm, remarkMath]}
              rehypePlugins={[rehypeKatex]}
              components={{
                code({ node, className, children, ...props }: any) {
                  const match = /language-(\w+)/.exec(className || "")
                  const codeString = String(children).replace(/\n$/, "")
                  const isInline = !match && !codeString.includes("\n")

                  if (!isInline) {
                    return <CodeBlock language={match ? match[1] : "plaintext"} value={codeString} messageId={message.id} />
                  }

                  // Check if this inline code is a timestamp (e.g. 02:15, [02:15], 01:23:45)
                  const cleaned = codeString.replace(/[\[\]]/g, "").trim()
                  const timeMatch = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$/.exec(cleaned)
                  if (timeMatch) {
                    const hrs = timeMatch[1] ? parseInt(timeMatch[1], 10) : 0
                    const mins = parseInt(timeMatch[2], 10)
                    const secs = parseInt(timeMatch[3], 10)
                    const totalSeconds = hrs * 3600 + mins * 60 + secs

                    return (
                      <button
                        type="button"
                        onClick={() => {
                          window.dispatchEvent(
                            new CustomEvent("nexora:seek-youtube", {
                              detail: { seconds: totalSeconds },
                            })
                          )
                        }}
                        className="inline-flex items-center gap-1 bg-red-500/20 hover:bg-red-500/30 text-red-500 dark:text-red-300 hover:text-red-600 dark:hover:text-white font-mono text-xs px-1.5 py-0.5 rounded border border-red-500/40 transition-colors cursor-pointer"
                        title={`Click to jump to ${cleaned} in video`}
                      >
                        <Play className="h-2.5 w-2.5 fill-current text-red-500 dark:text-red-400" />
                        {cleaned}
                      </button>
                    )
                  }

                  return (
                    <code className={cn("bg-slate-100 dark:bg-white/10 font-mono text-xs px-1.5 py-0.5 rounded border border-slate-200 dark:border-white/10", accentConfig.activeText)} {...props}>
                      {children}
                    </code>
                  )
                },
                h1: ({ children }) => <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-4 mb-2">{children}</h1>,
                h2: ({ children }) => <h2 className="text-lg font-semibold text-slate-900 dark:text-white mt-3 mb-2">{children}</h2>,
                h3: ({ children }) => <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100 mt-3 mb-1">{children}</h3>,
                h4: ({ children }) => <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-2 mb-1">{children}</h4>,
                h5: ({ children }) => <h5 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-2 mb-1 uppercase tracking-wider">{children}</h5>,
                h6: ({ children }) => <h6 className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-1 mb-1">{children}</h6>,
                strong: ({ children }) => <strong className="font-semibold text-slate-900 dark:text-white">{children}</strong>,
                b: ({ children }) => <b className="font-semibold text-slate-900 dark:text-white">{children}</b>,
                em: ({ children }) => <em className="italic text-slate-700 dark:text-slate-300">{children}</em>,
                hr: () => <hr className="my-4 border-slate-200 dark:border-white/10" />,
                del: ({ children }) => <del className="line-through text-slate-400">{children}</del>,
                p: ({ children }) => <p className="mb-2.5 last:mb-0 leading-relaxed">{children}</p>,
                ul: ({ children }) => <ul className="list-disc pl-5 my-2 space-y-1">{children}</ul>,
                ol: ({ children }) => <ol className="list-decimal pl-5 my-2 space-y-1">{children}</ol>,
                li: ({ children }) => <li className="text-slate-700 dark:text-slate-200">{children}</li>,
                blockquote: ({ children }) => (
                  <blockquote className={cn("border-l-2 pl-3 my-2 text-slate-600 dark:text-slate-400 italic bg-slate-100/50 dark:bg-white/[0.02] py-1 rounded-r", accentConfig.activeBorder)}>
                    {children}
                  </blockquote>
                ),
                a: ({ href, children }) => {
                  const isYouTubeLink = href && (href.includes("youtube.com") || href.includes("youtu.be"))
                  const timeMatch = href && href.match(/[?&]t=(\d+)s?/)

                  return (
                    <a
                      href={href}
                      onClick={(e) => {
                        if (isYouTubeLink && timeMatch) {
                          e.preventDefault()
                          const sec = parseInt(timeMatch[1], 10)
                          window.dispatchEvent(
                            new CustomEvent("nexora:seek-youtube", {
                              detail: { seconds: sec },
                            })
                          )
                        }
                      }}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn("underline underline-offset-4 inline-flex items-center gap-1 cursor-pointer font-medium", accentConfig.activeText)}
                    >
                      {isYouTubeLink && <Play className="h-2.5 w-2.5 fill-current text-red-500 dark:text-red-400 inline" />}
                      {children}
                    </a>
                  )
                },
                table: ({ children }) => (
                  <div className="overflow-x-auto my-3 rounded-xl border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-lg">
                    <table className="w-full text-xs text-slate-800 dark:text-slate-200 border-collapse">{children}</table>
                  </div>
                ),
                thead: ({ children }) => <thead className="bg-slate-100 dark:bg-white/[0.06] border-b border-slate-200 dark:border-white/10 font-semibold">{children}</thead>,
                tbody: ({ children }) => <tbody className="divide-y divide-slate-200 dark:divide-white/5">{children}</tbody>,
                tr: ({ children }) => <tr className="hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors">{children}</tr>,
                th: ({ children }) => <th className="p-2.5 text-left font-semibold text-slate-900 dark:text-slate-200">{children}</th>,
                td: ({ children }) => <td className="p-2.5 text-slate-700 dark:text-slate-300">{children}</td>,
              }}
            >
              {preprocessLaTeX(cleanContent)}
            </ReactMarkdown>
          </div>
        )}

        {/* Generative UI Slot */}
        {message.ui && <GenerativeUIRenderer ui={message.ui} />}

        {/* Action bar */}
        {message.content && (
          <MessageActions
            content={message.content}
            onRegenerate={onRegenerate}
            isPinned={isPinned}
            onTogglePin={onTogglePin}
          />
        )}
      </div>
    </div>
  )
}
