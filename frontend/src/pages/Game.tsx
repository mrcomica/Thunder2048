"use client"

import { useState, useCallback, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useAccount } from "wagmi"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { GameBoard } from "@/components/game/GameBoard"
import { GameStats } from "@/components/game/GameStats"
import { BackgroundBeams } from "@/components/aceternity/background-beams"
import { Zap, RotateCcw, Home, Trophy, Lock, AlertCircle, Loader2, CheckCircle } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useEndGame } from "@/hooks/useThunder2048"

// Game logic helpers
function createEmptyBoard(): number[][] {
  return Array(4).fill(null).map(() => Array(4).fill(0))
}

function addRandomTile(board: number[][]): number[][] {
  const newBoard = board.map(row => [...row])
  const emptyCells: [number, number][] = []

  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      if (newBoard[i][j] === 0) {
        emptyCells.push([i, j])
      }
    }
  }

  if (emptyCells.length > 0) {
    const [row, col] = emptyCells[Math.floor(Math.random() * emptyCells.length)]
    newBoard[row][col] = Math.random() < 0.9 ? 2 : 4
  }

  return newBoard
}

function slideRow(row: number[]): { newRow: number[], score: number } {
  let score = 0
  const filtered = row.filter(x => x !== 0)
  const merged: number[] = []

  for (let i = 0; i < filtered.length; i++) {
    if (i < filtered.length - 1 && filtered[i] === filtered[i + 1]) {
      merged.push(filtered[i] * 2)
      score += filtered[i] * 2
      i++
    } else {
      merged.push(filtered[i])
    }
  }

  while (merged.length < 4) {
    merged.push(0)
  }

  return { newRow: merged, score }
}

function moveBoard(board: number[][], direction: "up" | "down" | "left" | "right"): { newBoard: number[][], score: number, moved: boolean } {
  let newBoard = board.map(row => [...row])
  let totalScore = 0
  let moved = false

  // Rotate board so we always slide left
  if (direction === "up") {
    newBoard = transpose(newBoard)
  } else if (direction === "down") {
    newBoard = transpose(newBoard).map(row => row.reverse())
  } else if (direction === "right") {
    newBoard = newBoard.map(row => row.reverse())
  }

  // Slide all rows left
  for (let i = 0; i < 4; i++) {
    const { newRow, score } = slideRow(newBoard[i])
    if (newRow.join(",") !== newBoard[i].join(",")) {
      moved = true
    }
    newBoard[i] = newRow
    totalScore += score
  }

  // Rotate back
  if (direction === "up") {
    newBoard = transpose(newBoard)
  } else if (direction === "down") {
    newBoard = transpose(newBoard.map(row => row.reverse()))
  } else if (direction === "right") {
    newBoard = newBoard.map(row => row.reverse())
  }

  return { newBoard, score: totalScore, moved }
}

function transpose(board: number[][]): number[][] {
  return board[0].map((_, i) => board.map(row => row[i]))
}

function canMove(board: number[][]): boolean {
  // Check for empty cells
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      if (board[i][j] === 0) return true
    }
  }

  // Check for adjacent matching cells
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      if (j < 3 && board[i][j] === board[i][j + 1]) return true
      if (i < 3 && board[i][j] === board[i + 1][j]) return true
    }
  }

  return false
}

function initializeBoard(): number[][] {
  let board = createEmptyBoard()
  board = addRandomTile(board)
  board = addRandomTile(board)
  return board
}

export function Game() {
  const { gameId } = useParams()
  const navigate = useNavigate()
  const { address } = useAccount()

  const [board, setBoard] = useState<number[][]>(initializeBoard)
  const [score, setScore] = useState(0n)
  const [moveCount, setMoveCount] = useState(0)
  const [gameOver, setGameOver] = useState(false)
  const [showGameOver, setShowGameOver] = useState(false)
  const [highestTile, setHighestTile] = useState(2)
  const [scoreSubmitted, setScoreSubmitted] = useState(false)

  // End game hook for FHE score submission
  const { endGame, isPending: isSubmitting, isSuccess: isSubmitSuccess } = useEndGame()

  // Game config
  const entryFee = BigInt("10000000000000000") // 0.01 ETH
  const maxMoves = 500
  const mode = "solo"

  // Parse gameId from URL params - handle empty string, undefined, and invalid values
  // Note: gameId=0 is a valid game ID (first game), so we use null to indicate invalid
  const gameIdBigInt: bigint | null = (() => {
    try {
      if (gameId && gameId !== "undefined" && /^\d+$/.test(gameId)) {
        return BigInt(gameId)
      }
      return null
    } catch {
      return null
    }
  })()

  const handleMove = useCallback((direction: "up" | "down" | "left" | "right") => {
    if (gameOver || moveCount >= maxMoves) return

    const { newBoard, score: moveScore, moved } = moveBoard(board, direction)

    if (moved) {
      const boardWithNewTile = addRandomTile(newBoard)
      setBoard(boardWithNewTile)
      setScore(prev => prev + BigInt(moveScore))
      setMoveCount(prev => prev + 1)

      // Update highest tile
      const maxTile = Math.max(...boardWithNewTile.flat())
      if (maxTile > highestTile) {
        setHighestTile(maxTile)
      }

      // Check for game over
      if (!canMove(boardWithNewTile)) {
        setGameOver(true)
        setShowGameOver(true)
      }
    }
  }, [board, gameOver, moveCount, maxMoves, highestTile])

  // Check max moves
  useEffect(() => {
    if (moveCount >= maxMoves && !gameOver) {
      setGameOver(true)
      setShowGameOver(true)
    }
  }, [moveCount, maxMoves, gameOver])

  // Track submission success
  useEffect(() => {
    if (isSubmitSuccess) {
      setScoreSubmitted(true)
    }
  }, [isSubmitSuccess])

  // Handle FHE encrypted score submission
  const handleSubmitScore = async () => {
    if (!address || scoreSubmitted || isSubmitting || gameIdBigInt === null) return
    try {
      // Pass the score to endGame for FHE encryption
      await endGame(gameIdBigInt, score)
    } catch (error) {
      console.error("Failed to submit score:", error)
    }
  }

  const handleRestart = () => {
    setBoard(initializeBoard())
    setScore(0n)
    setMoveCount(0)
    setGameOver(false)
    setShowGameOver(false)
    setHighestTile(2)
    setScoreSubmitted(false)
  }

  return (
    <div className="relative min-h-[calc(100vh-8rem)]">
      <BackgroundBeams className="opacity-30" />

      <div className="relative z-10 max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold font-display flex items-center gap-2">
              <Zap className="h-8 w-8 text-thunder-primary" />
              Thunder 2048
            </h1>
            <p className="text-muted-foreground">
              {gameId ? `Game #${gameId}` : "New Game"} • Solo Mode
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleRestart}
              className="gap-2"
            >
              <RotateCcw className="h-4 w-4" />
              Restart
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/lobby")}
              className="gap-2"
            >
              <Home className="h-4 w-4" />
              Lobby
            </Button>
          </div>
        </div>

        {/* Game Area */}
        <div className="grid md:grid-cols-[1fr,300px] gap-6">
          {/* Game Board */}
          <div className="space-y-4">
            <Card className="bg-card/50 backdrop-blur p-4">
              <GameBoard
                board={board}
                onMove={handleMove}
                disabled={gameOver}
                className="w-full aspect-square max-w-[400px] mx-auto"
              />
            </Card>

            {/* Controls hint */}
            <p className="text-sm text-muted-foreground text-center">
              Use arrow keys or WASD to move tiles
            </p>
          </div>

          {/* Stats Sidebar */}
          <div className="space-y-4">
            <GameStats
              score={score}
              moveCount={moveCount}
              maxMoves={maxMoves}
              entryFee={entryFee}
              mode={mode}
            />

            {/* FHE Status */}
            <Card className="bg-card/50 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Lock className="h-4 w-4 text-thunder-primary" />
                  FHE Status
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Score Encryption</span>
                  <Badge variant="thunder">Active</Badge>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">On-chain State</span>
                  <Badge variant="secondary">Synced</Badge>
                </div>
                <p className="text-xs text-muted-foreground pt-2">
                  Your score is encrypted until the game ends
                </p>
              </CardContent>
            </Card>

            {/* Highest Tile */}
            <Card className="bg-card/50 backdrop-blur">
              <CardContent className="p-4 text-center">
                <div className="text-sm text-muted-foreground mb-2">Highest Tile</div>
                <div className="text-4xl font-bold font-mono text-gradient">
                  {highestTile}
                </div>
                {highestTile >= 2048 && (
                  <Badge variant="thunder" className="mt-2">
                    <Trophy className="h-3 w-3 mr-1" />
                    Winner!
                  </Badge>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Game Over Dialog */}
      <Dialog open={showGameOver} onOpenChange={setShowGameOver}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {highestTile >= 2048 ? (
                <>
                  <Trophy className="h-6 w-6 text-yellow-500" />
                  Congratulations!
                </>
              ) : (
                <>
                  <AlertCircle className="h-6 w-6 text-thunder-primary" />
                  Game Over
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              {highestTile >= 2048
                ? "You reached 2048! Amazing achievement!"
                : moveCount >= maxMoves
                ? "You've used all your moves."
                : "No more moves available."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <Card className="bg-muted/50">
                <CardContent className="p-4 text-center">
                  <div className="text-sm text-muted-foreground">Final Score</div>
                  <div className="text-2xl font-bold font-mono text-gradient">
                    {score.toString()}
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-muted/50">
                <CardContent className="p-4 text-center">
                  <div className="text-sm text-muted-foreground">Highest Tile</div>
                  <div className="text-2xl font-bold font-mono">
                    {highestTile}
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 gap-2"
                onClick={handleRestart}
              >
                <RotateCcw className="h-4 w-4" />
                Play Again
              </Button>
              {scoreSubmitted ? (
                <Button
                  variant="thunder"
                  className="flex-1 gap-2"
                  disabled
                >
                  <CheckCircle className="h-4 w-4" />
                  Score Submitted
                </Button>
              ) : (
                <Button
                  variant="thunder"
                  className="flex-1 gap-2"
                  onClick={handleSubmitScore}
                  disabled={!address || isSubmitting || gameIdBigInt === null}
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                  {isSubmitting ? "Submitting..." : "Submit Score"}
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
