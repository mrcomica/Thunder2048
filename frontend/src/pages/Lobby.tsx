"use client"

import { useState, useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { useAccount, usePublicClient } from "wagmi"
import { decodeEventLog } from "viem"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Zap, Users, Plus, Clock, ArrowRight, Loader2 } from "lucide-react"
import { formatEther, shortenAddress } from "@/lib/utils"
import { ArenaState, THUNDER_2048_ABI } from "@/constants/contracts"
import {
  useAllArenas,
  useArena,
  parseArenaData,
  useCreateSoloGame,
  useCreateArena,
  useJoinArena,
  getArenaStateLabel,
} from "@/hooks/useThunder2048"

// Arena card component that fetches its own data
function ArenaCard({ arenaId }: { arenaId: bigint }) {
  const { data: arenaData, isLoading } = useArena(arenaId)
  const arena = parseArenaData(arenaData)
  const { joinArena, isPending: isJoining } = useJoinArena()
  const navigate = useNavigate()

  if (isLoading) {
    return (
      <Card className="bg-card/50 backdrop-blur animate-pulse">
        <CardContent className="p-6">
          <div className="h-20 bg-muted/30 rounded" />
        </CardContent>
      </Card>
    )
  }

  if (!arena) return null

  // Only show waiting arenas
  if (arena.state !== ArenaState.Waiting) return null

  const handleJoin = async () => {
    await joinArena(arenaId, arena.entryFee)
    navigate(`/arena/${arenaId}`)
  }

  return (
    <Card className="bg-card/50 backdrop-blur hover:bg-card/70 transition-colors">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-semibold">{arena.name || `Arena #${arenaId}`}</h3>
              <Badge variant={arena.state === ArenaState.Waiting ? "thunder" : "secondary"}>
                {getArenaStateLabel(arena.state)}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Created by {shortenAddress(arena.creator)}
            </p>
          </div>
          <Button
            variant="outline"
            className="gap-2"
            onClick={handleJoin}
            disabled={isJoining}
          >
            {isJoining ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                Join Arena
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>

        <div className="grid grid-cols-4 gap-4 mt-4 pt-4 border-t border-border/50">
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 text-sm font-medium">
              <Users className="h-4 w-4 text-muted-foreground" />
              {Number(arena.currentPlayers)}/{Number(arena.maxPlayers)}
            </div>
            <div className="text-xs text-muted-foreground">Players</div>
          </div>
          <div className="text-center">
            <div className="text-sm font-medium font-mono">
              {formatEther(arena.entryFee)} ETH
            </div>
            <div className="text-xs text-muted-foreground">Entry Fee</div>
          </div>
          <div className="text-center">
            <div className="text-sm font-medium font-mono text-thunder-accent">
              {formatEther(arena.prizePool)} ETH
            </div>
            <div className="text-xs text-muted-foreground">Prize Pool</div>
          </div>
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 text-sm font-medium">
              <Clock className="h-4 w-4 text-muted-foreground" />
              --
            </div>
            <div className="text-xs text-muted-foreground">Time Limit</div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function Lobby() {
  const [selectedEntryFee, setSelectedEntryFee] = useState("0.01")
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [newArenaName, setNewArenaName] = useState("")
  const [newArenaMaxPlayers, setNewArenaMaxPlayers] = useState(4)
  const { address } = useAccount()
  const navigate = useNavigate()
  const publicClient = usePublicClient()

  const { arenaIds, isLoading: isLoadingArenas } = useAllArenas()
  const { createSoloGame, isPending: isCreatingSolo, isConfirming: isConfirmingSolo, isSuccess: isSoloCreated, hash: soloGameHash } = useCreateSoloGame()
  const { createArena, isPending: isCreatingArena, isConfirming: isConfirmingArena } = useCreateArena()

  const hasNavigatedRef = useRef(false)

  const entryFeeOptions = ["0.001", "0.01", "0.1", "0.5"]

  // Monitor solo game creation and navigate when confirmed
  useEffect(() => {
    if (!isSoloCreated || !soloGameHash || !publicClient || hasNavigatedRef.current) return

    const getGameIdAndNavigate = async () => {
      try {
        const receipt = await publicClient.getTransactionReceipt({ hash: soloGameHash })

        // Find GameCreated event in logs
        for (const log of receipt.logs) {
          try {
            const decoded = decodeEventLog({
              abi: THUNDER_2048_ABI,
              data: log.data,
              topics: log.topics,
            })

            if (decoded.eventName === 'GameCreated') {
              const gameId = (decoded.args as any).gameId
              if (gameId !== undefined && gameId !== null) {
                hasNavigatedRef.current = true
                navigate(`/game/${gameId.toString()}`)
                return
              }
            }
          } catch (e) {
            // Skip logs that aren't from our contract
            continue
          }
        }
      } catch (error) {
        console.error("Failed to get game ID:", error)
      }
    }

    getGameIdAndNavigate()
  }, [isSoloCreated, soloGameHash, publicClient, navigate])

  const handleStartSoloGame = async () => {
    hasNavigatedRef.current = false
    await createSoloGame(selectedEntryFee)
  }

  const handleCreateArena = async () => {
    if (!newArenaName) return
    await createArena(newArenaName, selectedEntryFee, newArenaMaxPlayers, 100, 3600)
    setIsCreateDialogOpen(false)
    setNewArenaName("")
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-bold font-display">Game Lobby</h1>
        <p className="text-muted-foreground">Choose your game mode and start playing</p>
      </div>

      {/* Game Mode Selection */}
      <Tabs defaultValue="solo" className="w-full">
        <TabsList className="grid w-full max-w-md mx-auto grid-cols-2">
          <TabsTrigger value="solo" className="gap-2">
            <Zap className="h-4 w-4" />
            Solo Sprint
          </TabsTrigger>
          <TabsTrigger value="arena" className="gap-2">
            <Users className="h-4 w-4" />
            Thunder Arena
          </TabsTrigger>
        </TabsList>

        {/* Solo Mode */}
        <TabsContent value="solo" className="mt-8">
          <div className="max-w-2xl mx-auto">
            <Card className="bg-card/50 backdrop-blur">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-6 w-6 text-thunder-primary" />
                  Solo Sprint
                </CardTitle>
                <CardDescription>
                  Play alone and try to get the highest score. Perfect for practice or
                  personal challenges.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Entry Fee Selection */}
                <div className="space-y-3">
                  <label className="text-sm font-medium">Select Entry Fee</label>
                  <div className="grid grid-cols-4 gap-3">
                    {entryFeeOptions.map((fee) => (
                      <Button
                        key={fee}
                        variant={selectedEntryFee === fee ? "thunder" : "outline"}
                        onClick={() => setSelectedEntryFee(fee)}
                        className="font-mono"
                      >
                        {fee} ETH
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Game Info */}
                <div className="grid grid-cols-2 gap-4 py-4 border-y border-border/50">
                  <div className="text-center">
                    <div className="text-2xl font-bold font-mono">500</div>
                    <div className="text-sm text-muted-foreground">Max Moves</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold font-mono">95%</div>
                    <div className="text-sm text-muted-foreground">Your Return</div>
                  </div>
                </div>

                {/* Start Button */}
                <Button
                  variant="thunder"
                  size="xl"
                  className="w-full gap-2"
                  onClick={handleStartSoloGame}
                  disabled={!address || isCreatingSolo || isConfirmingSolo}
                >
                  {isCreatingSolo || isConfirmingSolo ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Zap className="h-5 w-5" />
                  )}
                  {!address ? "Connect Wallet" : "Start Solo Game"}
                  <span className="ml-2 font-mono">{selectedEntryFee} ETH</span>
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Arena Mode */}
        <TabsContent value="arena" className="mt-8 space-y-6">
          {/* Create Arena Button */}
          <div className="flex justify-end">
            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="thunder" className="gap-2" disabled={!address}>
                  <Plus className="h-4 w-4" />
                  Create Arena
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Arena</DialogTitle>
                  <DialogDescription>
                    Set up a new arena and invite players to compete.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Arena Name</label>
                    <input
                      type="text"
                      value={newArenaName}
                      onChange={(e) => setNewArenaName(e.target.value)}
                      placeholder="Thunder League"
                      className="w-full px-3 py-2 rounded-md border bg-background"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Entry Fee (ETH)</label>
                    <div className="grid grid-cols-4 gap-2">
                      {entryFeeOptions.map((fee) => (
                        <Button
                          key={fee}
                          size="sm"
                          variant={selectedEntryFee === fee ? "thunder" : "outline"}
                          onClick={() => setSelectedEntryFee(fee)}
                          className="font-mono text-xs"
                        >
                          {fee}
                        </Button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Max Players</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[2, 4, 8].map((num) => (
                        <Button
                          key={num}
                          size="sm"
                          variant={newArenaMaxPlayers === num ? "thunder" : "outline"}
                          onClick={() => setNewArenaMaxPlayers(num)}
                        >
                          {num}
                        </Button>
                      ))}
                    </div>
                  </div>
                  <Button
                    variant="thunder"
                    className="w-full gap-2"
                    onClick={handleCreateArena}
                    disabled={!newArenaName || isCreatingArena || isConfirmingArena}
                  >
                    {isCreatingArena || isConfirmingArena ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    Create Arena ({selectedEntryFee} ETH)
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* Active Arenas List */}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Active Arenas</h2>
            {isLoadingArenas ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-thunder-primary" />
              </div>
            ) : arenaIds.length === 0 ? (
              <Card className="bg-card/50 backdrop-blur">
                <CardContent className="p-12 text-center">
                  <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Active Arenas</h3>
                  <p className="text-muted-foreground mb-4">
                    Be the first to create an arena and invite players to compete!
                  </p>
                  <Button variant="thunder" onClick={() => setIsCreateDialogOpen(true)} disabled={!address}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create First Arena
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {arenaIds.map((arenaId) => (
                  <ArenaCard key={arenaId.toString()} arenaId={arenaId} />
                ))}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
