import React, { useId } from "react";
import { cn } from "@/lib/utils";

export interface NoiseTextureProps extends React.ComponentPropsWithoutRef<"svg"> {
  className?: string;
  frequency?: number;
  octaves?: number;
  noiseOpacity?: number;
  slope?: number;
}

export function NoiseTexture({
  className,
  frequency = 0.65,
  octaves = 4,
  noiseOpacity = 0.05,
  slope = 0.15,
  ...props
}: NoiseTextureProps) {
  const rawId = useId();
  const filterId = `noiseFilter-${rawId.replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <svg
      className={cn(
        "pointer-events-none absolute inset-0 h-full w-full select-none",
        className
      )}
      xmlns="http://www.w3.org/2000/svg"
      width="100%"
      height="100%"
      aria-hidden="true"
      {...props}
    >
      <defs>
        <filter id={filterId} x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency={frequency}
            numOctaves={octaves}
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncR type="linear" slope={slope} />
            <feFuncG type="linear" slope={slope} />
            <feFuncB type="linear" slope={slope} />
          </feComponentTransfer>
        </filter>
      </defs>
      <rect
        width="100%"
        height="100%"
        filter={`url(#${filterId})`}
        opacity={noiseOpacity}
      />
    </svg>
  );
}
