"use client"

import { cn } from "@/lib/utils"

export function BackgroundBeams({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "absolute inset-0 overflow-hidden",
        className
      )}
    >
      <svg
        className="pointer-events-none absolute h-full w-full"
        xmlns="http://www.w3.org/2000/svg"
        width="100%"
        height="100%"
      >
        <defs>
          <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style={{ stopColor: "#8B5CF6", stopOpacity: 0.3 }} />
            <stop offset="100%" style={{ stopColor: "#06B6D4", stopOpacity: 0.1 }} />
          </linearGradient>
          <linearGradient id="grad2" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" style={{ stopColor: "#06B6D4", stopOpacity: 0.3 }} />
            <stop offset="100%" style={{ stopColor: "#8B5CF6", stopOpacity: 0.1 }} />
          </linearGradient>
        </defs>
        <g className="animate-pulse">
          <line
            x1="0"
            y1="0"
            x2="100%"
            y2="100%"
            stroke="url(#grad1)"
            strokeWidth="0.5"
          />
          <line
            x1="100%"
            y1="0"
            x2="0"
            y2="100%"
            stroke="url(#grad2)"
            strokeWidth="0.5"
          />
          <line
            x1="50%"
            y1="0"
            x2="50%"
            y2="100%"
            stroke="url(#grad1)"
            strokeWidth="0.3"
            opacity="0.5"
          />
          <line
            x1="0"
            y1="50%"
            x2="100%"
            y2="50%"
            stroke="url(#grad2)"
            strokeWidth="0.3"
            opacity="0.5"
          />
        </g>
      </svg>
      <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
    </div>
  )
}
