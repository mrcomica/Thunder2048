"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { NumberTicker } from "@/components/magicui/number-ticker"
import { formatEther } from "@/lib/utils"
import { Zap, Move, Trophy, Clock } from "lucide-react"

interface GameStatsProps {
  score: bigint
  moveCount: number
  maxMoves: number
  entryFee: bigint
  mode: "solo" | "arena"
  timeRemaining?: number
}

export function GameStats({
  score,
  moveCount,
  maxMoves,
  entryFee,
  mode,
  timeRemaining,
}: GameStatsProps) {
  const movesRemaining = maxMoves - moveCount
  const movesPercentage = (moveCount / maxMoves) * 100

  return (
    <Card className="bg-card/50 backdrop-blur border-border/50">
      <CardContent className="p-4 space-y-4">
        {/* Score */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Trophy className="w-4 h-4 text-yellow-500" />
              Score
            </span>
            <Badge variant="thunder">{mode === "solo" ? "Solo" : "Arena"}</Badge>
          </div>
          <div className="text-3xl font-bold font-mono text-gradient">
            <NumberTicker value={Number(score)} />
          </div>
        </div>

        {/* Moves */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-1 text-muted-foreground">
              <Move className="w-4 h-4" />
              Moves
            </span>
            <span className="font-mono">
              {moveCount} / {maxMoves}
            </span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-thunder-primary to-thunder-accent transition-all duration-300"
              style={{ width: `${movesPercentage}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground text-center">
            {movesRemaining} moves remaining
          </p>
        </div>

        {/* Entry Fee */}
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-1 text-muted-foreground">
            <Zap className="w-4 h-4 text-thunder-accent" />
            Entry Fee
          </span>
          <span className="font-mono">{formatEther(entryFee)} ETH</span>
        </div>

        {/* Time Remaining (for arena mode) */}
        {mode === "arena" && timeRemaining !== undefined && (
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-1 text-muted-foreground">
              <Clock className="w-4 h-4" />
              Time Left
            </span>
            <span className="font-mono">
              {Math.floor(timeRemaining / 60)}:{(timeRemaining % 60).toString().padStart(2, "0")}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
