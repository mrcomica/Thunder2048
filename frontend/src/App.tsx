"use client"

import { Routes, Route } from "react-router-dom"
import { Layout } from "@/components/layout/Layout"
import { Home } from "@/pages/Home"
import { Lobby } from "@/pages/Lobby"
import { Game } from "@/pages/Game"
import { Arena } from "@/pages/Arena"
import { Leaderboard } from "@/pages/Leaderboard"
import { Toaster } from "@/components/ui/toaster"

function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="lobby" element={<Lobby />} />
          <Route path="game/:gameId?" element={<Game />} />
          <Route path="arena/:arenaId" element={<Arena />} />
          <Route path="leaderboard" element={<Leaderboard />} />
        </Route>
      </Routes>
      <Toaster />
    </>
  )
}

export default App
