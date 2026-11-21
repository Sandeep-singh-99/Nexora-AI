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
      className="relative py-20 sm:py-28 bg-[#05070B] border-t border-white/[0.06] overflow-hidden"
    >
      <NoiseTexture noiseOpacity={0.03} className="z-0" />

      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="relative rounded-3xl border border-white/20 bg-gradient-to-b from-[#0B121C] via-[#080D15] to-[#04060A] p-8 sm:p-14 text-center overflow-hidden shadow-[0_0_80px_rgba(255,255,255,0.06)]"
        >
          {/* Magic UI Border Beam animating the container */}
          <BorderBeam
            size={240}
            duration={10}
            delay={0}
            colorFrom="#ffffff"
            colorTo="#71717a"
            borderWidth={1.5}
          />

          {/* Noise Texture inside the card */}
          <NoiseTexture noiseOpacity={0.05} className="z-[1]" />

          {/* Ambient Glow */}
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[350px] bg-white/10 rounded-full blur-[140px] pointer-events-none z-0"
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-2xl mx-auto flex flex-col items-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-zinc-200 text-xs font-semibold mb-6">
              <Sparkles className="w-3.5 h-3.5 text-white" />
              <span>Elevate Your AI Capabilities Today</span>
            </div>

            <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
              Ready to Work with a{" "}
              <span className="bg-gradient-to-r from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
                True Multi-Agent
              </span>{" "}
              Workspace?
            </h2>

            <p className="mt-5 text-base sm:text-lg text-slate-300/80 leading-relaxed max-w-xl">
              Transcribe YouTube videos with clickable timestamps, parse documents in-memory
              with zero permanent disk footprints, and stream live interactive UI cards.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto">
              <ShimmerButton
                onClick={handleGetStarted}
                shimmerColor="#ffffff"
                background="linear-gradient(135deg, #ffffff 0%, #e4e4e7 100%)"
                borderRadius="14px"
                className="w-full sm:w-auto shadow-[0_0_30px_rgba(255,255,255,0.2)] hover:shadow-[0_0_40px_rgba(255,255,255,0.35)] font-bold text-black px-8 py-3.5 text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer border-none"
              >
                <span className="text-black font-semibold">Launch Nexora Free</span>
                <ArrowRight className="w-4 h-4 text-black transition-transform group-hover:translate-x-1" />
              </ShimmerButton>

              <button
                type="button"
                onClick={handleSignIn}
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl border border-white/[0.12] bg-[#0A101A]/80 hover:bg-white/10 text-slate-200 hover:text-white text-sm font-medium transition-all hover:border-white/40 cursor-pointer"
              >
                Existing User? Sign In
              </button>
            </div>

            {/* Assurance Points */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-zinc-300" />
                No Credit Card Required
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-zinc-300" />
                100% In-Memory Privacy
              </span>
              <span className="flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-zinc-300" />
                Instant Setup in 30 Seconds
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
