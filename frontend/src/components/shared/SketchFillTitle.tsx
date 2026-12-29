"use client";

import React, { useEffect, useId, useRef, useState } from "react";

interface SketchFillTitleProps {
  text: string;
  className?: string;
}

/**
 * Renders the application brand title with a Rough.js-inspired Sketch Fill Reveal:
 * - Hand-drawn slightly roughened outline stroke
 * - Diagonal hatched sketch fill pattern inside native HarfBuzz-shaped Telugu/English glyphs
 * - Smooth left-to-right wipe reveal with vertical pen bar on mount, language switch, or hover
 */
export function SketchFillTitle({
  text,
  className = "",
}: SketchFillTitleProps) {
  const uid = useId().replace(/:/g, "");
  const roughFilterId = `sketch-rough-${uid}`;
  const hatchPatternId = `sketch-hatch-${uid}`;

  const textRef = useRef<SVGTextElement | null>(null);
  const [box, setBox] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      const el = textRef.current;
      if (!el || typeof el.getBBox !== "function") return;
      try {
        const b = el.getBBox();
        if (b.width > 0 && b.height > 0) {
          setBox({
            x: b.x - 4,
            y: b.y - 4,
            w: b.width + 8,
            h: b.height + 8,
          });
        }
      } catch {
        // Ignore measurement errors in headless/non-layout renders
      }
    };

    measure();
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) requestAnimationFrame(measure);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [text]);

  return (
    <span
      className={`relative inline-block max-w-full align-middle ${className}`}
      onMouseEnter={() => setCycle((c) => c + 1)}
    >
      <span className="sr-only">{text}</span>

      {/* Fallback during SSR / pre-measurement / JSDOM */}
      {!box && (
        <span
          aria-hidden="true"
          className="sketch-fallback-title block text-xl font-bold leading-[1.4] md:text-2xl"
        >
          {text}
        </span>
      )}

      <span
        key={`${text}-${cycle}`}
        aria-hidden="true"
        className={
          box
            ? "sketch-reveal-stage relative block max-w-full"
            : "pointer-events-none absolute opacity-0 h-0 w-0 overflow-hidden"
        }
      >
        <span className={box ? "sketch-reveal-clip block" : "block"}>
          <svg
            className="block overflow-visible"
            viewBox={box ? `${box.x} ${box.y} ${box.w} ${box.h}` : "0 0 280 42"}
            width={box ? Math.ceil(box.w) : undefined}
            height={box ? Math.ceil(box.h) : undefined}
            style={{ maxWidth: "100%", height: "auto" }}
          >
            <defs>
              <filter
                id={roughFilterId}
                x="-6%"
                y="-10%"
                width="112%"
                height="120%"
              >
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.07"
                  numOctaves="2"
                  seed="3"
                  result="noise"
                />
                <feDisplacementMap
                  in="SourceGraphic"
                  in2="noise"
                  scale="1.25"
                  xChannelSelector="R"
                  yChannelSelector="G"
                />
              </filter>

              <pattern
                id={hatchPatternId}
                width="5"
                height="5"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(42)"
              >
                <rect width="5" height="5" fill="var(--sketch-tint)" />
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="5"
                  stroke="var(--sketch-hatch)"
                  strokeWidth="1.5"
                />
              </pattern>
            </defs>

            <g filter={`url(#${roughFilterId})`}>
              {/* Diagonal sketch-hatch interior + rough double outline */}
              <text
                ref={textRef}
                x="0"
                y="30"
                fontSize="26"
                fontWeight="700"
                className="sketch-svg-text"
                fill={`url(#${hatchPatternId})`}
                stroke="var(--sketch-stroke)"
                strokeWidth="1.55"
                strokeLinejoin="round"
                paintOrder="stroke fill"
              >
                {text}
              </text>
            </g>
          </svg>
        </span>
        {box && <span className="sketch-scan-bar" aria-hidden="true" />}
      </span>
    </span>
  );
}
