"use client";

import * as React from "react";
import { motion } from "motion/react";
import { Sparkles, ArrowRight, ShieldCheck, Play, Cpu, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import { Particles } from "@/components/ui/particles";
import { NoiseTexture } from "@/components/ui/noise-texture";
import { BorderBeam } from "@/components/ui/border-beam";
import { HeroProductPreview } from "@/components/landing/hero-product-preview";
import { useAuth } from "@/components/providers/auth-provider";
import { useRouter } from "next/navigation";

interface HeroProps {
  onOpenAuth?: (tab: "signin" | "signup") => void;
}

export function Hero({ onOpenAuth }: HeroProps) {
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
      aria-label="Hero"
      className="relative min-h-screen w-full bg-[#0A0A0A] overflow-hidden pt-32 pb-20 sm:pt-40 sm:pb-28"
    >
      {/* Magic UI Noise Texture Overlay */}
      <NoiseTexture
        frequency={0.7}
        octaves={3}
        noiseOpacity={0.06}
        className="z-[1]"
      />

      {/* Magic UI Interactive Particles Background (Emerald & Mint) */}
      <div className="absolute inset-0 z-[2] pointer-events-auto">
        <Particles
          quantity={85}
          ease={60}
          color="#10B981"
          size={0.8}
          staticity={30}
          className="absolute inset-0"
        />
      </div>

      {/* Ambient Radial Glows */}
      <div
        className="absolute top-1/6 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] sm:w-[950px] h-[450px] bg-gradient-to-b from-[#10B981]/15 via-[#10B981]/5 to-transparent rounded-full blur-[140px] pointer-events-none z-0"
        aria-hidden="true"
      />
      <div
        className="absolute top-1/3 -left-48 w-96 h-96 bg-[#10B981]/10 rounded-full blur-[130px] pointer-events-none z-0"
        aria-hidden="true"
      />
      <div
        className="absolute top-1/3 -right-48 w-96 h-96 bg-[#10B981]/10 rounded-full blur-[130px] pointer-events-none z-0"
        aria-hidden="true"
      />

      {/* Hero Foreground Content */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center text-center">
        {/* Release / Announcement Badge */}
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#10B981]/30 bg-[#10B981]/15 backdrop-blur-md text-xs font-medium text-[#D1FAE5] shadow-[0_0_20px_rgba(16,185,129,0.15)] mb-8"
        >
          <span className="flex h-2 w-2 rounded-full bg-[#10B981] animate-pulse" />
          <span className="text-[#D1FAE5]/90">Nexora 2.0 Released</span>
          <span className="text-[#10B981]">•</span>
          <span className="text-[#D1FAE5] font-semibold flex items-center gap-1">
            Agentic RAG & Multi-Agent Engine
            <Sparkles className="w-3.5 h-3.5 inline text-[#10B981]" />
          </span>
        </motion.div>

        {/* Hero Title */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, ease: "easeOut" }}
          className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-[#FFFFFF] max-w-5xl leading-[1.12]"
        >
          Intelligent AI Workspace for{" "}
          <span className="bg-gradient-to-r from-white via-[#D1FAE5] to-[#10B981] bg-clip-text text-transparent drop-shadow-[0_0_35px_rgba(16,185,129,0.35)]">
            Multi-Agents, Video RAG
          </span>{" "}
          & Dynamic UI
        </motion.h1>

        {/* Hero Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2, ease: "easeOut" }}
          className="mt-6 text-base sm:text-xl text-[#D1FAE5]/85 max-w-3xl leading-relaxed font-normal"
        >
          Orchestrate stateful LangGraph agents, ground queries in YouTube videos and
          documents with pgvector, and stream interactive Generative UI cards — with zero
          permanent disk footprint.
        </motion.p>

        {/* Call to Actions (Emerald ShimmerButton + Glass Button) */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3, ease: "easeOut" }}
          className="mt-10 flex flex-wrap items-center justify-center gap-4 sm:gap-5"
        >
          <ShimmerButton
            onClick={handleGetStarted}
            shimmerColor="#D1FAE5"
            background="linear-gradient(135deg, #10B981 0%, #059669 100%)"
            borderRadius="14px"
            className="shadow-[0_0_30px_rgba(16,185,129,0.35)] hover:shadow-[0_0_40px_rgba(16,185,129,0.5)] font-bold text-black px-8 py-3.5 text-sm sm:text-base flex items-center gap-2 cursor-pointer border-none"
          >
            <span className="text-black font-semibold">Start Free with Nexora</span>
            <ArrowRight className="w-4 h-4 text-black transition-transform group-hover:translate-x-1" />
          </ShimmerButton>

          <Button
            size="lg"
            variant="outline"
            onClick={handleSignIn}
            className="rounded-xl border-white/[0.15] bg-[#141414]/90 hover:bg-[#1a1a1a] text-[#FFFFFF] hover:text-white px-6 py-3.5 backdrop-blur-md transition-all text-sm sm:text-base font-medium shadow-sm hover:border-[#10B981]/50 cursor-pointer"
          >
            <Play className="w-4 h-4 mr-2 text-[#10B981] fill-[#10B981]/20" />
            Sign In / Live Preview
          </Button>
        </motion.div>

        {/* Trust Badges */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-[#D1FAE5]/75"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#10B981]" />
            <span>Zero Disk Document Storage</span>
          </div>
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#10B981]" />
            <span>LangGraph Multi-Agent Orchestration</span>
          </div>
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-[#10B981]" />
            <span>Fast Sub-120ms Vector Retrieval</span>
          </div>
        </motion.div>

        {/* Product Interactive Preview with Emerald BorderBeam */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.5, ease: "easeOut" }}
          className="relative mt-16 sm:mt-20 w-full max-w-6xl rounded-2xl p-1 bg-gradient-to-b from-[#10B981]/30 via-white/[0.04] to-transparent shadow-[0_20px_80px_rgba(0,0,0,0.85)]"
        >
          <div className="relative rounded-2xl overflow-hidden">
            <BorderBeam
              size={280}
              duration={12}
              delay={0}
              colorFrom="#10B981"
              colorTo="#D1FAE5"
              borderWidth={1.8}
            />
            <HeroProductPreview />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
