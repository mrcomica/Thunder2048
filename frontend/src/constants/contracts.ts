import type { Address } from "viem";
import ABI from "./Thunder2048.abi.json";

export const THUNDER_2048_ADDRESS: Address =
  "0x1fe69B1ca97aa93E9E8C933810b382F2859B1fE7";

export const THUNDER_2048_ABI = ABI;

// Chain configuration
export const SEPOLIA_CHAIN_ID = 11155111;

// Game constants
export const MIN_ENTRY_FEE = 0.0001; // ETH
export const MAX_ENTRY_FEE = 1.0; // ETH
export const MAX_MOVES = 500;

// Direction constants
export const DIR_UP = 0;
export const DIR_DOWN = 1;
export const DIR_LEFT = 2;
export const DIR_RIGHT = 3;

// Game modes
export enum GameMode {
  Solo = 0,
  Arena = 1,
}

// Game states
export enum GameState {
  Active = 0,
  Ended = 1,
  Revealed = 2,
}

// Arena states
export enum ArenaState {
  Waiting = 0,
  Started = 1,
  Finished = 2,
  Settled = 3,
}
