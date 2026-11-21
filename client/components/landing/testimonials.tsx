"use client";

import * as React from "react";
import { Marquee } from "@/components/ui/marquee";
import { NoiseTexture } from "@/components/ui/noise-texture";
import { TESTIMONIALS, type TestimonialItem } from "@/lib/constants";
import { Star, Sparkles } from "lucide-react";

const EXTENDED_TESTIMONIALS: TestimonialItem[] = [
  ...TESTIMONIALS.map((t, idx) => ({
    ...t,
    avatarBg: idx === 0 ? "from-zinc-700 to-zinc-950" : idx === 1 ? "from-zinc-800 to-zinc-600" : "from-zinc-600 to-zinc-900",
  })),
  {
    quote:
      "The YouTube video RAG with clickable timestamps saves our engineering team hours of manual note-taking and video scrubbing every week.",
    name: "Elena Rostova",
    role: "Senior AI Researcher",
    company: "Aether Dynamics",
    initials: "ER",
    avatarBg: "from-zinc-700 to-zinc-900",
  },
  {
    quote:
      "Having full in-memory document processing without permanent disk storage gave our compliance and legal teams instant confidence.",
    name: "Marcus Vance",
    role: "VP of Security",
    company: "FinScale Corp",
    initials: "MV",
    avatarBg: "from-zinc-800 to-zinc-950",
  },
  {
    quote:
      "Streaming interactive KaTeX formulas and Generative UI widgets directly in chat completely redefines how we solve applied physics problems.",
    name: "Dr. Aris Thorne",
    role: "Computational Scientist",
    company: "Horizon Institute",
    initials: "AT",
    avatarBg: "from-zinc-600 to-zinc-900",
  },
];

export function Testimonials() {
  const firstRow = EXTENDED_TESTIMONIALS.slice(0, 3);
  const secondRow = EXTENDED_TESTIMONIALS.slice(3, 6);

  return (
    <section
      aria-label="User Testimonials"
      className="relative py-24 sm:py-32 bg-[#05070B] overflow-hidden border-t border-white/[0.06]"
    >
      <NoiseTexture noiseOpacity={0.04} className="z-0" />

      {/* Ambient background glow */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-white/5 rounded-full blur-[140px] pointer-events-none z-0"
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-14 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/15 bg-white/5 text-xs font-semibold text-zinc-200 mb-4">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Social Proof & Community</span>
        </div>
        <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
          Loved by Builders,{" "}
          <span className="bg-gradient-to-r from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
            Researchers & Teams
          </span>
        </h2>
        <p className="mt-4 text-base sm:text-lg text-slate-300/80 max-w-2xl mx-auto">
          See why fast-moving engineering teams and researchers rely on Nexora AI every day.
        </p>
      </div>

      {/* Marquee Row 1 */}
      <div className="relative z-10 flex flex-col gap-6">
        <div className="relative w-full overflow-hidden">
          <div className="pointer-events-none absolute inset-y-0 left-0 w-24 sm:w-40 bg-gradient-to-r from-[#05070B] to-transparent z-10" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-24 sm:w-40 bg-gradient-to-l from-[#05070B] to-transparent z-10" />

          <Marquee pauseOnHover className="[--duration:40s]">
            {firstRow.map((review) => (
              <div
                key={review.name}
                className="relative w-80 sm:w-96 rounded-2xl border border-white/[0.08] bg-[#0A0F18]/90 p-6 backdrop-blur-md transition-all hover:border-white/30 hover:bg-[#0D1522]"
              >
                <div className="flex items-center gap-1 text-white mb-3">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-white text-white" />
                  ))}
                </div>

                <p className="text-sm text-slate-300 leading-relaxed italic mb-5">
                  &ldquo;{review.quote}&rdquo;
                </p>

                <div className="flex items-center gap-3 pt-3 border-t border-white/[0.06]">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr ${review.avatarBg} text-white font-bold text-xs shadow-md border border-white/10`}
                  >
                    {review.initials}
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-sm font-semibold text-white">
                      {review.name}
                    </span>
                    <span className="text-xs text-slate-400">
                      {review.role} • {review.company}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </Marquee>
        </div>

        {/* Marquee Row 2 (Reversed) */}
        <div className="relative w-full overflow-hidden">
          <div className="pointer-events-none absolute inset-y-0 left-0 w-24 sm:w-40 bg-gradient-to-r from-[#05070B] to-transparent z-10" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-24 sm:w-40 bg-gradient-to-l from-[#05070B] to-transparent z-10" />

          <Marquee reverse pauseOnHover className="[--duration:45s]">
            {secondRow.map((review) => (
              <div
                key={review.name}
                className="relative w-80 sm:w-96 rounded-2xl border border-white/[0.08] bg-[#0A0F18]/90 p-6 backdrop-blur-md transition-all hover:border-white/30 hover:bg-[#0D1522]"
              >
                <div className="flex items-center gap-1 text-white mb-3">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-white text-white" />
                  ))}
                </div>

                <p className="text-sm text-slate-300 leading-relaxed italic mb-5">
                  &ldquo;{review.quote}&rdquo;
                </p>

                <div className="flex items-center gap-3 pt-3 border-t border-white/[0.06]">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr ${review.avatarBg} text-white font-bold text-xs shadow-md border border-white/10`}
                  >
                    {review.initials}
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-sm font-semibold text-white">
                      {review.name}
                    </span>
                    <span className="text-xs text-slate-400">
                      {review.role} • {review.company}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </Marquee>
        </div>
      </div>
    </section>
  );
}
