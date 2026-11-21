"use client";

import * as React from "react";
import { NumberTicker } from "@/components/ui/number-ticker";
import { NoiseTexture } from "@/components/ui/noise-texture";
import { Zap, ShieldCheck, Bot, CheckCircle2 } from "lucide-react";

export function Stats() {
  const stats = [
    {
      value: 120,
      suffix: "ms",
      prefix: "< ",
      label: "Vector Retrieval",
      description: "Fast cosine similarity search on pgvector HNSW indexes",
      icon: Zap,
    },
    {
      value: 100,
      suffix: "%",
      prefix: "",
      label: "In-Memory Privacy",
      description: "Zero permanent disk footprints for uploaded docs & files",
      icon: ShieldCheck,
    },
    {
      value: 4,
      suffix: "+",
      prefix: "",
      label: "Specialized Agents",
      description: "Chat, Coding, Math, and Live Web Grounding agents",
      icon: Bot,
    },
    {
      value: 99.9,
      decimalPlaces: 1,
      suffix: "%",
      prefix: "",
      label: "Uptime Reliability",
      description: "High-concurrency streaming response architecture",
      icon: CheckCircle2,
    },
  ];

  return (
    <section aria-label="Key Metrics" className="relative py-16 sm:py-20 bg-[#05070B] overflow-hidden border-b border-white/[0.06]">
      <NoiseTexture noiseOpacity={0.04} className="z-0" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((stat, i) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="group relative flex flex-col rounded-2xl border border-white/[0.08] bg-[#080D15]/80 p-6 backdrop-blur-md transition-all duration-300 hover:border-white/30 hover:bg-[#0B121E]"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white group-hover:scale-105 transition-transform">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-[11px] font-semibold text-zinc-300 bg-white/10 px-2 py-0.5 rounded-full border border-white/15">
                    Live Verified
                  </span>
                </div>

                <div className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight flex items-baseline gap-0.5">
                  {stat.prefix && <span className="text-white font-bold">{stat.prefix}</span>}
                  <NumberTicker
                    value={stat.value}
                    decimalPlaces={stat.decimalPlaces || 0}
                    className="text-white font-extrabold"
                  />
                  <span className="text-zinc-400 font-bold">{stat.suffix}</span>
                </div>

                <h3 className="mt-2 text-base font-semibold text-slate-200">
                  {stat.label}
                </h3>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                  {stat.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
