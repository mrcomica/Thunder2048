"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useAccount } from "wagmi"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { GameBoard } from "@/components/game/GameBoard"
import { GameStats } from "@/components/game/GameStats"
import { BackgroundBeams } from "@/components/aceternity/background-beams"
import { formatEther, shortenAddress } from "@/lib/utils"
import { ArenaState } from "@/constants/contracts"
import {
  Zap,
  Users,
  Clock,
  Trophy,
  Lock,
  EyeOff,
  Crown,
  Medal,
  ArrowLeft,
  Loader2,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  useArena,
  useArenaPlayers,
  useArenaWithDetails,
  parseArenaData,
  parseArenaRawData,
  getArenaStateLabel,
  usePlayerGameInArena,
  useEndGame,
} from "@/hooks/useThunder2048"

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

function transpose(board: number[][]): number[][] {
  return board[0].map((_, i) => board.map(row => row[i]))
}

function moveBoard(board: number[][], direction: "up" | "down" | "left" | "right"): { newBoard: number[][], score: number, moved: boolean } {
  let newBoard = board.map(row => [...row])
  let totalScore = 0
  let moved = false

  if (direction === "up") {
    newBoard = transpose(newBoard)
  } else if (direction === "down") {
    newBoard = transpose(newBoard).map(row => row.reverse())
  } else if (direction === "right") {
    newBoard = newBoard.map(row => row.reverse())
  }

  for (let i = 0; i < 4; i++) {
    const { newRow, score } = slideRow(newBoard[i])
    if (newRow.join(",") !== newBoard[i].join(",")) {
      moved = true
    }
    newBoard[i] = newRow
    totalScore += score
  }

  if (direction === "up") {
    newBoard = transpose(newBoard)
  } else if (direction === "down") {
    newBoard = transpose(newBoard.map(row => row.reverse()))
  } else if (direction === "right") {
    newBoard = newBoard.map(row => row.reverse())
  }

  return { newBoard, score: totalScore, moved }
}

function canMove(board: number[][]): boolean {
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      if (board[i][j] === 0) return true
    }
  }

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

export function Arena() {
  const { arenaId } = useParams()
  const navigate = useNavigate()
  const { address } = useAccount()
  const arenaIdBigInt = arenaId ? BigInt(arenaId) : undefined

  // Fetch arena data from contract
  const { data: arenaData, isLoading: isLoadingArena } = useArena(arenaIdBigInt)
  const { data: arenaPlayers, isLoading: isLoadingPlayers } = useArenaPlayers(arenaIdBigInt)
  const { data: arenaRawData } = useArenaWithDetails(arenaIdBigInt)

  // Get player's game ID in this arena
  const { gameId: playerGameId } = usePlayerGameInArena(arenaIdBigInt, address)

  // End game hook for submitting score
  const { endGame, isPending: isEndingGame, isSuccess: isEndGameSuccess } = useEndGame()

  const arena = parseArenaData(arenaData)
  const rawArena = parseArenaRawData(arenaRawData)
  const players = arenaPlayers as `0x${string}`[] | undefined

  const [board, setBoard] = useState<number[][]>(initializeBoard)
  const [score, setScore] = useState(0n)
  const [moveCount, setMoveCount] = useState(0)
  const [gameOver, setGameOver] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const hasAutoSubmittedRef = useRef(false)

  // Calculate time remaining based on contract data
  const startTime = rawArena?.startTime ? Number(rawArena.startTime) * 1000 : Date.now()
  const timeLimit = rawArena?.timeLimit ? Number(rawArena.timeLimit) : 3600
  const maxMoves = rawArena?.maxMoves ? Number(rawArena.maxMoves) : 100
  const [timeRemaining, setTimeRemaining] = useState(timeLimit)

  // Auto-submit score when game ends (no more moves possible, max moves reached, or time runs out)
  const autoSubmitScore = useCallback(async () => {
    if (hasAutoSubmittedRef.current || !playerGameId || isSubmitting) return

    hasAutoSubmittedRef.current = true
    setIsSubmitting(true)

    try {
      await endGame(playerGameId)
    } catch (error) {
      console.error("Failed to submit score:", error)
      hasAutoSubmittedRef.current = false // Allow retry on error
    }
  }, [playerGameId, endGame, isSubmitting])

  // Timer countdown
  useEffect(() => {
    if (!rawArena || arena?.state !== ArenaState.Started) return

    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000)
      const remaining = Math.max(0, timeLimit - elapsed)
      setTimeRemaining(remaining)

      if (remaining <= 0 && !gameOver) {
        setGameOver(true)
        autoSubmitScore()
      }
    }, 1000)

    return () => clearInterval(timer)
  }, [rawArena, arena?.state, startTime, timeLimit, gameOver, autoSubmitScore])

  // Show results dialog when endGame transaction succeeds
  useEffect(() => {
    if (isEndGameSuccess && !showResults) {
      setShowResults(true)
    }
  }, [isEndGameSuccess, showResults])

  const handleMove = useCallback((direction: "up" | "down" | "left" | "right") => {
    if (gameOver || moveCount >= maxMoves || isSubmitting) return

    const { newBoard, score: moveScore, moved } = moveBoard(board, direction)

    if (moved) {
      const boardWithNewTile = addRandomTile(newBoard)
      setBoard(boardWithNewTile)
      setScore(prev => prev + BigInt(moveScore))
      setMoveCount(prev => prev + 1)

      // Check if game is over (no more moves possible)
      if (!canMove(boardWithNewTile)) {
        setGameOver(true)
        // Auto-submit encrypted score to contract
        autoSubmitScore()
      }
    }
  }, [board, gameOver, moveCount, maxMoves, isSubmitting, autoSubmitScore])

  // Check if max moves reached
  useEffect(() => {
    if (moveCount >= maxMoves && !gameOver) {
      setGameOver(true)
      autoSubmitScore()
    }
  }, [moveCount, maxMoves, gameOver, autoSubmitScore])

  const handleSubmitScore = async () => {
    if (!playerGameId || isSubmitting) return
    setIsSubmitting(true)
    try {
      await endGame(playerGameId)
    } catch (error) {
      console.error("Failed to submit score:", error)
      setIsSubmitting(false)
    }
  }

  if (isLoadingArena || isLoadingPlayers) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-8rem)]">
        <Loader2 className="h-12 w-12 animate-spin text-thunder-primary" />
      </div>
    )
  }

  if (!arena) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[calc(100vh-8rem)]">
        <h2 className="text-2xl font-bold mb-4">Arena Not Found</h2>
        <Button variant="outline" onClick={() => navigate("/lobby")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Lobby
        </Button>
      </div>
    )
  }

  return (
    <div className="relative min-h-[calc(100vh-8rem)]">
      <BackgroundBeams className="opacity-30" />

      <div className="relative z-10 max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/lobby")}
                className="gap-1"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              <Badge variant="thunder">Arena #{arenaId}</Badge>
              <Badge variant={arena.state === ArenaState.Waiting ? "secondary" : arena.state === ArenaState.Started ? "thunder" : "outline"}>
                {getArenaStateLabel(arena.state)}
              </Badge>
            </div>
            <h1 className="text-3xl font-bold font-display flex items-center gap-2">
              <Users className="h-8 w-8 text-thunder-accent" />
              {arena.name || `Arena #${arenaId}`}
            </h1>
          </div>
          <div className="text-right">
            <div className="text-sm text-muted-foreground">Prize Pool</div>
            <div className="text-2xl font-bold font-mono text-thunder-accent">
              {formatEther(arena.prizePool)} ETH
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-[1fr,320px] gap-6">
          {/* Main Game Area */}
          <div className="space-y-4">
            <Card className="bg-card/50 backdrop-blur p-4">
              <GameBoard
                board={board}
                onMove={handleMove}
                disabled={gameOver || arena.state !== ArenaState.Started}
                className="w-full aspect-square max-w-[400px] mx-auto"
              />
            </Card>

            {/* Submit Button */}
            {arena.state === ArenaState.Started && !gameOver && moveCount > 0 && (
              <Button
                variant="thunder"
                size="lg"
                className="w-full gap-2"
                onClick={handleSubmitScore}
                disabled={isSubmitting || isEndingGame}
              >
                {isSubmitting || isEndingGame ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Lock className="h-5 w-5" />
                )}
                {isSubmitting || isEndingGame ? "Submitting..." : "Submit Encrypted Score"}
              </Button>
            )}

            {arena.state === ArenaState.Waiting && (
              <Card className="bg-thunder-accent/10 border-thunder-accent/30">
                <CardContent className="p-4 text-center">
                  <h3 className="font-semibold mb-2">Waiting for Players</h3>
                  <p className="text-sm text-muted-foreground">
                    {Number(arena.currentPlayers)}/{Number(arena.maxPlayers)} players have joined.
                    The game will start when the arena is full or the creator starts it.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Timer */}
            {arena.state === ArenaState.Started && (
              <Card className="bg-card/50 backdrop-blur border-thunder-accent/30">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="flex items-center gap-2 text-sm">
                      <Clock className="h-4 w-4 text-thunder-accent" />
                      Time Remaining
                    </span>
                    <Badge variant={timeRemaining < 300 ? "destructive" : "secondary"}>
                      {timeRemaining < 300 ? "Ending Soon" : "Active"}
                    </Badge>
                  </div>
                  <div className="text-3xl font-bold font-mono text-center">
                    {Math.floor(timeRemaining / 60)}:{(timeRemaining % 60).toString().padStart(2, "0")}
                  </div>
                  <Progress
                    value={(timeRemaining / timeLimit) * 100}
                    className="mt-2 h-2"
                  />
                </CardContent>
              </Card>
            )}

            {/* Game Stats */}
            <GameStats
              score={score}
              moveCount={moveCount}
              maxMoves={maxMoves}
              entryFee={arena.entryFee}
              mode="arena"
              timeRemaining={timeRemaining}
            />

            {/* Players */}
            <Card className="bg-card/50 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Players
                  </span>
                  <span className="text-muted-foreground font-normal">
                    {Number(arena.currentPlayers)}/{Number(arena.maxPlayers)}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {players && players.length > 0 ? (
                  players.map((player, index) => (
                    <div
                      key={player}
                      className="flex items-center justify-between p-2 rounded-lg bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        {index === 0 && <Crown className="h-4 w-4 text-yellow-500" />}
                        {index === 1 && <Medal className="h-4 w-4 text-gray-400" />}
                        {index === 2 && <Medal className="h-4 w-4 text-amber-600" />}
                        <span className="text-sm font-mono">{shortenAddress(player)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <EyeOff className="h-3 w-3 text-muted-foreground" />
                        <span className="text-sm text-muted-foreground">???</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center text-muted-foreground py-4">
                    No players yet
                  </div>
                )}
              </CardContent>
            </Card>

            {/* FHE Info */}
            <Card className="bg-thunder-primary/10 border-thunder-primary/30">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center gap-2 text-thunder-primary">
                  <Lock className="h-4 w-4" />
                  <span className="font-semibold text-sm">FHE Protected</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  All scores are encrypted using Fully Homomorphic Encryption.
                  Scores will only be revealed when the arena ends.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Results Dialog */}
      <Dialog open={showResults} onOpenChange={setShowResults}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trophy className="h-6 w-6 text-yellow-500" />
              Arena Results
            </DialogTitle>
            <DialogDescription>
              The arena has ended. Scores are being decrypted...
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <Card className="bg-muted/50">
              <CardContent className="p-4 text-center">
                <div className="text-sm text-muted-foreground">Your Final Score</div>
                <div className="text-3xl font-bold font-mono text-gradient">
                  {score.toString()}
                </div>
                <div className="text-sm text-muted-foreground mt-2">
                  {moveCount} moves used
                </div>
              </CardContent>
            </Card>

            <div className="space-y-2">
              <div className="text-sm font-medium">Leaderboard (Decrypting...)</div>
              {players && players.slice(0, 3).map((player, index) => (
                <div
                  key={player}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/30"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold ${
                      index === 0 ? "bg-yellow-500 text-black" :
                      index === 1 ? "bg-gray-400 text-black" :
                      "bg-amber-600 text-black"
                    }`}>
                      {index + 1}
                    </div>
                    <span className="font-mono text-sm">{shortenAddress(player)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <EyeOff className="h-4 w-4 text-muted-foreground animate-pulse" />
                    <span className="text-muted-foreground">Decrypting...</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <Button
                variant="thunder"
                className="flex-1 gap-2"
                onClick={() => navigate("/lobby")}
              >
                <Zap className="h-4 w-4" />
                Play Again
              </Button>
              <Button
                variant="outline"
                className="flex-1 gap-2"
                onClick={() => navigate("/leaderboard")}
              >
                <Trophy className="h-4 w-4" />
                Leaderboard
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
