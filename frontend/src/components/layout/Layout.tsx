"use client"

import { Outlet } from "react-router-dom"
import { Header } from "./Header"
import { Particles } from "@/components/magicui/particles"

export function Layout() {
  return (
    <div className="relative min-h-screen bg-background">
      {/* Background Effects */}
      <Particles
        className="fixed inset-0 -z-10"
        quantity={30}
        staticity={50}
        ease={50}
        color="#8B5CF6"
      />
      <div className="fixed inset-0 -z-10 bg-grid-pattern opacity-30" />

      {/* Header */}
      <Header />

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 py-6 mt-auto">
        <div className="container flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <p>Built with Zama fhEVM - Fully Homomorphic Encryption on Ethereum</p>
          <div className="flex items-center gap-4">
            <a href="#" className="hover:text-foreground transition-colors">
              Docs
            </a>
            <a href="#" className="hover:text-foreground transition-colors">
              GitHub
            </a>
            <a href="#" className="hover:text-foreground transition-colors">
              Discord
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
