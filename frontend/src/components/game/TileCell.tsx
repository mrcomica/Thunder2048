"use client"

import { motion } from "framer-motion"
import { cn } from "@/lib/utils"
import { getTileClass, getTileFontSize } from "@/lib/utils"

interface TileCellProps {
  value: number
  position?: { row: number; col: number }
  isNew?: boolean
  isMerged?: boolean
}

export function TileCell({ value, isNew = false, isMerged = false }: TileCellProps) {
  if (value === 0) {
    return (
      <div className="w-full h-full rounded-lg bg-muted/30" />
    )
  }

  return (
    <motion.div
      initial={isNew ? { scale: 0, opacity: 0 } : { scale: 1, opacity: 1 }}
      animate={{
        scale: isMerged ? [1, 1.15, 1] : 1,
        opacity: 1,
      }}
      transition={{
        duration: isNew ? 0.15 : 0.1,
        ease: "easeOut",
      }}
      className={cn(
        "w-full h-full rounded-lg flex items-center justify-center font-bold shadow-lg",
        getTileClass(value),
        getTileFontSize(value),
        "font-mono"
      )}
    >
      {value}
    </motion.div>
  )
}
