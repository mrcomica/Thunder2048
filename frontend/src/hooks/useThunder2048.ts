import { useReadContract, useWriteContract, useWaitForTransactionReceipt, useAccount, useWalletClient } from "wagmi";
import { useEffect, useRef, useState } from "react";
import { parseEther } from "viem";
import { THUNDER_2048_ADDRESS, THUNDER_2048_ABI, GameState, ArenaState } from "@/constants/contracts";
import {
  showTransactionSubmittedToast,
  showSuccessToast,
  showErrorToast,
} from "@/hooks/useTransactionToast";
import { encryptScore } from "@/lib/fhe";

// ============ Read Hooks ============

export const useGame = (gameId: bigint | undefined) => {
  return useReadContract({
    address: THUNDER_2048_ADDRESS,
    abi: THUNDER_2048_ABI,
    functionName: "getGame",
    args: gameId !== undefined ? [gameId] : undefined,
    query: {
      enabled: gameId !== undefined,
    },
  });
};

export const useArena = (arenaId: bigint | undefined) => {
  return useReadContract({
    address: THUNDER_2048_ADDRESS,
    abi: THUNDER_2048_ABI,
    functionName: "getArena",
    args: arenaId !== undefined ? [arenaId] : undefined,
    query: {
      enabled: arenaId !== undefined,
    },
  });
};

export const useArenaPlayers = (arenaId: bigint | undefined) => {
  return useReadContract({
    address: THUNDER_2048_ADDRESS,
    abi: THUNDER_2048_ABI,
    functionName: "getArenaPlayers",
    args: arenaId !== undefined ? [arenaId] : undefined,
    query: {
      enabled: arenaId !== undefined,
    },
  });
};

export const useArenaGameIds = (arenaId: bigint | undefined) => {
  return useReadContract({
    address: THUNDER_2048_ADDRESS,
    abi: THUNDER_2048_ABI,
    functionName: "getArenaGameIds",
    args: arenaId !== undefined ? [arenaId] : undefined,
    query: {
      enabled: arenaId !== undefined,
    },
  });
};

export const usePlayerStats = (address: `0x${string}` | undefined) => {
  return useReadContract({
    address: THUNDER_2048_ADDRESS,
    abi: THUNDER_2048_ABI,
    functionName: "getPlayerStats",
    args: address ? [address] : undefined,
    query: {
      enabled: !!address,
    },
  });
};

export const useCellOccupied = (gameId: bigint | undefined, position: number) => {
  return useReadContract({
    address: THUNDER_2048_ADDRESS,
    abi: THUNDER_2048_ABI,
    functionName: "isCellOccupied",
    args: gameId !== undefined ? [gameId, position] : undefined,
    query: {
      enabled: gameId !== undefined,
    },
  });
};

export const useNextGameId = () => {
  return useReadContract({
    address: THUNDER_2048_ADDRESS,
    abi: THUNDER_2048_ABI,
    functionName: "nextGameId",
  });
};

export const useNextArenaId = () => {
  return useReadContract({
    address: THUNDER_2048_ADDRESS,
    abi: THUNDER_2048_ABI,
    functionName: "nextArenaId",
  });
};

// Hook to get all arenas
export const useAllArenas = () => {
  const { data: nextArenaId, isLoading: isLoadingCount } = useNextArenaId();

  const arenaCount = nextArenaId ? Number(nextArenaId) : 0;
  const arenaIds = Array.from({ length: arenaCount }, (_, i) => BigInt(i));

  // We'll fetch arena data in the component using useArena for each
  return {
    arenaIds,
    arenaCount,
    isLoading: isLoadingCount,
  };
};

// Hook to get arena with additional details
export const useArenaWithDetails = (arenaId: bigint | undefined) => {
  const arenaResult = useReadContract({
    address: THUNDER_2048_ADDRESS,
    abi: THUNDER_2048_ABI,
    functionName: "arenas",
    args: arenaId !== undefined ? [arenaId] : undefined,
    query: {
      enabled: arenaId !== undefined,
    },
  });

  const playersResult = useArenaPlayers(arenaId);

  return {
    data: arenaResult.data,
    players: playersResult.data,
    isLoading: arenaResult.isLoading || playersResult.isLoading,
    error: arenaResult.error || playersResult.error,
  };
};

// ============ Write Hooks ============

export const useCreateSoloGame = () => {
  const { writeContract, data: hash, isPending, error: writeError } = useWriteContract();
  const { isLoading: isConfirming, isSuccess, isError, error: receiptError } = useWaitForTransactionReceipt({
    hash,
  });
  const toastShownRef = useRef<{ submitted?: string; success?: string; error?: string }>({});

  // Show toast when transaction is submitted
  useEffect(() => {
    if (hash && toastShownRef.current.submitted !== hash) {
      toastShownRef.current.submitted = hash;
      showTransactionSubmittedToast(hash, "Creating Solo Game");
    }
  }, [hash]);

  // Show toast when transaction is confirmed
  useEffect(() => {
    if (hash && isSuccess && toastShownRef.current.success !== hash) {
      toastShownRef.current.success = hash;
      showSuccessToast("Game Created!", "Your solo game has been created successfully.", hash);
    }
  }, [hash, isSuccess]);

  // Show toast when transaction fails
  useEffect(() => {
    if (hash && isError && toastShownRef.current.error !== hash) {
      toastShownRef.current.error = hash;
      const errorMsg = (receiptError as Error | null)?.message || (writeError as Error | null)?.message || "Failed to create solo game.";
      showErrorToast("Transaction Failed", errorMsg);
    }
  }, [hash, isError, receiptError, writeError]);

  const createSoloGame = async (entryFee: string) => {
    toastShownRef.current = {};
    writeContract({
      address: THUNDER_2048_ADDRESS,
      abi: THUNDER_2048_ABI,
      functionName: "createSoloGame",
      value: parseEther(entryFee),
    });
  };

  return {
    createSoloGame,
    isPending,
    isConfirming,
    isSuccess,
    error: writeError,
    hash,
  };
};

export const useMakeMove = () => {
  const { writeContract, data: hash, isPending, error: writeError } = useWriteContract();
  const { isLoading: isConfirming, isSuccess, isError, error: receiptError } = useWaitForTransactionReceipt({
    hash,
  });
  const toastShownRef = useRef<{ submitted?: string; success?: string; error?: string }>({});

  useEffect(() => {
    if (hash && toastShownRef.current.submitted !== hash) {
      toastShownRef.current.submitted = hash;
      showTransactionSubmittedToast(hash, "Making Move");
    }
  }, [hash]);

  useEffect(() => {
    if (hash && isSuccess && toastShownRef.current.success !== hash) {
      toastShownRef.current.success = hash;
      showSuccessToast("Move Complete!", "Your move has been processed.", hash);
    }
  }, [hash, isSuccess]);

  useEffect(() => {
    if (hash && isError && toastShownRef.current.error !== hash) {
      toastShownRef.current.error = hash;
      const errorMsg = (receiptError as Error | null)?.message || (writeError as Error | null)?.message || "Failed to process move.";
      showErrorToast("Move Failed", errorMsg);
    }
  }, [hash, isError, receiptError, writeError]);

  const makeMove = async (gameId: bigint, direction: 0 | 1 | 2 | 3) => {
    toastShownRef.current = {};
    writeContract({
      address: THUNDER_2048_ADDRESS,
      abi: THUNDER_2048_ABI,
      functionName: "makeMove",
      args: [gameId, direction],
    });
  };

  return {
    makeMove,
    isPending,
    isConfirming,
    isSuccess,
    error: writeError,
    hash,
  };
};

export const useEndGame = () => {
  const { writeContract, data: hash, isPending: isWritePending, error: writeError } = useWriteContract();
  const { isLoading: isConfirming, isSuccess, isError, error: receiptError } = useWaitForTransactionReceipt({
    hash,
  });
  const toastShownRef = useRef<{ submitted?: string; success?: string; error?: string }>({});
  const { address } = useAccount();
  const { data: walletClient } = useWalletClient();
  const [isEncrypting, setIsEncrypting] = useState(false);

  useEffect(() => {
    if (hash && toastShownRef.current.submitted !== hash) {
      toastShownRef.current.submitted = hash;
      showTransactionSubmittedToast(hash, "Submitting Score (FHE Encrypted)");
    }
  }, [hash]);

  useEffect(() => {
    if (hash && isSuccess && toastShownRef.current.success !== hash) {
      toastShownRef.current.success = hash;
      showSuccessToast("Score Submitted!", "Your encrypted score has been submitted successfully.", hash);
    }
  }, [hash, isSuccess]);

  useEffect(() => {
    if (hash && isError && toastShownRef.current.error !== hash) {
      toastShownRef.current.error = hash;
      const errorMsg = (receiptError as Error | null)?.message || (writeError as Error | null)?.message || "Failed to submit score.";
      showErrorToast("Score Submission Failed", errorMsg);
    }
  }, [hash, isError, receiptError, writeError]);

  const endGame = async (gameId: bigint, score?: bigint) => {
    if (!address) {
      showErrorToast("Wallet Not Connected", "Please connect your wallet to submit score.");
      return;
    }

    toastShownRef.current = {};

    // If score is provided, encrypt and submit with FHE
    if (score !== undefined && score > 0n) {
      try {
        setIsEncrypting(true);
        console.log('[useEndGame] Encrypting score:', score.toString());

        // Encrypt the score using FHE
        const provider = walletClient?.transport;
        const { scoreHandle, proof } = await encryptScore(score, address, provider);

        console.log('[useEndGame] Score encrypted, submitting to contract...');
        console.log('[useEndGame] scoreHandle:', scoreHandle);
        console.log('[useEndGame] proof length:', proof.length);

        setIsEncrypting(false);

        // Call endGameWithScore with encrypted score
        writeContract({
          address: THUNDER_2048_ADDRESS,
          abi: THUNDER_2048_ABI,
          functionName: "endGameWithScore",
          args: [gameId, scoreHandle, proof],
        });
      } catch (error) {
        setIsEncrypting(false);
        console.error('[useEndGame] FHE encryption failed:', error);
        showErrorToast("Encryption Failed", (error as Error)?.message || "Failed to encrypt score.");
      }
    } else {
      // No score provided, just end the game without score submission
      writeContract({
        address: THUNDER_2048_ADDRESS,
        abi: THUNDER_2048_ABI,
        functionName: "endGame",
        args: [gameId],
      });
    }
  };

  return {
    endGame,
    isPending: isWritePending || isEncrypting,
    isEncrypting,
    isConfirming,
    isSuccess,
    error: writeError,
    hash,
  };
};

export const useRequestScoreReveal = () => {
  const { writeContract, data: hash, isPending, error: writeError } = useWriteContract();
  const { isLoading: isConfirming, isSuccess, isError, error: receiptError } = useWaitForTransactionReceipt({
    hash,
  });
  const toastShownRef = useRef<{ submitted?: string; success?: string; error?: string }>({});

  useEffect(() => {
    if (hash && toastShownRef.current.submitted !== hash) {
      toastShownRef.current.submitted = hash;
      showTransactionSubmittedToast(hash, "Revealing Score");
    }
  }, [hash]);

  useEffect(() => {
    if (hash && isSuccess && toastShownRef.current.success !== hash) {
      toastShownRef.current.success = hash;
      showSuccessToast("Score Revealed!", "Your score has been revealed.", hash);
    }
  }, [hash, isSuccess]);

  useEffect(() => {
    if (hash && isError && toastShownRef.current.error !== hash) {
      toastShownRef.current.error = hash;
      const errorMsg = (receiptError as Error | null)?.message || (writeError as Error | null)?.message || "Failed to reveal score.";
      showErrorToast("Score Reveal Failed", errorMsg);
    }
  }, [hash, isError, receiptError, writeError]);

  const requestScoreReveal = async (gameId: bigint) => {
    toastShownRef.current = {};
    writeContract({
      address: THUNDER_2048_ADDRESS,
      abi: THUNDER_2048_ABI,
      functionName: "requestScoreReveal",
      args: [gameId],
    });
  };

  return {
    requestScoreReveal,
    isPending,
    isConfirming,
    isSuccess,
    error: writeError,
    hash,
  };
};

export const useCreateArena = () => {
  const { writeContract, data: hash, isPending, error: writeError } = useWriteContract();
  const { isLoading: isConfirming, isSuccess, isError, error: receiptError } = useWaitForTransactionReceipt({
    hash,
  });
  const toastShownRef = useRef<{ submitted?: string; success?: string; error?: string }>({});

  useEffect(() => {
    if (hash && toastShownRef.current.submitted !== hash) {
      toastShownRef.current.submitted = hash;
      showTransactionSubmittedToast(hash, "Creating Arena");
    }
  }, [hash]);

  useEffect(() => {
    if (hash && isSuccess && toastShownRef.current.success !== hash) {
      toastShownRef.current.success = hash;
      showSuccessToast("Arena Created!", "Your arena has been created successfully.", hash);
    }
  }, [hash, isSuccess]);

  useEffect(() => {
    if (hash && isError && toastShownRef.current.error !== hash) {
      toastShownRef.current.error = hash;
      const errorMsg = (receiptError as Error | null)?.message || (writeError as Error | null)?.message || "Failed to create arena.";
      showErrorToast("Create Arena Failed", errorMsg);
    }
  }, [hash, isError, receiptError, writeError]);

  const createArena = async (
    name: string,
    entryFee: string,
    maxPlayers: number,
    maxMoves: number,
    timeLimit: number
  ) => {
    toastShownRef.current = {};
    writeContract({
      address: THUNDER_2048_ADDRESS,
      abi: THUNDER_2048_ABI,
      functionName: "createArena",
      args: [name, BigInt(maxPlayers), BigInt(maxMoves), BigInt(timeLimit)],
      value: parseEther(entryFee),
    });
  };

  return {
    createArena,
    isPending,
    isConfirming,
    isSuccess,
    error: writeError,
    hash,
  };
};

export const useJoinArena = () => {
  const { writeContract, data: hash, isPending, error: writeError } = useWriteContract();
  const { isLoading: isConfirming, isSuccess, isError, error: receiptError } = useWaitForTransactionReceipt({
    hash,
  });
  const toastShownRef = useRef<{ submitted?: string; success?: string; error?: string }>({});

  useEffect(() => {
    if (hash && toastShownRef.current.submitted !== hash) {
      toastShownRef.current.submitted = hash;
      showTransactionSubmittedToast(hash, "Joining Arena");
    }
  }, [hash]);

  useEffect(() => {
    if (hash && isSuccess && toastShownRef.current.success !== hash) {
      toastShownRef.current.success = hash;
      showSuccessToast("Joined Arena!", "You have joined the arena successfully.", hash);
    }
  }, [hash, isSuccess]);

  useEffect(() => {
    if (hash && isError && toastShownRef.current.error !== hash) {
      toastShownRef.current.error = hash;
      const errorMsg = (receiptError as Error | null)?.message || (writeError as Error | null)?.message || "Failed to join arena.";
      showErrorToast("Join Arena Failed", errorMsg);
    }
  }, [hash, isError, receiptError, writeError]);

  const joinArena = async (arenaId: bigint, entryFee: bigint) => {
    toastShownRef.current = {};
    writeContract({
      address: THUNDER_2048_ADDRESS,
      abi: THUNDER_2048_ABI,
      functionName: "joinArena",
      args: [arenaId],
      value: entryFee,
    });
  };

  return {
    joinArena,
    isPending,
    isConfirming,
    isSuccess,
    error: writeError,
    hash,
  };
};

export const useStartArena = () => {
  const { writeContract, data: hash, isPending, error: writeError } = useWriteContract();
  const { isLoading: isConfirming, isSuccess, isError, error: receiptError } = useWaitForTransactionReceipt({
    hash,
  });
  const toastShownRef = useRef<{ submitted?: string; success?: string; error?: string }>({});

  useEffect(() => {
    if (hash && toastShownRef.current.submitted !== hash) {
      toastShownRef.current.submitted = hash;
      showTransactionSubmittedToast(hash, "Starting Arena");
    }
  }, [hash]);

  useEffect(() => {
    if (hash && isSuccess && toastShownRef.current.success !== hash) {
      toastShownRef.current.success = hash;
      showSuccessToast("Arena Started!", "The arena has been started.", hash);
    }
  }, [hash, isSuccess]);

  useEffect(() => {
    if (hash && isError && toastShownRef.current.error !== hash) {
      toastShownRef.current.error = hash;
      const errorMsg = (receiptError as Error | null)?.message || (writeError as Error | null)?.message || "Failed to start arena.";
      showErrorToast("Start Arena Failed", errorMsg);
    }
  }, [hash, isError, receiptError, writeError]);

  const startArena = async (arenaId: bigint) => {
    toastShownRef.current = {};
    writeContract({
      address: THUNDER_2048_ADDRESS,
      abi: THUNDER_2048_ABI,
      functionName: "startArena",
      args: [arenaId],
    });
  };

  return {
    startArena,
    isPending,
    isConfirming,
    isSuccess,
    error: writeError,
    hash,
  };
};

export const useSettleArena = () => {
  const { writeContract, data: hash, isPending, error: writeError } = useWriteContract();
  const { isLoading: isConfirming, isSuccess, isError, error: receiptError } = useWaitForTransactionReceipt({
    hash,
  });
  const toastShownRef = useRef<{ submitted?: string; success?: string; error?: string }>({});

  useEffect(() => {
    if (hash && toastShownRef.current.submitted !== hash) {
      toastShownRef.current.submitted = hash;
      showTransactionSubmittedToast(hash, "Settling Arena");
    }
  }, [hash]);

  useEffect(() => {
    if (hash && isSuccess && toastShownRef.current.success !== hash) {
      toastShownRef.current.success = hash;
      showSuccessToast("Arena Settled!", "The arena has been settled and prizes distributed.", hash);
    }
  }, [hash, isSuccess]);

  useEffect(() => {
    if (hash && isError && toastShownRef.current.error !== hash) {
      toastShownRef.current.error = hash;
      const errorMsg = (receiptError as Error | null)?.message || (writeError as Error | null)?.message || "Failed to settle arena.";
      showErrorToast("Settle Arena Failed", errorMsg);
    }
  }, [hash, isError, receiptError, writeError]);

  const settleArena = async (arenaId: bigint) => {
    toastShownRef.current = {};
    writeContract({
      address: THUNDER_2048_ADDRESS,
      abi: THUNDER_2048_ABI,
      functionName: "settleArena",
      args: [arenaId],
    });
  };

  return {
    settleArena,
    isPending,
    isConfirming,
    isSuccess,
    error: writeError,
    hash,
  };
};

// ============ Helper Functions ============

export interface GameData {
  player: `0x${string}`;
  mode: number;
  state: GameState;
  arenaId: bigint;
  entryFee: bigint;
  moveCount: bigint;
  startTime: bigint;
  endTime: bigint;
  revealedScore: bigint;
  scoreRevealed: boolean;
}

export const parseGameData = (data: any): GameData | null => {
  if (!data) return null;

  try {
    const [
      player,
      mode,
      state,
      arenaId,
      entryFee,
      moveCount,
      startTime,
      endTime,
      revealedScore,
      scoreRevealed,
    ] = data;

    return {
      player,
      mode: Number(mode),
      state: Number(state) as GameState,
      arenaId,
      entryFee,
      moveCount,
      startTime,
      endTime,
      revealedScore,
      scoreRevealed,
    };
  } catch (err) {
    console.error("[parseGameData] Error:", err);
    return null;
  }
};

export interface ArenaData {
  name: string;
  creator: `0x${string}`;
  state: ArenaState;
  entryFee: bigint;
  maxPlayers: bigint;
  currentPlayers: bigint;
  prizePool: bigint;
  winner: `0x${string}`;
  winningScore: bigint;
}

// Extended arena data from the raw arenas mapping (has more fields)
export interface ArenaRawData {
  name: string;
  creator: `0x${string}`;
  state: ArenaState;
  entryFee: bigint;
  maxPlayers: bigint;
  maxMoves: bigint;
  timeLimit: bigint;
  startTime: bigint;
  prizePool: bigint;
  winner: `0x${string}`;
  winningScore: bigint;
}

export const parseArenaData = (data: any): ArenaData | null => {
  if (!data) return null;

  try {
    const [
      name,
      creator,
      state,
      entryFee,
      maxPlayers,
      currentPlayers,
      prizePool,
      winner,
      winningScore,
    ] = data;

    return {
      name,
      creator,
      state: Number(state) as ArenaState,
      entryFee,
      maxPlayers,
      currentPlayers,
      prizePool,
      winner,
      winningScore,
    };
  } catch (err) {
    console.error("[parseArenaData] Error:", err);
    return null;
  }
};

// Parse data from arenas mapping (different from getArena)
export const parseArenaRawData = (data: any): ArenaRawData | null => {
  if (!data) return null;

  try {
    const [
      name,
      creator,
      state,
      entryFee,
      maxPlayers,
      maxMoves,
      timeLimit,
      startTime,
      prizePool,
      winner,
      winningScore,
    ] = data;

    return {
      name,
      creator,
      state: Number(state) as ArenaState,
      entryFee,
      maxPlayers,
      maxMoves,
      timeLimit,
      startTime,
      prizePool,
      winner,
      winningScore,
    };
  } catch (err) {
    console.error("[parseArenaRawData] Error:", err);
    return null;
  }
};

export const getGameStateLabel = (state: GameState): string => {
  switch (state) {
    case GameState.Active:
      return "Active";
    case GameState.Ended:
      return "Ended";
    case GameState.Revealed:
      return "Revealed";
    default:
      return "Unknown";
  }
};

export const getArenaStateLabel = (state: ArenaState): string => {
  switch (state) {
    case ArenaState.Waiting:
      return "Waiting";
    case ArenaState.Started:
      return "Started";
    case ArenaState.Finished:
      return "Finished";
    case ArenaState.Settled:
      return "Settled";
    default:
      return "Unknown";
  }
};

// Hook to get the player's game ID in an arena
export const usePlayerGameInArena = (arenaId: bigint | undefined, playerAddress: `0x${string}` | undefined) => {
  const { data: gameIds, isLoading: isLoadingGameIds } = useArenaGameIds(arenaId);
  const { data: arenaPlayers, isLoading: isLoadingPlayers } = useArenaPlayers(arenaId);

  // Find the player's index in the arena
  const playerIndex = arenaPlayers && playerAddress
    ? (arenaPlayers as `0x${string}`[]).findIndex(
        (p) => p.toLowerCase() === playerAddress.toLowerCase()
      )
    : -1;

  // Get the corresponding game ID
  const playerGameId = gameIds && playerIndex >= 0
    ? (gameIds as bigint[])[playerIndex]
    : undefined;

  return {
    gameId: playerGameId,
    playerIndex,
    isLoading: isLoadingGameIds || isLoadingPlayers,
  };
};
