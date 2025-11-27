import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function shortenAddress(address: string, chars = 4): string {
  if (!address) return ""
  return `${address.slice(0, chars + 2)}...${address.slice(-chars)}`
}

export function formatEther(value: bigint, decimals = 4): string {
  const eth = Number(value) / 1e18
  return eth.toFixed(decimals)
}

export function parseEther(value: string): bigint {
  return BigInt(Math.floor(parseFloat(value) * 1e18))
}

export function getTileClass(value: number): string {
  if (value === 0) return "bg-muted/50"
  if (value <= 2048) return `tile-${value}`
  return "tile-super"
}

export function getTileFontSize(value: number): string {
  if (value < 100) return "text-3xl"
  if (value < 1000) return "text-2xl"
  if (value < 10000) return "text-xl"
  return "text-lg"
}

export function formatNumber(num: number): string {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + "M"
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1) + "K"
  }
  return num.toString()
}

export function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60

  if (hours > 0) {
    return `${hours}h ${minutes}m`
  }
  if (minutes > 0) {
    return `${minutes}m ${secs}s`
  }
  return `${secs}s`
}
