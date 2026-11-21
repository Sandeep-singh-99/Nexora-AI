import React from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BentoGridProps extends React.ComponentPropsWithoutRef<"div"> {
  children: React.ReactNode;
  className?: string;
}

export interface BentoCardProps extends React.ComponentPropsWithoutRef<"div"> {
  name: string;
  className?: string;
  background?: React.ReactNode;
  Icon?: React.ElementType;
  description: string;
  href?: string;
  cta?: string;
  onCtaClick?: () => void;
  tags?: string[];
  badge?: string;
}

export function BentoGrid({ children, className, ...props }: BentoGridProps) {
  return (
    <div
      className={cn(
        "grid w-full auto-rows-[22rem] grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function BentoCard({
  name,
  className,
  background,
  Icon,
  description,
  href,
  cta = "Explore feature",
  onCtaClick,
  tags,
  badge,
  ...props
}: BentoCardProps) {
  return (
    <div
      key={name}
      className={cn(
        "group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0A0F18]/80 p-6 backdrop-blur-md transition-all duration-300 hover:border-white/30 hover:bg-[#0D1420] hover:shadow-[0_0_30px_rgba(255,255,255,0.08)]",
        className
      )}
      {...props}
    >
      {/* Background layer */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        {background}
      </div>

      {/* Header with Icon and Badge */}
      <div className="relative z-10 flex items-start justify-between gap-3">
        {Icon && (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white shadow-sm transition-transform duration-300 group-hover:scale-105 group-hover:bg-white/10">
            <Icon className="h-5 w-5" />
          </div>
        )}
        {badge && (
          <span className="inline-flex items-center rounded-full border border-white/20 bg-white/5 px-2.5 py-0.5 text-xs font-medium text-zinc-300">
            {badge}
          </span>
        )}
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex flex-col gap-2 mt-auto pt-6">
        <h3 className="text-lg font-semibold text-white tracking-tight group-hover:text-zinc-200 transition-colors">
          {name}
        </h3>
        <p className="text-sm text-slate-400 leading-relaxed line-clamp-3">
          {description}
        </p>

        {tags && tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-2">
            {tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md border border-white/[0.06] bg-white/[0.03] px-2 py-0.5 text-[11px] font-medium text-slate-300"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* CTA on Hover / Bottom */}
      <div className="relative z-10 flex items-center justify-between pt-4 mt-2 border-t border-white/[0.06] text-xs font-medium text-zinc-300 group-hover:text-white">
        {href ? (
          <a
            href={href}
            className="inline-flex items-center gap-1.5 hover:underline focus:outline-none"
          >
            <span>{cta}</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
          </a>
        ) : (
          <button
            type="button"
            onClick={onCtaClick}
            className="inline-flex items-center gap-1.5 hover:underline focus:outline-none"
          >
            <span>{cta}</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        )}
      </div>
    </div>
  );
}
