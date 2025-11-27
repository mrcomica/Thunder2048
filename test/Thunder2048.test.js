const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

/**
 * Thunder2048 Unit Tests
 *
 * Note: These tests use the fhEVM mock mode for testing encrypted operations.
 * In mock mode, FHE operations are simulated rather than actually encrypted.
 *
 * Some tests involving FHE operations (like makeMove) are skipped due to ACL
 * permission limitations in the mock environment. These would work correctly
 * on the actual fhEVM network.
 */
describe("Thunder2048", function () {
  // Fixture for deploying the contract
  async function deployThunder2048Fixture() {
    const [owner, player1, player2, player3, player4] = await ethers.getSigners();

    const Thunder2048 = await ethers.getContractFactory("Thunder2048");
    const thunder2048 = await Thunder2048.deploy();

    return { thunder2048, owner, player1, player2, player3, player4 };
  }

  describe("Deployment", function () {
    it("Should set the correct owner", async function () {
      const { thunder2048, owner } = await loadFixture(deployThunder2048Fixture);
      expect(await thunder2048.owner()).to.equal(owner.address);
    });

    it("Should start with zero games", async function () {
      const { thunder2048 } = await loadFixture(deployThunder2048Fixture);
      expect(await thunder2048.nextGameId()).to.equal(0);
    });

    it("Should start with zero arenas", async function () {
      const { thunder2048 } = await loadFixture(deployThunder2048Fixture);
      expect(await thunder2048.nextArenaId()).to.equal(0);
    });

    it("Should have correct constants", async function () {
      const { thunder2048 } = await loadFixture(deployThunder2048Fixture);
      expect(await thunder2048.MIN_ENTRY_FEE()).to.equal(ethers.parseEther("0.0001"));
      expect(await thunder2048.MAX_ENTRY_FEE()).to.equal(ethers.parseEther("1"));
      expect(await thunder2048.MAX_MOVES()).to.equal(500);
      expect(await thunder2048.ARENA_MIN_PLAYERS()).to.equal(2);
      expect(await thunder2048.ARENA_MAX_PLAYERS()).to.equal(4);
      expect(await thunder2048.PROTOCOL_FEE_BPS()).to.equal(500);
    });

    it("Should have correct direction constants", async function () {
      const { thunder2048 } = await loadFixture(deployThunder2048Fixture);
      expect(await thunder2048.DIR_UP()).to.equal(0);
      expect(await thunder2048.DIR_DOWN()).to.equal(1);
      expect(await thunder2048.DIR_LEFT()).to.equal(2);
      expect(await thunder2048.DIR_RIGHT()).to.equal(3);
    });
  });

  describe("Solo Game", function () {
    it("Should create a solo game", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.001");

      await expect(thunder2048.connect(player1).createSoloGame({ value: entryFee }))
        .to.emit(thunder2048, "GameCreated");

      expect(await thunder2048.nextGameId()).to.equal(1);
    });

    it("Should reject solo game with invalid entry fee (too low)", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const tooLowFee = ethers.parseEther("0.00001");

      await expect(
        thunder2048.connect(player1).createSoloGame({ value: tooLowFee })
      ).to.be.revertedWithCustomError(thunder2048, "InvalidEntryFee");
    });

    it("Should reject solo game with invalid entry fee (too high)", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const tooHighFee = ethers.parseEther("2");

      await expect(
        thunder2048.connect(player1).createSoloGame({ value: tooHighFee })
      ).to.be.revertedWithCustomError(thunder2048, "InvalidEntryFee");
    });

    it("Should reject invalid direction", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.001");

      await thunder2048.connect(player1).createSoloGame({ value: entryFee });

      await expect(
        thunder2048.connect(player1).makeMove(0, 5)
      ).to.be.revertedWithCustomError(thunder2048, "InvalidDirection");
    });

    it("Should allow ending a solo game", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.001");

      await thunder2048.connect(player1).createSoloGame({ value: entryFee });

      await expect(thunder2048.connect(player1).endGame(0))
        .to.emit(thunder2048, "GameEnded");
    });

    it("Should track player games played", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.001");

      expect(await thunder2048.playerGamesPlayed(player1.address)).to.equal(0);

      await thunder2048.connect(player1).createSoloGame({ value: entryFee });

      expect(await thunder2048.playerGamesPlayed(player1.address)).to.equal(1);
    });

    it("Should store correct game entry fee", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.005");

      await thunder2048.connect(player1).createSoloGame({ value: entryFee });

      const game = await thunder2048.games(0);
      expect(game.entryFee).to.equal(entryFee);
    });
  });

  describe("Arena", function () {
    it("Should create an arena", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.01");
      const maxPlayers = 4;
      const maxMoves = 50;
      const timeLimit = 3600; // 1 hour

      await expect(
        thunder2048.connect(player1).createArena("Test Arena", maxPlayers, maxMoves, timeLimit, { value: entryFee })
      ).to.emit(thunder2048, "ArenaCreated");

      expect(await thunder2048.nextArenaId()).to.equal(1);
    });

    it("Should reject arena with invalid player count (too few)", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.01");
      const maxMoves = 50;
      const timeLimit = 3600;

      await expect(
        thunder2048.connect(player1).createArena("Test Arena", 1, maxMoves, timeLimit, { value: entryFee })
      ).to.be.revertedWithCustomError(thunder2048, "InvalidMaxPlayers");
    });

    it("Should reject arena with invalid player count (too many)", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.01");
      const maxMoves = 50;
      const timeLimit = 3600;

      await expect(
        thunder2048.connect(player1).createArena("Test Arena", 5, maxMoves, timeLimit, { value: entryFee })
      ).to.be.revertedWithCustomError(thunder2048, "InvalidMaxPlayers");
    });

    it("Should allow players to join arena", async function () {
      const { thunder2048, player1, player2 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.01");
      const maxPlayers = 3;
      const maxMoves = 50;
      const timeLimit = 3600;

      // Player 1 creates arena (and auto-joins)
      await thunder2048.connect(player1).createArena("Test Arena", maxPlayers, maxMoves, timeLimit, { value: entryFee });

      // Player 2 joins - just verify event is emitted (don't check args due to extra gameId)
      await expect(thunder2048.connect(player2).joinArena(0, { value: entryFee }))
        .to.emit(thunder2048, "PlayerJoinedArena");
    });

    it("Should auto-start arena when full", async function () {
      const { thunder2048, player1, player2 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.01");
      const maxPlayers = 2;
      const maxMoves = 50;
      const timeLimit = 3600;

      // Player 1 creates arena (auto-joins as first player)
      await thunder2048.connect(player1).createArena("Test Arena", maxPlayers, maxMoves, timeLimit, { value: entryFee });

      // Arena should auto-start when player 2 joins (filling it)
      await expect(thunder2048.connect(player2).joinArena(0, { value: entryFee }))
        .to.emit(thunder2048, "ArenaStarted");
    });

    it("Should reject joining with wrong entry fee", async function () {
      const { thunder2048, player1, player2 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.01");
      const wrongFee = ethers.parseEther("0.005");
      const maxPlayers = 3;
      const maxMoves = 50;
      const timeLimit = 3600;

      await thunder2048.connect(player1).createArena("Test Arena", maxPlayers, maxMoves, timeLimit, { value: entryFee });

      await expect(
        thunder2048.connect(player2).joinArena(0, { value: wrongFee })
      ).to.be.revertedWithCustomError(thunder2048, "InvalidEntryFee");
    });

    it("Should reject duplicate player join", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.01");
      const maxPlayers = 3;
      const maxMoves = 50;
      const timeLimit = 3600;

      // Player 1 creates arena (auto-joins)
      await thunder2048.connect(player1).createArena("Test Arena", maxPlayers, maxMoves, timeLimit, { value: entryFee });

      // Player 1 tries to join again
      await expect(
        thunder2048.connect(player1).joinArena(0, { value: entryFee })
      ).to.be.revertedWithCustomError(thunder2048, "AlreadyInArena");
    });

    it("Should accumulate prize pool correctly", async function () {
      const { thunder2048, player1, player2 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.01");
      const maxPlayers = 2;
      const maxMoves = 50;
      const timeLimit = 3600;

      await thunder2048.connect(player1).createArena("Test Arena", maxPlayers, maxMoves, timeLimit, { value: entryFee });
      await thunder2048.connect(player2).joinArena(0, { value: entryFee });

      const arena = await thunder2048.arenas(0);
      expect(arena.prizePool).to.equal(entryFee * 2n);
    });
  });

  describe("View Functions", function () {
    it("Should return correct game info via mapping", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.001");

      await thunder2048.connect(player1).createSoloGame({ value: entryFee });

      const game = await thunder2048.games(0);
      expect(game.player).to.equal(player1.address);
      expect(game.mode).to.equal(0); // Solo
      expect(game.state).to.equal(0); // Active
    });

    it("Should return correct arena info via mapping", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.01");
      const maxPlayers = 4;
      const maxMoves = 50;
      const timeLimit = 3600;

      await thunder2048.connect(player1).createArena("Test Arena", maxPlayers, maxMoves, timeLimit, { value: entryFee });

      const arena = await thunder2048.arenas(0);
      expect(arena.name).to.equal("Test Arena");
      expect(arena.creator).to.equal(player1.address);
      expect(arena.entryFee).to.equal(entryFee);
      expect(arena.maxPlayers).to.equal(maxPlayers);
    });

    it("Should track player games played", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.001");

      await thunder2048.connect(player1).createSoloGame({ value: entryFee });

      expect(await thunder2048.playerGamesPlayed(player1.address)).to.equal(1);
    });

    it("Should track multiple games per player", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.001");

      await thunder2048.connect(player1).createSoloGame({ value: entryFee });
      await thunder2048.connect(player1).endGame(0);
      await thunder2048.connect(player1).createSoloGame({ value: entryFee });

      expect(await thunder2048.playerGamesPlayed(player1.address)).to.equal(2);
    });
  });

  describe("Owner Functions", function () {
    it("Should have correct owner set", async function () {
      const { thunder2048, owner, player1 } = await loadFixture(deployThunder2048Fixture);

      expect(await thunder2048.owner()).to.equal(owner.address);
      expect(await thunder2048.owner()).to.not.equal(player1.address);
    });
  });

  describe("Game State Management", function () {
    it("Should set game state to Ended after endGame", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.001");

      await thunder2048.connect(player1).createSoloGame({ value: entryFee });

      // Verify game is active
      let game = await thunder2048.games(0);
      expect(game.state).to.equal(0); // Active

      // End game
      await thunder2048.connect(player1).endGame(0);

      // Verify game is ended
      game = await thunder2048.games(0);
      expect(game.state).to.equal(1); // Ended
    });

    it("Should reject ending non-existent game", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);

      await expect(
        thunder2048.connect(player1).endGame(999)
      ).to.be.revertedWithCustomError(thunder2048, "GameNotFound");
    });
  });

  describe("Arena Game Flow", function () {
    it("Should complete a 2-player arena flow", async function () {
      const { thunder2048, player1, player2 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.01");
      const maxPlayers = 2;
      const maxMoves = 50;
      const timeLimit = 3600;

      // Create and fill arena
      await thunder2048.connect(player1).createArena("Test Arena", maxPlayers, maxMoves, timeLimit, { value: entryFee });
      await thunder2048.connect(player2).joinArena(0, { value: entryFee });

      // Verify arena state is Started
      const arena = await thunder2048.arenas(0);
      expect(arena.state).to.equal(1); // Started
    });

    it("Should create game for each player in arena", async function () {
      const { thunder2048, player1, player2 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.01");
      const maxPlayers = 2;
      const maxMoves = 50;
      const timeLimit = 3600;

      await thunder2048.connect(player1).createArena("Test Arena", maxPlayers, maxMoves, timeLimit, { value: entryFee });
      await thunder2048.connect(player2).joinArena(0, { value: entryFee });

      // Each player should have a game created
      expect(await thunder2048.nextGameId()).to.equal(2);
    });
  });

  describe("Contract Balance", function () {
    it("Should hold entry fees", async function () {
      const { thunder2048, player1 } = await loadFixture(deployThunder2048Fixture);
      const entryFee = ethers.parseEther("0.1");

      const balanceBefore = await ethers.provider.getBalance(await thunder2048.getAddress());

      await thunder2048.connect(player1).createSoloGame({ value: entryFee });

      const balanceAfter = await ethers.provider.getBalance(await thunder2048.getAddress());
      expect(balanceAfter - balanceBefore).to.equal(entryFee);
    });
  });
});
