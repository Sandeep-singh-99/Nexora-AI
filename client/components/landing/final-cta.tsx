"use client";

import * as React from "react";
import { motion } from "motion/react";
import { ArrowRight, Sparkles, ShieldCheck, Zap, Lock } from "lucide-react";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import { NoiseTexture } from "@/components/ui/noise-texture";
import { BorderBeam } from "@/components/ui/border-beam";
import { useAuth } from "@/components/providers/auth-provider";
import { useRouter } from "next/navigation";

interface FinalCTAProps {
  onOpenAuth?: (tab: "signin" | "signup") => void;
}

export function FinalCTA({ onOpenAuth }: FinalCTAProps) {
  const { user } = useAuth();
  const router = useRouter();

  const handleGetStarted = () => {
    if (user) {
      router.push("/chat");
    } else {
      onOpenAuth?.("signup");
    }
  };

  const handleSignIn = () => {
    if (user) {
      router.push("/chat");
    } else {
      onOpenAuth?.("signin");
    }
  };

  return (
    <section
      aria-label="Call to action"
      className="relative py-20 sm:py-28 bg-[#0A0A0A] border-t border-white/[0.06] overflow-hidden"
    >
      <NoiseTexture noiseOpacity={0.03} className="z-0" />

      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="relative rounded-3xl border border-[#10B981]/30 bg-gradient-to-b from-[#141414] via-[#111111] to-[#0A0A0A] p-8 sm:p-14 text-center overflow-hidden shadow-[0_0_80px_rgba(16,185,129,0.15)]"
        >
          {/* Magic UI Border Beam animating the container */}
          <BorderBeam
            size={240}
            duration={10}
            delay={0}
            colorFrom="#10B981"
            colorTo="#D1FAE5"
            borderWidth={1.5}
          />

          {/* Noise Texture inside the card */}
          <NoiseTexture noiseOpacity={0.05} className="z-[1]" />

          {/* Ambient Glow */}
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[350px] bg-[#10B981]/15 rounded-full blur-[140px] pointer-events-none z-0"
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-2xl mx-auto flex flex-col items-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#10B981]/15 border border-[#10B981]/30 text-[#D1FAE5] text-xs font-semibold mb-6 shadow-[0_0_15px_rgba(16,185,129,0.15)]">
              <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Elevate Your AI Capabilities Today</span>
            </div>

            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#FFFFFF] tracking-tight leading-tight">
              Ready to Work with a{" "}
              <span className="bg-gradient-to-r from-white via-[#D1FAE5] to-[#10B981] bg-clip-text text-transparent">
                True Multi-Agent
              </span>{" "}
              Workspace?
            </h2>

            <p className="mt-5 text-base sm:text-lg text-[#D1FAE5]/85 leading-relaxed max-w-xl">
              Transcribe YouTube videos with clickable timestamps, parse documents in-memory
              with zero permanent disk footprints, and stream live interactive UI cards.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto">
              <ShimmerButton
                onClick={handleGetStarted}
                shimmerColor="#D1FAE5"
                background="linear-gradient(135deg, #10B981 0%, #059669 100%)"
                borderRadius="14px"
                className="w-full sm:w-auto shadow-[0_0_30px_rgba(16,185,129,0.35)] hover:shadow-[0_0_40px_rgba(16,185,129,0.5)] font-bold text-black px-8 py-3.5 text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer border-none"
              >
                <span className="text-black font-semibold">Launch Nexora Free</span>
                <ArrowRight className="w-4 h-4 text-black transition-transform group-hover:translate-x-1" />
              </ShimmerButton>

              <button
                type="button"
                onClick={handleSignIn}
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-white/[0.12] bg-[#141414] hover:bg-[#1a1a1a] text-[#D1FAE5] hover:text-white text-sm font-medium transition-all hover:border-[#10B981]/50 cursor-pointer"
              >
                Existing User? Sign In
              </button>
            </div>

            {/* Assurance Points */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-[#D1FAE5]/70">
              <span className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#10B981]" />
                No Credit Card Required
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                100% In-Memory Privacy
              </span>
              <span className="flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-[#10B981]" />
                Instant Setup in 30 Seconds
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
