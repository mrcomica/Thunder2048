"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BackgroundBeams } from "@/components/aceternity/background-beams"
import { NumberTicker } from "@/components/magicui/number-ticker"
import { formatEther, shortenAddress } from "@/lib/utils"
import {
  Trophy,
  Crown,
  Zap,
  TrendingUp,
  Users,
  Loader2,
  Info,
} from "lucide-react"
import { ArenaState } from "@/constants/contracts"
import {
  useNextGameId,
  useNextArenaId,
  useAllArenas,
  useArena,
  parseArenaData,
} from "@/hooks/useThunder2048"

// Arena card for recent arenas list
function RecentArenaCard({ arenaId }: { arenaId: bigint }) {
  const { data: arenaData, isLoading } = useArena(arenaId)
  const arena = parseArenaData(arenaData)

  if (isLoading) {
    return (
      <Card className="bg-card/50 backdrop-blur animate-pulse">
        <CardContent className="p-4">
          <div className="h-16 bg-muted/30 rounded" />
        </CardContent>
      </Card>
    )
  }

  if (!arena) return null

  // Only show finished or settled arenas
  if (arena.state !== ArenaState.Finished && arena.state !== ArenaState.Settled) return null

  return (
    <Card className="bg-card/50 backdrop-blur">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold">{arena.name || `Arena #${arenaId}`}</h3>
              <Badge variant="secondary">#{arenaId.toString()}</Badge>
              <Badge variant={arena.state === ArenaState.Settled ? "thunder" : "secondary"}>
                {arena.state === ArenaState.Settled ? "Settled" : "Finished"}
              </Badge>
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Users className="h-4 w-4" />
                {Number(arena.currentPlayers)}/{Number(arena.maxPlayers)} players
              </span>
            </div>
          </div>
          <div className="text-right">
            {arena.winner !== "0x0000000000000000000000000000000000000000" && (
              <div className="flex items-center gap-2 text-sm">
                <Crown className="h-4 w-4 text-yellow-500" />
                <span className="font-mono">{shortenAddress(arena.winner)}</span>
              </div>
            )}
            <div className="text-lg font-bold font-mono text-thunder-accent">
              {formatEther(arena.prizePool)} ETH
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function Leaderboard() {
  const { data: nextGameId, isLoading: isLoadingGames } = useNextGameId()
  const { data: nextArenaId, isLoading: isLoadingArenas } = useNextArenaId()
  const { arenaIds, isLoading: isLoadingArenaList } = useAllArenas()

  const totalGames = nextGameId ? Number(nextGameId) : 0
  const totalArenas = nextArenaId ? Number(nextArenaId) : 0

  return (
    <div className="relative min-h-[calc(100vh-8rem)]">
      <BackgroundBeams className="opacity-30" />

      <div className="relative z-10 space-y-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2 text-yellow-500">
            <Trophy className="h-6 w-6" />
            <span className="text-sm font-medium uppercase tracking-wider">
              Hall of Fame
            </span>
          </div>
          <h1 className="text-4xl font-bold font-display">Leaderboard</h1>
          <p className="text-muted-foreground">
            Game statistics and recent arenas
          </p>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
          <Card className="bg-card/50 backdrop-blur">
            <CardContent className="p-4 text-center">
              <Zap className="h-5 w-5 mx-auto text-thunder-primary mb-2" />
              <div className="text-2xl font-bold font-mono">
                {isLoadingGames ? (
                  <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                ) : (
                  <NumberTicker value={totalGames} />
                )}
              </div>
              <p className="text-xs text-muted-foreground">Total Games</p>
            </CardContent>
          </Card>
          <Card className="bg-card/50 backdrop-blur">
            <CardContent className="p-4 text-center">
              <Users className="h-5 w-5 mx-auto text-thunder-accent mb-2" />
              <div className="text-2xl font-bold font-mono">
                {isLoadingArenas ? (
                  <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                ) : (
                  <NumberTicker value={totalArenas} />
                )}
              </div>
              <p className="text-xs text-muted-foreground">Total Arenas</p>
            </CardContent>
          </Card>
          <Card className="bg-card/50 backdrop-blur">
            <CardContent className="p-4 text-center">
              <Trophy className="h-5 w-5 mx-auto text-yellow-500 mb-2" />
              <div className="text-2xl font-bold font-mono">
                <NumberTicker value={2048} />
              </div>
              <p className="text-xs text-muted-foreground">Target Score</p>
            </CardContent>
          </Card>
          <Card className="bg-card/50 backdrop-blur">
            <CardContent className="p-4 text-center">
              <TrendingUp className="h-5 w-5 mx-auto text-green-500 mb-2" />
              <div className="text-2xl font-bold font-mono">
                FHE
              </div>
              <p className="text-xs text-muted-foreground">Encrypted Scores</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs defaultValue="arenas" className="max-w-4xl mx-auto">
          <TabsList className="grid w-full max-w-md mx-auto grid-cols-2">
            <TabsTrigger value="arenas" className="gap-2">
              <Users className="h-4 w-4" />
              Recent Arenas
            </TabsTrigger>
            <TabsTrigger value="about" className="gap-2">
              <Info className="h-4 w-4" />
              About FHE
            </TabsTrigger>
          </TabsList>

          {/* Recent Arenas Tab */}
          <TabsContent value="arenas" className="mt-6 space-y-4">
            {isLoadingArenaList ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-thunder-primary" />
              </div>
            ) : arenaIds.length === 0 ? (
              <Card className="bg-card/50 backdrop-blur">
                <CardContent className="p-12 text-center">
                  <Trophy className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Arenas Yet</h3>
                  <p className="text-muted-foreground">
                    Be the first to create an arena and compete for prizes!
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {arenaIds.slice().reverse().map((arenaId) => (
                  <RecentArenaCard key={arenaId.toString()} arenaId={arenaId} />
                ))}
              </div>
            )}
          </TabsContent>

          {/* About FHE Tab */}
          <TabsContent value="about" className="mt-6 space-y-4">
            <Card className="bg-card/50 backdrop-blur">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-thunder-primary/20 p-3">
                    <Trophy className="h-6 w-6 text-thunder-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold">FHE-Encrypted Leaderboard</h3>
                    <p className="text-sm text-muted-foreground">
                      Scores are encrypted using Fully Homomorphic Encryption
                    </p>
                  </div>
                </div>

                <p className="text-muted-foreground">
                  In Thunder2048, player scores are encrypted on-chain using Zama's fhEVM.
                  This means that during an arena competition, no one can see other players'
                  scores until the game ends. This ensures fair competition without the ability
                  to game the system by watching others' progress.
                </p>

                <div className="grid gap-4 mt-6">
                  <div className="flex items-start gap-3">
                    <div className="rounded bg-thunder-accent/20 p-2">
                      <Zap className="h-4 w-4 text-thunder-accent" />
                    </div>
                    <div>
                      <h4 className="font-medium">Private Scores</h4>
                      <p className="text-sm text-muted-foreground">
                        Your score remains encrypted until the arena ends
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="rounded bg-yellow-500/20 p-2">
                      <Crown className="h-4 w-4 text-yellow-500" />
                    </div>
                    <div>
                      <h4 className="font-medium">Fair Winners</h4>
                      <p className="text-sm text-muted-foreground">
                        Winner is determined by comparing encrypted scores on-chain
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="rounded bg-green-500/20 p-2">
                      <TrendingUp className="h-4 w-4 text-green-500" />
                    </div>
                    <div>
                      <h4 className="font-medium">Automatic Payouts</h4>
                      <p className="text-sm text-muted-foreground">
                        Prize pool is distributed automatically to winners
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
