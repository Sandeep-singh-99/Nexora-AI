"use client";

import * as React from "react";
import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { BentoGrid, BentoCard } from "@/components/ui/bento-grid";
import { NoiseTexture } from "@/components/ui/noise-texture";
import { FEATURE_CATEGORIES, FEATURES } from "@/lib/constants";
import { useAuth } from "@/components/providers/auth-provider";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Play,
  FileText,
  Bot,
  Globe,
  LayoutDashboard,
  Calculator,
  ShieldCheck,
  Database,
  Tv,
} from "lucide-react";

interface FeaturesProps {
  onOpenAuth?: (tab: "signin" | "signup") => void;
}

export function Features({ onOpenAuth }: FeaturesProps) {
  const { user } = useAuth();
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const filteredFeatures = useMemo(() => {
    if (selectedCategory === "all") return FEATURES;
    return FEATURES.filter((f) => f.category === selectedCategory);
  }, [selectedCategory]);

  const handleAction = () => {
    if (user) {
      router.push("/chat");
    } else {
      onOpenAuth?.("signup");
    }
  };

  return (
    <section
      id="features"
      aria-label="Features"
      className="relative py-24 sm:py-32 bg-[#05070B] overflow-hidden border-t border-white/[0.06]"
    >
      {/* Background Magic UI Noise Texture */}
      <NoiseTexture noiseOpacity={0.04} className="z-0" />

      {/* Ambient Glows */}
      <div
        className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[450px] bg-white/5 rounded-full blur-[150px] pointer-events-none z-0"
        aria-hidden="true"
      />
      <div
        className="absolute bottom-10 right-10 w-[500px] h-[400px] bg-white/5 rounded-full blur-[140px] pointer-events-none z-0"
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/15 bg-white/5 text-xs font-semibold text-zinc-200 mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Architecture & Capabilities</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
            Designed for Real Work.{" "}
            <span className="bg-gradient-to-r from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
              Engineered for Speed.
            </span>
          </h2>

          <p className="mt-4 text-base sm:text-lg text-slate-300/80 leading-relaxed">
            From interactive YouTube video RAG to stateful LangGraph agents and KaTeX
            generative UI, Nexora eliminates friction between thought and execution.
          </p>

          {/* Category Filter Pills */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            {FEATURE_CATEGORIES.map((category) => {
              const active = selectedCategory === category.id;
              return (
                <button
                  key={category.id}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-white text-black font-semibold shadow-[0_0_20px_rgba(255,255,255,0.25)]"
                      : "bg-[#090E17]/80 text-slate-300 border border-white/[0.08] hover:border-white/30 hover:text-white"
                  }`}
                >
                  {category.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Magic UI Bento Grid */}
        <AnimatePresence mode="wait">
          <motion.div
            key={selectedCategory}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.3 }}
          >
            <BentoGrid className="lg:grid-cols-3">
              {filteredFeatures.map((feature, idx) => {
                const IconComponent = feature.icon;
                // Assign layout spans: First and fifth features take 2 columns on wide screens if all shown
                const isWide =
                  selectedCategory === "all"
                    ? idx === 0 || idx === 3
                    : false;

                return (
                  <BentoCard
                    key={feature.id}
                    name={feature.title}
                    description={feature.description}
                    Icon={IconComponent}
                    badge={feature.badge}
                    tags={feature.tags}
                    cta="Try with your data"
                    onCtaClick={handleAction}
                    className={isWide ? "lg:col-span-2" : "lg:col-span-1"}
                    background={
                      <div className="absolute inset-0 bg-gradient-to-br from-white/[0.03] to-transparent pointer-events-none">
                        <NoiseTexture noiseOpacity={0.03} />
                      </div>
                    }
                  />
                );
              })}
            </BentoGrid>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
