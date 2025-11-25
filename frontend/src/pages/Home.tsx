"use client"

import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { TextGenerateEffect } from "@/components/aceternity/text-generate-effect"
import { BackgroundBeams } from "@/components/aceternity/background-beams"
import { NumberTicker } from "@/components/magicui/number-ticker"
import { ShimmerButton } from "@/components/magicui/shimmer-button"
import { GameBoard } from "@/components/game/GameBoard"
import { Zap, Users, Shield, Trophy, ArrowRight, Lock, Loader2 } from "lucide-react"
import { useNextGameId, useNextArenaId } from "@/hooks/useThunder2048"

// Demo board for display
const demoBoard = [
  [2, 4, 8, 16],
  [32, 64, 128, 256],
  [512, 1024, 2048, 0],
  [4, 2, 0, 0],
]

export function Home() {
  const { data: nextGameId, isLoading: isLoadingGames } = useNextGameId()
  const { data: nextArenaId, isLoading: isLoadingArenas } = useNextArenaId()

  // Calculate stats from contract data
  const totalGames = nextGameId ? Number(nextGameId) : 0
  const totalArenas = nextArenaId ? Number(nextArenaId) : 0

  return (
    <div className="relative min-h-[calc(100vh-4rem)]">
      <BackgroundBeams className="opacity-50" />

      {/* Hero Section */}
      <section className="relative py-20 text-center">
        <div className="mx-auto max-w-4xl space-y-8">
          {/* Title */}
          <div className="space-y-4">
            <div className="flex items-center justify-center gap-2 text-thunder-accent">
              <Zap className="h-6 w-6 animate-pulse" />
              <span className="text-sm font-medium uppercase tracking-wider">
                FHE-Powered Gaming
              </span>
            </div>
            <TextGenerateEffect
              words="THUNDER 2048"
              className="text-6xl md:text-8xl font-display text-gradient"
            />
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              The classic 2048 puzzle game, reimagined on-chain with Fully Homomorphic Encryption.
              Your scores stay private until the competition ends.
            </p>
          </div>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/lobby">
              <ShimmerButton className="px-8 py-4 text-lg font-semibold">
                <Zap className="mr-2 h-5 w-5" />
                Start Playing
              </ShimmerButton>
            </Link>
            <Link to="/lobby?mode=arena">
              <Button variant="outline" size="xl" className="gap-2">
                <Users className="h-5 w-5" />
                Join Arena
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
          <Card className="bg-card/50 backdrop-blur border-thunder-primary/20">
            <CardContent className="p-6 text-center">
              <div className="text-4xl font-bold font-mono text-thunder-primary">
                {isLoadingGames ? (
                  <Loader2 className="h-8 w-8 animate-spin mx-auto" />
                ) : (
                  <NumberTicker value={totalGames} />
                )}
              </div>
              <p className="text-muted-foreground mt-2">Total Games Played</p>
            </CardContent>
          </Card>
          <Card className="bg-card/50 backdrop-blur border-thunder-accent/20">
            <CardContent className="p-6 text-center">
              <div className="text-4xl font-bold font-mono text-thunder-accent">
                {isLoadingArenas ? (
                  <Loader2 className="h-8 w-8 animate-spin mx-auto" />
                ) : (
                  <NumberTicker value={totalArenas} />
                )}
              </div>
              <p className="text-muted-foreground mt-2">Total Arenas Created</p>
            </CardContent>
          </Card>
          <Card className="bg-card/50 backdrop-blur border-yellow-500/20">
            <CardContent className="p-6 text-center">
              <div className="text-4xl font-bold font-mono text-yellow-500">
                <NumberTicker value={2048} />
              </div>
              <p className="text-muted-foreground mt-2">Target Score</p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Demo Board Section */}
      <section className="py-12">
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <h2 className="text-3xl font-bold">
              Classic Gameplay,{" "}
              <span className="text-gradient">On-Chain Security</span>
            </h2>
            <p className="text-muted-foreground">
              Slide tiles to combine matching numbers and reach 2048. Every move
              is recorded on-chain, and in arena mode, your score stays encrypted
              until the game ends.
            </p>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-thunder-primary/20 p-2">
                  <Shield className="h-5 w-5 text-thunder-primary" />
                </div>
                <div>
                  <h3 className="font-semibold">FHE-Encrypted Scores</h3>
                  <p className="text-sm text-muted-foreground">
                    Your score is encrypted during gameplay, preventing competitors
                    from seeing your progress.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-thunder-accent/20 p-2">
                  <Lock className="h-5 w-5 text-thunder-accent" />
                </div>
                <div>
                  <h3 className="font-semibold">Fair Competition</h3>
                  <p className="text-sm text-muted-foreground">
                    No one can peek at scores until the arena ends, ensuring a
                    level playing field.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-yellow-500/20 p-2">
                  <Trophy className="h-5 w-5 text-yellow-500" />
                </div>
                <div>
                  <h3 className="font-semibold">Win Real Prizes</h3>
                  <p className="text-sm text-muted-foreground">
                    Compete in arenas for ETH prizes. The highest scorer takes
                    the majority of the prize pool.
                  </p>
                </div>
              </div>
            </div>
          </div>
          <div className="flex justify-center">
            <GameBoard
              board={demoBoard}
              onMove={() => {}}
              disabled
              className="w-80 h-80"
            />
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold mb-4">How It Works</h2>
          <p className="text-muted-foreground">Get started in just a few steps</p>
        </div>
        <div className="grid md:grid-cols-4 gap-6 max-w-5xl mx-auto">
          {[
            {
              step: "01",
              title: "Connect Wallet",
              description: "Connect your Ethereum wallet to get started",
            },
            {
              step: "02",
              title: "Pay Entry Fee",
              description: "Choose your entry fee (0.0001 - 1 ETH)",
            },
            {
              step: "03",
              title: "Play 2048",
              description: "Slide tiles and try to reach the highest score",
            },
            {
              step: "04",
              title: "Win Rewards",
              description: "Top scorers in arenas win the prize pool",
            },
          ].map((item) => (
            <Card key={item.step} className="bg-card/50 backdrop-blur">
              <CardContent className="p-6 text-center">
                <div className="text-5xl font-bold text-thunder-primary/30 mb-4">
                  {item.step}
                </div>
                <h3 className="font-semibold mb-2">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  )
}
