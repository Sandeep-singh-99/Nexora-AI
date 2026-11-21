"use client";

import * as React from "react";
import { Marquee } from "@/components/ui/marquee";
import {
  Bot,
  Database,
  Tv,
  Search,
  Calculator,
  ShieldCheck,
  LayoutDashboard,
  Cpu,
  Sparkles,
  Zap,
} from "lucide-react";

interface TechItem {
  name: string;
  category: string;
  icon: React.ElementType;
}

const TECH_STACK: TechItem[] = [
  { name: "LangGraph 1.2", category: "Agent Orchestration", icon: Bot },
  { name: "pgvector 768-dim", category: "HNSW Embeddings", icon: Database },
  { name: "YouTube Video RAG", category: "Interactive Timestamps", icon: Tv },
  { name: "Tavily Search API", category: "Live Web Grounding", icon: Search },
  { name: "SymPy Engine", category: "Symbolic Mathematics", icon: Calculator },
  { name: "Generative UI Cards", category: "Dynamic Streaming", icon: LayoutDashboard },
  { name: "Dual-Layer Guardrails", category: "PII & Safety Shield", icon: ShieldCheck },
  { name: "In-Memory Storage", category: "Ephemeral Privacy", icon: Cpu },
  { name: "Gemini 1.5 Pro/Flash", category: "Multimodal Core", icon: Sparkles },
  { name: "Fast Latency Engine", category: "< 120ms Retrieval", icon: Zap },
];

export function TechMarquee() {
  return (
    <div className="relative w-full border-y border-white/[0.08] bg-[#0A0A0A] py-8 overflow-hidden">
      {/* Subtle edge fades */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-24 sm:w-40 bg-gradient-to-r from-[#0A0A0A] to-transparent z-10" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-24 sm:w-40 bg-gradient-to-l from-[#0A0A0A] to-transparent z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-5 text-center">
        <p className="text-xs uppercase tracking-wider text-[#D1FAE5]/70 font-semibold">
          Powered by state-of-the-art AI infrastructure & agents
        </p>
      </div>

      <Marquee pauseOnHover className="[--duration:35s]">
        {TECH_STACK.map((tech) => {
          const Icon = tech.icon;
          return (
            <div
              key={tech.name}
              className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-[#141414] px-4 py-2.5 shadow-sm backdrop-blur-sm transition-all hover:border-[#10B981]/40 hover:bg-[#1a1a1a]"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#10B981]/15 text-[#10B981]">
                <Icon className="h-4 w-4" />
              </div>
              <div className="flex flex-col text-left">
                <span className="text-xs font-semibold text-[#FFFFFF] tracking-tight">
                  {tech.name}
                </span>
                <span className="text-[10px] text-[#D1FAE5]/70 font-medium">
                  {tech.category}
                </span>
              </div>
            </div>
          );
        })}
      </Marquee>
    </div>
  );
}
