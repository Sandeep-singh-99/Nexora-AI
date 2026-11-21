"use client";

import * as React from "react";
import { Marquee } from "@/components/ui/marquee";
import { NoiseTexture } from "@/components/ui/noise-texture";
import { TESTIMONIALS, type TestimonialItem } from "@/lib/constants";
import { Star, Sparkles } from "lucide-react";

const EXTENDED_TESTIMONIALS: TestimonialItem[] = [
  ...TESTIMONIALS.map((t, idx) => ({
    ...t,
    avatarBg: idx === 0 ? "from-[#10B981] to-[#059669]" : idx === 1 ? "from-[#059669] to-[#047857]" : "from-[#10B981] to-[#065F46]",
  })),
  {
    quote:
      "The YouTube video RAG with clickable timestamps saves our engineering team hours of manual note-taking and video scrubbing every week.",
    name: "Elena Rostova",
    role: "Senior AI Researcher",
    company: "Aether Dynamics",
    initials: "ER",
    avatarBg: "from-[#10B981] to-[#059669]",
  },
  {
    quote:
      "Having full in-memory document processing without permanent disk storage gave our compliance and legal teams instant confidence.",
    name: "Marcus Vance",
    role: "VP of Security",
    company: "FinScale Corp",
    initials: "MV",
    avatarBg: "from-[#059669] to-[#047857]",
  },
  {
    quote:
      "Streaming interactive KaTeX formulas and Generative UI widgets directly in chat completely redefines how we solve applied physics problems.",
    name: "Dr. Aris Thorne",
    role: "Computational Scientist",
    company: "Horizon Institute",
    initials: "AT",
    avatarBg: "from-[#10B981] to-[#065F46]",
  },
];

export function Testimonials() {
  const firstRow = EXTENDED_TESTIMONIALS.slice(0, 3);
  const secondRow = EXTENDED_TESTIMONIALS.slice(3, 6);

  return (
    <section
      aria-label="User Testimonials"
      className="relative py-24 sm:py-32 bg-[#0A0A0A] overflow-hidden border-t border-white/[0.06]"
    >
      <NoiseTexture noiseOpacity={0.04} className="z-0" />

      {/* Ambient background glow */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-[#10B981]/10 rounded-full blur-[140px] pointer-events-none z-0"
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-14 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#10B981]/30 bg-[#10B981]/15 text-xs font-semibold text-[#D1FAE5] mb-4 shadow-[0_0_15px_rgba(16,185,129,0.15)]">
          <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
          <span>Social Proof & Community</span>
        </div>
        <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#FFFFFF]">
          Loved by Builders,{" "}
          <span className="bg-gradient-to-r from-white via-[#D1FAE5] to-[#10B981] bg-clip-text text-transparent">
            Researchers & Teams
          </span>
        </h2>
        <p className="mt-4 text-base sm:text-lg text-[#D1FAE5]/85 max-w-2xl mx-auto">
          See why fast-moving engineering teams and researchers rely on Nexora AI every day.
        </p>
      </div>

      {/* Marquee Row 1 */}
      <div className="relative z-10 flex flex-col gap-6">
        <div className="relative w-full overflow-hidden">
          <div className="pointer-events-none absolute inset-y-0 left-0 w-24 sm:w-40 bg-gradient-to-r from-[#0A0A0A] to-transparent z-10" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-24 sm:w-40 bg-gradient-to-l from-[#0A0A0A] to-transparent z-10" />

          <Marquee pauseOnHover className="[--duration:40s]">
            {firstRow.map((review) => (
              <div
                key={review.name}
                className="relative w-80 sm:w-96 rounded-2xl border border-white/[0.08] bg-[#141414] p-6 backdrop-blur-md transition-all hover:border-[#10B981]/40 hover:bg-[#181818]"
              >
                <div className="flex items-center gap-1 text-[#10B981] mb-3">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-[#10B981] text-[#10B981]" />
                  ))}
                </div>

                <p className="text-sm text-[#D1FAE5]/90 leading-relaxed italic mb-5">
                  &ldquo;{review.quote}&rdquo;
                </p>

                <div className="flex items-center gap-3 pt-3 border-t border-white/[0.06]">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr ${review.avatarBg} text-white font-bold text-xs shadow-md border border-[#10B981]/30`}
                  >
                    {review.initials}
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-sm font-semibold text-[#FFFFFF]">
                      {review.name}
                    </span>
                    <span className="text-xs text-[#D1FAE5]/60">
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
          <div className="pointer-events-none absolute inset-y-0 left-0 w-24 sm:w-40 bg-gradient-to-r from-[#0A0A0A] to-transparent z-10" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-24 sm:w-40 bg-gradient-to-l from-[#0A0A0A] to-transparent z-10" />

          <Marquee reverse pauseOnHover className="[--duration:45s]">
            {secondRow.map((review) => (
              <div
                key={review.name}
                className="relative w-80 sm:w-96 rounded-2xl border border-white/[0.08] bg-[#141414] p-6 backdrop-blur-md transition-all hover:border-[#10B981]/40 hover:bg-[#181818]"
              >
                <div className="flex items-center gap-1 text-[#10B981] mb-3">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-[#10B981] text-[#10B981]" />
                  ))}
                </div>

                <p className="text-sm text-[#D1FAE5]/90 leading-relaxed italic mb-5">
                  &ldquo;{review.quote}&rdquo;
                </p>

                <div className="flex items-center gap-3 pt-3 border-t border-white/[0.06]">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr ${review.avatarBg} text-white font-bold text-xs shadow-md border border-[#10B981]/30`}
                  >
                    {review.initials}
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-sm font-semibold text-[#FFFFFF]">
                      {review.name}
                    </span>
                    <span className="text-xs text-[#D1FAE5]/60">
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
