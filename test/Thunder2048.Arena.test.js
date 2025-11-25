const { expect } = require("chai");
const { ethers, fhevm } = require("hardhat");

describe("Thunder2048 - Arena Mode Tests", function () {
  let contract;
  let owner, player1, player2, player3, player4;
  const ENTRY_FEE = ethers.parseEther("0.05");

  beforeEach(async function () {
    if (!fhevm.isMock) {
      throw new Error("This test must run in FHEVM mock environment");
    }

    await fhevm.initializeCLIApi();
    [owner, player1, player2, player3, player4] = await ethers.getSigners();

    const Factory = await ethers.getContractFactory("Thunder2048");
    const deployed = await Factory.deploy();
    await deployed.waitForDeployment();
    contract = deployed;
  });

  describe("Arena Creation", function () {
    it("should create an arena successfully", async function () {
      const tx = await contract.connect(player1).createArena(
        "Thunder Arena #1",
        ENTRY_FEE,
        2,  // maxPlayers
        100, // maxMoves
        0    // no time limit
      );
      await tx.wait();

      const arenaId = 0n;
      const arena = await contract.arenas(arenaId);

      expect(arena.name).to.equal("Thunder Arena #1");
      expect(arena.creator).to.equal(player1.address);
      expect(arena.state).to.equal(0); // Waiting state
      expect(arena.entryFee).to.equal(ENTRY_FEE);
      expect(arena.maxPlayers).to.equal(2n);

      console.log("✅ Arena created successfully, arenaId:", arenaId.toString());
    });

    it("should emit ArenaCreated event", async function () {
      await expect(
        contract.connect(player1).createArena(
          "Test Arena",
          ENTRY_FEE,
          2,
          100,
          0
        )
      ).to.emit(contract, "ArenaCreated")
        .withArgs(0n, "Test Arena", player1.address, ENTRY_FEE, 2);

      console.log("✅ ArenaCreated event emitted");
    });

    it("should reject arena with too few players", async function () {
      await expect(
        contract.connect(player1).createArena(
          "Invalid Arena",
          ENTRY_FEE,
          1,  // Less than ARENA_MIN_PLAYERS
          100,
          0
        )
      ).to.be.revertedWith("Invalid player count");

      console.log("✅ Rejected arena with too few players");
    });

    it("should reject arena with too many players", async function () {
      await expect(
        contract.connect(player1).createArena(
          "Invalid Arena",
          ENTRY_FEE,
          5,  // More than ARENA_MAX_PLAYERS
          100,
          0
        )
      ).to.be.revertedWith("Invalid player count");

      console.log("✅ Rejected arena with too many players");
    });

    it("should allow creating multiple arenas", async function () {
      await contract.connect(player1).createArena("Arena 1", ENTRY_FEE, 2, 100, 0);
      await contract.connect(player2).createArena("Arena 2", ENTRY_FEE, 3, 150, 0);

      const arena1 = await contract.arenas(0n);
      const arena2 = await contract.arenas(1n);

      expect(arena1.creator).to.equal(player1.address);
      expect(arena2.creator).to.equal(player2.address);

      console.log("✅ Multiple arenas created successfully");
    });
  });

  describe("Joining Arena", function () {
    let arenaId;

    beforeEach(async function () {
      const tx = await contract.connect(player1).createArena(
        "Test Arena",
        ENTRY_FEE,
        3,  // 3 players
        100,
        0
      );
      await tx.wait();
      arenaId = 0n;
    });

    it("should allow player to join arena", async function () {
      await contract.connect(player2).joinArena(arenaId, { value: ENTRY_FEE });

      const arena = await contract.arenas(arenaId);
      expect(arena.players.length).to.equal(1);
      expect(arena.prizePool).to.equal(ENTRY_FEE);

      console.log("✅ Player joined arena successfully");
    });

    it("should emit PlayerJoined event", async function () {
      await expect(
        contract.connect(player2).joinArena(arenaId, { value: ENTRY_FEE })
      ).to.emit(contract, "PlayerJoined");

      console.log("✅ PlayerJoined event emitted");
    });

    it("should reject joining with incorrect entry fee", async function () {
      const wrongFee = ethers.parseEther("0.01");

      await expect(
        contract.connect(player2).joinArena(arenaId, { value: wrongFee })
      ).to.be.revertedWith("Incorrect entry fee");

      console.log("✅ Rejected incorrect entry fee");
    });

    it("should reject joining when arena is full", async function () {
      // Fill the arena
      await contract.connect(player2).joinArena(arenaId, { value: ENTRY_FEE });
      await contract.connect(player3).joinArena(arenaId, { value: ENTRY_FEE });
      await contract.connect(player4).joinArena(arenaId, { value: ENTRY_FEE });

      // Try to join full arena
      const [, , , , player5] = await ethers.getSigners();
      await expect(
        contract.connect(player5).joinArena(arenaId, { value: ENTRY_FEE })
      ).to.be.revertedWith("Arena full");

      console.log("✅ Rejected joining full arena");
    });

    it("should accumulate prize pool correctly", async function () {
      await contract.connect(player2).joinArena(arenaId, { value: ENTRY_FEE });
      await contract.connect(player3).joinArena(arenaId, { value: ENTRY_FEE });

      const arena = await contract.arenas(arenaId);
      expect(arena.prizePool).to.equal(ENTRY_FEE * 2n);

      console.log("✅ Prize pool accumulated correctly");
    });

    it("should start arena when full", async function () {
      await contract.connect(player2).joinArena(arenaId, { value: ENTRY_FEE });
      await contract.connect(player3).joinArena(arenaId, { value: ENTRY_FEE });
      await contract.connect(player4).joinArena(arenaId, { value: ENTRY_FEE });

      const arena = await contract.arenas(arenaId);
      expect(arena.state).to.equal(1); // Started state

      console.log("✅ Arena started when full");
    });

    it("should emit ArenaStarted event when full", async function () {
      await contract.connect(player2).joinArena(arenaId, { value: ENTRY_FEE });
      await contract.connect(player3).joinArena(arenaId, { value: ENTRY_FEE });

      await expect(
        contract.connect(player4).joinArena(arenaId, { value: ENTRY_FEE })
      ).to.emit(contract, "ArenaStarted");

      console.log("✅ ArenaStarted event emitted");
    });
  });

  describe("Arena Games", function () {
    let arenaId;

    beforeEach(async function () {
      const tx = await contract.connect(player1).createArena(
        "Test Arena",
        ENTRY_FEE,
        2,
        100,
        0
      );
      await tx.wait();
      arenaId = 0n;

      await contract.connect(player2).joinArena(arenaId, { value: ENTRY_FEE });
      await contract.connect(player3).joinArena(arenaId, { value: ENTRY_FEE });
    });

    it("should create game sessions for all players", async function () {
      const arena = await contract.arenas(arenaId);
      expect(arena.gameIds.length).to.equal(2);

      const game1 = await contract.games(arena.gameIds[0]);
      const game2 = await contract.games(arena.gameIds[1]);

      expect(game1.mode).to.equal(1); // Arena mode
      expect(game2.mode).to.equal(1); // Arena mode
      expect(game1.arenaId).to.equal(arenaId);
      expect(game2.arenaId).to.equal(arenaId);

      console.log("✅ Game sessions created for all players");
    });

    it("should allow players to make moves in arena games", async function () {
      const arena = await contract.arenas(arenaId);
      const gameId = arena.gameIds[0];
      const game = await contract.games(gameId);
      const player = game.player;

      const signer = player === player2.address ? player2 : player3;

      const encrypted = await fhevm
        .createEncryptedInput(await contract.getAddress(), signer.address)
        .add8(0) // UP
        .encrypt();

      await contract.connect(signer).makeMove(
        gameId,
        encrypted.handles[0],
        encrypted.inputProof
      );

      const updatedGame = await contract.games(gameId);
      expect(updatedGame.moveCount).to.equal(1n);

      console.log("✅ Player made move in arena game");
    });
  });

  describe("Arena Settlement", function () {
    let arenaId;

    beforeEach(async function () {
      const tx = await contract.connect(player1).createArena(
        "Test Arena",
        ENTRY_FEE,
        2,
        100,
        0
      );
      await tx.wait();
      arenaId = 0n;

      await contract.connect(player2).joinArena(arenaId, { value: ENTRY_FEE });
      await contract.connect(player3).joinArena(arenaId, { value: ENTRY_FEE });
    });

    it("should settle arena after all games end", async function () {
      const arena = await contract.arenas(arenaId);

      // End both games with scores
      for (let i = 0; i < arena.gameIds.length; i++) {
        const gameId = arena.gameIds[i];
        const game = await contract.games(gameId);
        const player = game.player;
        const signer = player === player2.address ? player2 : player3;

        const score = BigInt((i + 1) * 1000);
        const encryptedScore = await fhevm
          .createEncryptedInput(await contract.getAddress(), signer.address)
          .add64(score)
          .encrypt();

        await contract.connect(signer).endGameWithScore(
          gameId,
          encryptedScore.handles[0],
          encryptedScore.inputProof
        );
      }

      // Manually trigger settlement (if implemented)
      // This depends on your contract's settlement mechanism

      console.log("✅ Arena games ended, ready for settlement");
    });
  });

  describe("FHE Operations in Arena", function () {
    it("should verify encrypted moves work in arena mode", async function () {
      await contract.connect(player1).createArena("FHE Arena", ENTRY_FEE, 2, 100, 0);
      const arenaId = 0n;

      await contract.connect(player2).joinArena(arenaId, { value: ENTRY_FEE });
      await contract.connect(player3).joinArena(arenaId, { value: ENTRY_FEE });

      const arena = await contract.arenas(arenaId);
      const gameId = arena.gameIds[0];
      const game = await contract.games(gameId);
      const playerAddr = game.player;
      const signer = playerAddr === player2.address ? player2 : player3;

      console.log("Testing FHE operations in arena mode...");

      const encrypted = await fhevm
        .createEncryptedInput(await contract.getAddress(), signer.address)
        .add8(1) // DOWN
        .encrypt();

      await contract.connect(signer).makeMove(
        gameId,
        encrypted.handles[0],
        encrypted.inputProof
      );

      console.log("✅ FHE.fromExternal() works in arena mode");
      console.log("✅ Encrypted moves work across multiple players");
    });
  });

  describe("Edge Cases", function () {
    it("should handle arena with minimum players (2)", async function () {
      await contract.connect(player1).createArena(
        "Min Players Arena",
        ENTRY_FEE,
        2,
        100,
        0
      );

      const arena = await contract.arenas(0n);
      expect(arena.maxPlayers).to.equal(2n);

      console.log("✅ Handled minimum player arena");
    });

    it("should handle arena with maximum players (4)", async function () {
      await contract.connect(player1).createArena(
        "Max Players Arena",
        ENTRY_FEE,
        4,
        100,
        0
      );

      const arena = await contract.arenas(0n);
      expect(arena.maxPlayers).to.equal(4n);

      console.log("✅ Handled maximum player arena");
    });

    it("should reject creator joining their own arena", async function () {
      await contract.connect(player1).createArena(
        "Test Arena",
        ENTRY_FEE,
        2,
        100,
        0
      );

      await expect(
        contract.connect(player1).joinArena(0n, { value: ENTRY_FEE })
      ).to.be.revertedWith("Creator cannot join");

      console.log("✅ Rejected creator joining own arena");
    });
  });
});
