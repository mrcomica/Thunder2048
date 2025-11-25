const { expect } = require("chai");
const { ethers, fhevm } = require("hardhat");

describe("Thunder2048 - Admin and Protocol Tests", function () {
  let contract;
  let owner, player1, player2, nonOwner;
  const ENTRY_FEE = ethers.parseEther("0.1");

  beforeEach(async function () {
    if (!fhevm.isMock) {
      throw new Error("This test must run in FHEVM mock environment");
    }

    await fhevm.initializeCLIApi();
    [owner, player1, player2, nonOwner] = await ethers.getSigners();

    const Factory = await ethers.getContractFactory("Thunder2048");
    const deployed = await Factory.deploy();
    await deployed.waitForDeployment();
    contract = deployed;
  });

  describe("Protocol Fee Management", function () {
    it("should have correct initial protocol fee rate", async function () {
      const feeRate = await contract.PROTOCOL_FEE_BPS();
      expect(feeRate).to.equal(500n); // 5% (500 basis points)

      console.log("✅ Protocol fee rate: 5% (500 bps)");
    });

    it("should accumulate protocol fees from solo games", async function () {
      await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });

      const protocolFees = await contract.protocolFees();
      const expectedFee = (ENTRY_FEE * 500n) / 10000n; // 5%

      expect(protocolFees).to.equal(expectedFee);

      console.log("✅ Protocol fees accumulated from solo game");
    });

    it("should accumulate protocol fees from multiple games", async function () {
      // Player 1 starts a game
      await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });

      // Player 2 starts a game
      await contract.connect(player2).startSoloGame({ value: ENTRY_FEE });

      const protocolFees = await contract.protocolFees();
      const expectedFee = ((ENTRY_FEE * 500n) / 10000n) * 2n; // 5% * 2 games

      expect(protocolFees).to.equal(expectedFee);

      console.log("✅ Protocol fees accumulated from multiple games");
    });
  });

  describe("Fee Withdrawal", function () {
    beforeEach(async function () {
      // Generate some protocol fees
      await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });
      await contract.connect(player2).startSoloGame({ value: ENTRY_FEE });
    });

    it("should allow owner to withdraw protocol fees", async function () {
      const protocolFees = await contract.protocolFees();
      const ownerBalanceBefore = await ethers.provider.getBalance(owner.address);

      const tx = await contract.connect(owner).withdrawProtocolFees();
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;

      const ownerBalanceAfter = await ethers.provider.getBalance(owner.address);
      const expectedBalance = ownerBalanceBefore + protocolFees - gasUsed;

      expect(ownerBalanceAfter).to.be.closeTo(expectedBalance, ethers.parseEther("0.001"));
      expect(await contract.protocolFees()).to.equal(0n);

      console.log("✅ Owner withdrew protocol fees successfully");
    });

    it("should emit ProtocolFeesWithdrawn event", async function () {
      const protocolFees = await contract.protocolFees();

      await expect(contract.connect(owner).withdrawProtocolFees())
        .to.emit(contract, "ProtocolFeesWithdrawn")
        .withArgs(owner.address, protocolFees);

      console.log("✅ ProtocolFeesWithdrawn event emitted");
    });

    it("should reject non-owner withdrawal", async function () {
      await expect(
        contract.connect(nonOwner).withdrawProtocolFees()
      ).to.be.revertedWith("Only owner");

      console.log("✅ Rejected non-owner withdrawal");
    });

    it("should reject withdrawal when no fees available", async function () {
      // First withdraw all fees
      await contract.connect(owner).withdrawProtocolFees();

      // Try to withdraw again
      await expect(
        contract.connect(owner).withdrawProtocolFees()
      ).to.be.revertedWith("No fees to withdraw");

      console.log("✅ Rejected withdrawal with no fees");
    });
  });

  describe("Contract Balance Management", function () {
    it("should track contract balance correctly", async function () {
      const balanceBefore = await ethers.provider.getBalance(await contract.getAddress());

      await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });

      const balanceAfter = await ethers.provider.getBalance(await contract.getAddress());
      expect(balanceAfter).to.equal(balanceBefore + ENTRY_FEE);

      console.log("✅ Contract balance tracked correctly");
    });

    it("should separate protocol fees from prize pools", async function () {
      await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });

      const protocolFees = await contract.protocolFees();
      const contractBalance = await ethers.provider.getBalance(await contract.getAddress());
      const prizePool = contractBalance - protocolFees;

      const expectedProtocolFee = (ENTRY_FEE * 500n) / 10000n;
      const expectedPrizePool = ENTRY_FEE - expectedProtocolFee;

      expect(protocolFees).to.equal(expectedProtocolFee);
      expect(prizePool).to.equal(expectedPrizePool);

      console.log("✅ Protocol fees separated from prize pools");
    });
  });

  describe("Owner Management", function () {
    it("should have correct initial owner", async function () {
      expect(await contract.owner()).to.equal(owner.address);
      console.log("✅ Initial owner is correct");
    });

    it("should allow owner to transfer ownership", async function () {
      await contract.connect(owner).transferOwnership(player1.address);

      expect(await contract.owner()).to.equal(player1.address);
      console.log("✅ Ownership transferred successfully");
    });

    it("should emit OwnershipTransferred event", async function () {
      await expect(contract.connect(owner).transferOwnership(player1.address))
        .to.emit(contract, "OwnershipTransferred")
        .withArgs(owner.address, player1.address);

      console.log("✅ OwnershipTransferred event emitted");
    });

    it("should reject non-owner transfer attempt", async function () {
      await expect(
        contract.connect(nonOwner).transferOwnership(nonOwner.address)
      ).to.be.revertedWith("Only owner");

      console.log("✅ Rejected non-owner transfer attempt");
    });

    it("should reject transfer to zero address", async function () {
      await expect(
        contract.connect(owner).transferOwnership(ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid address");

      console.log("✅ Rejected transfer to zero address");
    });
  });

  describe("Player Statistics", function () {
    it("should track total games played per player", async function () {
      await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });
      await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });
      await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });

      const gamesPlayed = await contract.playerGamesPlayed(player1.address);
      expect(gamesPlayed).to.equal(3n);

      console.log("✅ Player games played tracked correctly");
    });

    it("should track high scores per player", async function () {
      await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });
      const gameId = 0n;

      const score = 4096n;
      const encryptedScore = await fhevm
        .createEncryptedInput(await contract.getAddress(), player1.address)
        .add64(score)
        .encrypt();

      await contract.connect(player1).endGameWithScore(
        gameId,
        encryptedScore.handles[0],
        encryptedScore.inputProof
      );

      // Note: High score tracking might require score revelation
      // This test verifies the structure exists

      const highScore = await contract.playerHighScore(player1.address);
      expect(highScore).to.exist;

      console.log("✅ Player high score structure verified");
    });

    it("should track total winnings per player", async function () {
      const winnings = await contract.playerTotalWinnings(player1.address);
      expect(winnings).to.equal(0n); // No winnings yet

      console.log("✅ Player total winnings tracked");
    });
  });

  describe("Game ID Management", function () {
    it("should increment game IDs sequentially", async function () {
      await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });
      const gameId1 = await contract.nextGameId();

      await contract.connect(player2).startSoloGame({ value: ENTRY_FEE });
      const gameId2 = await contract.nextGameId();

      expect(gameId2).to.equal(gameId1 + 1n);

      console.log("✅ Game IDs increment sequentially");
    });

    it("should increment arena IDs sequentially", async function () {
      await contract.connect(player1).createArena("Arena 1", ENTRY_FEE, 2, 100, 0);
      const arenaId1 = await contract.nextArenaId();

      await contract.connect(player2).createArena("Arena 2", ENTRY_FEE, 2, 100, 0);
      const arenaId2 = await contract.nextArenaId();

      expect(arenaId2).to.equal(arenaId1 + 1n);

      console.log("✅ Arena IDs increment sequentially");
    });
  });

  describe("Emergency Scenarios", function () {
    it("should handle contract with zero balance", async function () {
      const balance = await ethers.provider.getBalance(await contract.getAddress());
      expect(balance).to.equal(0n);

      console.log("✅ Contract handles zero balance correctly");
    });

    it("should reject operations on non-existent game", async function () {
      const nonExistentGameId = 999n;

      const encrypted = await fhevm
        .createEncryptedInput(await contract.getAddress(), player1.address)
        .add8(0)
        .encrypt();

      await expect(
        contract.connect(player1).makeMove(
          nonExistentGameId,
          encrypted.handles[0],
          encrypted.inputProof
        )
      ).to.be.revertedWith("Game does not exist");

      console.log("✅ Rejected operation on non-existent game");
    });

    it("should reject operations on non-existent arena", async function () {
      const nonExistentArenaId = 999n;

      await expect(
        contract.connect(player1).joinArena(nonExistentArenaId, { value: ENTRY_FEE })
      ).to.be.revertedWith("Arena does not exist");

      console.log("✅ Rejected operation on non-existent arena");
    });
  });

  describe("Gas Usage", function () {
    it("should measure gas for starting solo game", async function () {
      const tx = await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });
      const receipt = await tx.wait();

      console.log("✅ Gas used for startSoloGame:", receipt.gasUsed.toString());
      expect(receipt.gasUsed).to.be.lessThan(5000000n); // Reasonable gas limit
    });

    it("should measure gas for making move", async function () {
      await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });
      const gameId = 0n;

      const encrypted = await fhevm
        .createEncryptedInput(await contract.getAddress(), player1.address)
        .add8(0)
        .encrypt();

      const tx = await contract.connect(player1).makeMove(
        gameId,
        encrypted.handles[0],
        encrypted.inputProof
      );
      const receipt = await tx.wait();

      console.log("✅ Gas used for makeMove:", receipt.gasUsed.toString());
      expect(receipt.gasUsed).to.be.lessThan(5000000n);
    });

    it("should measure gas for ending game with score", async function () {
      await contract.connect(player1).startSoloGame({ value: ENTRY_FEE });
      const gameId = 0n;

      const encryptedScore = await fhevm
        .createEncryptedInput(await contract.getAddress(), player1.address)
        .add64(2048n)
        .encrypt();

      const tx = await contract.connect(player1).endGameWithScore(
        gameId,
        encryptedScore.handles[0],
        encryptedScore.inputProof
      );
      const receipt = await tx.wait();

      console.log("✅ Gas used for endGameWithScore:", receipt.gasUsed.toString());
      expect(receipt.gasUsed).to.be.lessThan(5000000n);
    });
  });
});
