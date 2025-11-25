const { expect } = require("chai");
const { ethers, fhevm } = require("hardhat");

describe("Thunder2048 - Solo Game Mode Tests", function () {
  let contract;
  let owner, player1, player2;
  const ENTRY_FEE = ethers.parseEther("0.01");

  beforeEach(async function () {
    if (!fhevm.isMock) {
      throw new Error("This test must run in FHEVM mock environment");
    }

    await fhevm.initializeCLIApi();
    [owner, player1, player2] = await ethers.getSigners();

    const Factory = await ethers.getContractFactory("Thunder2048");
    const deployed = await Factory.deploy();
    await deployed.waitForDeployment();
    contract = deployed;
  });

  describe("Contract Deployment", function () {
    it("should deploy contract successfully", async function () {
      expect(await contract.getAddress()).to.be.properAddress;
      console.log("✅ Contract deployed at:", await contract.getAddress());
    });

    it("should have correct owner", async function () {
      expect(await contract.owner()).to.equal(owner.address);
      console.log("✅ Owner set correctly");
    });

    it("should have correct constants", async function () {
      expect(await contract.MIN_ENTRY_FEE()).to.equal(ethers.parseEther("0.0001"));
      expect(await contract.MAX_ENTRY_FEE()).to.equal(ethers.parseEther("1"));
      expect(await contract.MAX_MOVES()).to.equal(500n);
      console.log("✅ Constants configured correctly");
    });
  });

  describe("Solo Game Creation", function () {
    it("should start a solo game with valid entry fee", async function () {
      const tx = await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });
      await tx.wait();

      const gameId = 0n;
      const game = await contract.games(gameId);

      expect(game.player).to.equal(player1.address);
      expect(game.mode).to.equal(0); // Solo mode
      expect(game.state).to.equal(0); // Active state
      expect(game.entryFee).to.equal(ENTRY_FEE);
      expect(game.moveCount).to.equal(0n);

      console.log("✅ Solo game created successfully, gameId:", gameId.toString());
    });

    it("should emit GameStarted event", async function () {
      await expect(contract.connect(player1).startSoloGame({ value: ENTRY_FEE }))
        .to.emit(contract, "GameStarted")
        .withArgs(0n, player1.address, 0, ENTRY_FEE);

      console.log("✅ GameStarted event emitted correctly");
    });

    it("should reject entry fee below minimum", async function () {
      const lowFee = ethers.parseEther("0.00001");
      await expect(
        contract.connect(player1).startSoloGame({ value: lowFee })
      ).to.be.revertedWith("Entry fee too low");

      console.log("✅ Rejected low entry fee");
    });

    it("should reject entry fee above maximum", async function () {
      const highFee = ethers.parseEther("2");
      await expect(
        contract.connect(player1).startSoloGame({ value: highFee })
      ).to.be.revertedWith("Entry fee too high");

      console.log("✅ Rejected high entry fee");
    });

    it("should track player stats after game creation", async function () {
      await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });

      const gamesPlayed = await contract.playerGamesPlayed(player1.address);
      expect(gamesPlayed).to.equal(1n);

      console.log("✅ Player stats tracked correctly");
    });

    it("should allow multiple players to start games", async function () {
      await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });
      await contract.connect(player2).startSoloGame({ value: ENTRY_FEE });

      const game1 = await contract.games(0n);
      const game2 = await contract.games(1n);

      expect(game1.player).to.equal(player1.address);
      expect(game2.player).to.equal(player2.address);

      console.log("✅ Multiple players can start games");
    });
  });

  describe("Game Moves", function () {
    let gameId;

    beforeEach(async function () {
      const tx = await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });
      await tx.wait();
      gameId = 0n;
    });

    it("should make an encrypted move (UP)", async function () {
      const direction = 0; // UP

      const encrypted = await fhevm
        .createEncryptedInput(await contract.getAddress(), player1.address)
        .add8(direction)
        .encrypt();

      await contract.connect(player1).makeMove(
        gameId,
        encrypted.handles[0],
        encrypted.inputProof
      );

      const game = await contract.games(gameId);
      expect(game.moveCount).to.equal(1n);

      console.log("✅ Made encrypted move UP");
    });

    it("should make an encrypted move (DOWN)", async function () {
      const direction = 1; // DOWN

      const encrypted = await fhevm
        .createEncryptedInput(await contract.getAddress(), player1.address)
        .add8(direction)
        .encrypt();

      await contract.connect(player1).makeMove(
        gameId,
        encrypted.handles[0],
        encrypted.inputProof
      );

      const game = await contract.games(gameId);
      expect(game.moveCount).to.equal(1n);

      console.log("✅ Made encrypted move DOWN");
    });

    it("should make an encrypted move (LEFT)", async function () {
      const direction = 2; // LEFT

      const encrypted = await fhevm
        .createEncryptedInput(await contract.getAddress(), player1.address)
        .add8(direction)
        .encrypt();

      await contract.connect(player1).makeMove(
        gameId,
        encrypted.handles[0],
        encrypted.inputProof
      );

      const game = await contract.games(gameId);
      expect(game.moveCount).to.equal(1n);

      console.log("✅ Made encrypted move LEFT");
    });

    it("should make an encrypted move (RIGHT)", async function () {
      const direction = 3; // RIGHT

      const encrypted = await fhevm
        .createEncryptedInput(await contract.getAddress(), player1.address)
        .add8(direction)
        .encrypt();

      await contract.connect(player1).makeMove(
        gameId,
        encrypted.handles[0],
        encrypted.inputProof
      );

      const game = await contract.games(gameId);
      expect(game.moveCount).to.equal(1n);

      console.log("✅ Made encrypted move RIGHT");
    });

    it("should increment move count correctly", async function () {
      for (let i = 0; i < 5; i++) {
        const encrypted = await fhevm
          .createEncryptedInput(await contract.getAddress(), player1.address)
          .add8(i % 4) // Cycle through directions
          .encrypt();

        await contract.connect(player1).makeMove(
          gameId,
          encrypted.handles[0],
          encrypted.inputProof
        );
      }

      const game = await contract.games(gameId);
      expect(game.moveCount).to.equal(5n);

      console.log("✅ Move count incremented correctly");
    });

    it("should reject move from non-player", async function () {
      const encrypted = await fhevm
        .createEncryptedInput(await contract.getAddress(), player2.address)
        .add8(0)
        .encrypt();

      await expect(
        contract.connect(player2).makeMove(
          gameId,
          encrypted.handles[0],
          encrypted.inputProof
        )
      ).to.be.revertedWith("Not game player");

      console.log("✅ Rejected move from non-player");
    });

    it("should emit MoveMade event", async function () {
      const encrypted = await fhevm
        .createEncryptedInput(await contract.getAddress(), player1.address)
        .add8(0)
        .encrypt();

      await expect(
        contract.connect(player1).makeMove(
          gameId,
          encrypted.handles[0],
          encrypted.inputProof
        )
      ).to.emit(contract, "MoveMade");

      console.log("✅ MoveMade event emitted");
    });
  });

  describe("End Game with Encrypted Score", function () {
    let gameId;

    beforeEach(async function () {
      const tx = await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });
      await tx.wait();
      gameId = 0n;

      // Make a few moves
      for (let i = 0; i < 3; i++) {
        const encrypted = await fhevm
          .createEncryptedInput(await contract.getAddress(), player1.address)
          .add8(i % 4)
          .encrypt();

        await contract.connect(player1).makeMove(
          gameId,
          encrypted.handles[0],
          encrypted.inputProof
        );
      }
    });

    it("should end game with encrypted score", async function () {
      const finalScore = 2048n;

      const encryptedScore = await fhevm
        .createEncryptedInput(await contract.getAddress(), player1.address)
        .add64(finalScore)
        .encrypt();

      await contract.connect(player1).endGameWithScore(
        gameId,
        encryptedScore.handles[0],
        encryptedScore.inputProof
      );

      const game = await contract.games(gameId);
      expect(game.state).to.equal(1); // Ended state
      expect(game.endTime).to.be.greaterThan(0);

      console.log("✅ Game ended with encrypted score");
    });

    it("should emit GameEnded event", async function () {
      const finalScore = 1024n;

      const encryptedScore = await fhevm
        .createEncryptedInput(await contract.getAddress(), player1.address)
        .add64(finalScore)
        .encrypt();

      await expect(
        contract.connect(player1).endGameWithScore(
          gameId,
          encryptedScore.handles[0],
          encryptedScore.inputProof
        )
      ).to.emit(contract, "GameEnded");

      console.log("✅ GameEnded event emitted");
    });

    it("should reject double end game", async function () {
      const finalScore = 512n;

      const encryptedScore = await fhevm
        .createEncryptedInput(await contract.getAddress(), player1.address)
        .add64(finalScore)
        .encrypt();

      await contract.connect(player1).endGameWithScore(
        gameId,
        encryptedScore.handles[0],
        encryptedScore.inputProof
      );

      const encryptedScore2 = await fhevm
        .createEncryptedInput(await contract.getAddress(), player1.address)
        .add64(finalScore)
        .encrypt();

      await expect(
        contract.connect(player1).endGameWithScore(
          gameId,
          encryptedScore2.handles[0],
          encryptedScore2.inputProof
        )
      ).to.be.revertedWith("Game not active");

      console.log("✅ Rejected double end game");
    });

    it("should allow ending game without score (legacy)", async function () {
      await contract.connect(player1).endGame(gameId);

      const game = await contract.games(gameId);
      expect(game.state).to.equal(1); // Ended state

      console.log("✅ Game ended without score (legacy)");
    });
  });

  describe("FHE Encryption Verification", function () {
    it("should verify FHE operations for move encryption", async function () {
      await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });
      const gameId = 0n;

      console.log("Testing FHE operations for moves...");

      const encrypted = await fhevm
        .createEncryptedInput(await contract.getAddress(), player1.address)
        .add8(2) // LEFT direction
        .encrypt();

      await contract.connect(player1).makeMove(
        gameId,
        encrypted.handles[0],
        encrypted.inputProof
      );

      console.log("✅ FHE.fromExternal() - Encrypted move direction works");
      console.log("✅ euint8 encryption verified");
    });

    it("should verify FHE operations for score encryption", async function () {
      await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });
      const gameId = 0n;

      console.log("Testing FHE operations for score...");

      const encryptedScore = await fhevm
        .createEncryptedInput(await contract.getAddress(), player1.address)
        .add64(4096n)
        .encrypt();

      await contract.connect(player1).endGameWithScore(
        gameId,
        encryptedScore.handles[0],
        encryptedScore.inputProof
      );

      console.log("✅ FHE.fromExternal() - Encrypted score conversion works");
      console.log("✅ euint64 encryption verified");
    });
  });
});
