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
    <section aria-label="Key Metrics" className="relative py-16 sm:py-20 bg-[#0A0A0A] overflow-hidden border-b border-white/[0.06]">
      <NoiseTexture noiseOpacity={0.04} className="z-0" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="group relative flex flex-col rounded-2xl border border-white/[0.08] bg-[#141414] p-6 backdrop-blur-md transition-all duration-300 hover:border-[#10B981]/40 hover:bg-[#1a1a1a]"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#10B981] group-hover:scale-105 transition-transform">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-[11px] font-semibold text-[#10B981] bg-[#10B981]/15 px-2 py-0.5 rounded-full border border-[#10B981]/30">
                    Live Verified
                  </span>
                </div>

                <div className="text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tracking-tight flex items-baseline gap-0.5">
                  {stat.prefix && <span className="text-[#10B981] font-bold">{stat.prefix}</span>}
                  <NumberTicker
                    value={stat.value}
                    decimalPlaces={stat.decimalPlaces || 0}
                    className="text-[#FFFFFF] font-extrabold"
                  />
                  <span className="text-[#10B981] font-bold">{stat.suffix}</span>
                </div>

                <h3 className="mt-2 text-base font-semibold text-[#FFFFFF]">
                  {stat.label}
                </h3>
                <p className="mt-1 text-xs text-[#D1FAE5]/70 leading-relaxed">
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
