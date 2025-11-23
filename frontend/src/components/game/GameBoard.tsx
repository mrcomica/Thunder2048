"use client"

import { useEffect, useCallback } from "react"
import { TileCell } from "./TileCell"
import { cn } from "@/lib/utils"

type Direction = "up" | "down" | "left" | "right"

interface GameBoardProps {
  board: number[][]
  onMove: (direction: Direction) => void
  disabled?: boolean
  className?: string
}

export function GameBoard({ board, onMove, disabled = false, className }: GameBoardProps) {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (disabled) return

      switch (e.key) {
        case "ArrowUp":
        case "w":
        case "W":
          e.preventDefault()
          onMove("up")
          break
        case "ArrowDown":
        case "s":
        case "S":
          e.preventDefault()
          onMove("down")
          break
        case "ArrowLeft":
        case "a":
        case "A":
          e.preventDefault()
          onMove("left")
          break
        case "ArrowRight":
        case "d":
        case "D":
          e.preventDefault()
          onMove("right")
          break
      }
    },
    [onMove, disabled]
  )

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleKeyDown])

  return (
    <div
      className={cn(
        "game-board p-4 rounded-xl",
        "bg-gradient-to-br from-[#1a1a2e] to-[#0f0f1a]",
        "shadow-2xl shadow-thunder-primary/20",
        className
      )}
    >
      <div className="grid grid-cols-4 gap-3 aspect-square">
        {board.map((row, rowIndex) =>
          row.map((value, colIndex) => (
            <div
              key={`${rowIndex}-${colIndex}`}
              className="aspect-square"
            >
              <TileCell
                value={value}
                position={{ row: rowIndex, col: colIndex }}
              />
            </div>
          ))
        )}
      </div>
    </div>
  )
}
