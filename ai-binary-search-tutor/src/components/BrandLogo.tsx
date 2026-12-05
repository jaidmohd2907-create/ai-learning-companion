import { motion } from "framer-motion";
import { useId } from "react";
import { cn } from "../utils/cn";

interface BrandLogoProps {
  className?: string;
  interactive?: boolean;
}

/**
 * Custom brand emblem for The AI Learning Companion.
 * Combines a geometric magnifying glass (search), connected binary tree nodes
 * (Binary Search halving), and a subtle AI sparkle & circuit trace on a
 * purple-to-electric-blue rounded-square gradient.
 */
export function BrandLogo({ className = "h-10 w-10", interactive = true }: BrandLogoProps) {
  const uid = useId().replace(/:/g, "");
  const bgGradId = `alc-bg-${uid}`;
  const sheenGradId = `alc-sheen-${uid}`;
  const rimGradId = `alc-rim-${uid}`;
  const iconGlowId = `alc-glow-${uid}`;
  const titleId = `alc-logo-title-${uid}`;
  const descId = `alc-logo-desc-${uid}`;

  const svg = (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-labelledby={`${titleId} ${descId}`}
      className="h-full w-full overflow-visible"
    >
      <title id={titleId}>The AI Learning Companion Logo</title>
      <desc id={descId}>
        Custom rounded-square purple to electric blue emblem featuring a white magnifying glass
        framing connected binary tree nodes for Binary Search, accented with an AI sparkle and
        subtle circuit trace.
      </desc>

      <defs>
        {/* Primary purple-to-electric-blue gradient */}
        <linearGradient id={bgGradId} x1="4" y1="2" x2="60" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9333EA" />
          <stop offset="48%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>

        {/* Subtle luminous top-left depth sheen */}
        <radialGradient id={sheenGradId} cx="0.22" cy="0.16" r="0.72">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.32" />
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>

        {/* Precision inner glass rim */}
        <linearGradient id={rimGradId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0.34" />
        </linearGradient>

        {/* Subtle crisp white icon glow */}
        <filter id={iconGlowId} x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="1" stdDeviation="1.4" floodColor="#1E1B4B" floodOpacity="0.32" />
        </filter>
      </defs>

      {/* Rounded-square emblem base */}
      <rect x="0" y="0" width="64" height="64" rx="16" fill={`url(#${bgGradId})`} />
      <rect x="0" y="0" width="64" height="64" rx="16" fill={`url(#${sheenGradId})`} />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        stroke={`url(#${rimGradId})`}
        strokeWidth="1.5"
      />

      {/* Subtle circuit trace detail in lower-left for diagonal balance */}
      <g opacity="0.48" stroke="#FFFFFF" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11.5 52.5 L15.5 48.5 L18.5 48.5" />
        <circle cx="11" cy="53" r="1.6" fill="#FFFFFF" stroke="none" />
      </g>

      {/* Core White Icon Group: Magnifying Glass + Binary Search Tree */}
      <g filter={`url(#${iconGlowId})`}>
        {/* Subtle translucent lens interior */}
        <circle cx="28.5" cy="28.5" r="15.8" fill="#FFFFFF" fillOpacity="0.09" />

        {/* Magnifying glass ring */}
        <circle
          cx="28.5"
          cy="28.5"
          r="15.8"
          stroke="#FFFFFF"
          strokeWidth="3.4"
        />

        {/* Magnifying glass handle */}
        <line
          x1="40.3"
          y1="40.3"
          x2="51.2"
          y2="51.2"
          stroke="#FFFFFF"
          strokeWidth="4.4"
          strokeLinecap="round"
        />

        {/* Binary Search tree branches inside the lens (root mid -> left/right halves) */}
        <line
          x1="27.2"
          y1="23.4"
          x2="22.4"
          y2="31.5"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          strokeOpacity="0.68"
          strokeLinecap="round"
        />
        <line
          x1="29.8"
          y1="23.4"
          x2="34.6"
          y2="31.5"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Root (Mid) node */}
        <circle cx="28.5" cy="21.2" r="3.1" fill="#FFFFFF" />

        {/* Left child node (eliminated/checked branch — crisp ring) */}
        <circle
          cx="21.4"
          cy="33.4"
          r="2.4"
          fill="#6366F1"
          fillOpacity="0.25"
          stroke="#FFFFFF"
          strokeWidth="2"
        />

        {/* Right child node (active target branch — solid bright node) */}
        <circle cx="35.6" cy="33.4" r="2.8" fill="#FFFFFF" />

        {/* AI 4-point geometric sparkle (top-right) */}
        <path
          d="M50.5 8 Q50.5 13.5 56 13.5 Q50.5 13.5 50.5 19 Q50.5 13.5 45 13.5 Q50.5 13.5 50.5 8 Z"
          fill="#FFFFFF"
          className="transition-transform duration-300 origin-[50.5px_13.5px] group-hover:scale-110 group-hover:rotate-12"
        />

        {/* Companion AI micro-sparkle dot */}
        <circle cx="55.2" cy="21.6" r="1.45" fill="#FFFFFF" fillOpacity="0.85" />
      </g>
    </svg>
  );

  if (!interactive) {
    return (
      <div
        className={cn(
          "relative shrink-0 select-none rounded-xl shadow-[0_6px_20px_-4px_rgba(99,102,241,0.48)]",
          className,
        )}
      >
        {svg}
      </div>
    );
  }

  return (
    <motion.div
      whileHover={{ scale: 1.07, rotate: -2 }}
      whileTap={{ scale: 0.96 }}
      transition={{ type: "spring", stiffness: 380, damping: 22 }}
      className={cn(
        "logo-glow relative shrink-0 select-none rounded-xl transition-shadow duration-200 group-hover:shadow-[0_0_24px_-2px_rgba(56,189,248,0.55),0_8px_22px_-4px_rgba(147,51,234,0.55)]",
        className,
      )}
    >
      {svg}
    </motion.div>
  );
}
