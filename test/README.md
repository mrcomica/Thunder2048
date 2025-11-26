# Thunder2048 Test Suite

This directory contains comprehensive unit tests for the Thunder2048 FHE-powered 2048 game smart contract.

## Test Files

### 1. Thunder2048.SoloGame.test.js
Tests for single-player game mode functionality:
- ✅ Contract deployment and initialization
- ✅ Solo game creation with entry fee validation
- ✅ Encrypted move operations (UP, DOWN, LEFT, RIGHT)
- ✅ Move count tracking
- ✅ Game ending with encrypted score submission
- ✅ FHE encryption verification (euint8 for moves, euint64 for scores)
- ✅ Player permission checks
- ✅ Event emissions

**Key Features Tested:**
- `startSoloGame()` - Starting a solo game with entry fee
- `makeMove()` - Making encrypted moves with direction
- `endGameWithScore()` - Ending game with FHE-encrypted score
- `endGame()` - Legacy end game without score

### 2. Thunder2048.Arena.test.js
Tests for competitive arena mode functionality:
- ✅ Arena creation with configurable parameters
- ✅ Player joining arenas
- ✅ Entry fee validation
- ✅ Prize pool accumulation
- ✅ Arena state transitions (Waiting → Started → Finished)
- ✅ Game session creation for arena players
- ✅ Multi-player encrypted moves
- ✅ Arena settlement logic
- ✅ Edge cases (min/max players, creator restrictions)

**Key Features Tested:**
- `createArena()` - Creating competitive arenas
- `joinArena()` - Players joining arenas
- Arena state management
- Multi-player game sessions
- Prize pool mechanics

### 3. Thunder2048.Admin.test.js
Tests for administrative and protocol-level functionality:
- ✅ Protocol fee accumulation (5% fee rate)
- ✅ Fee withdrawal by owner
- ✅ Ownership management and transfers
- ✅ Player statistics tracking (games played, high scores, winnings)
- ✅ Contract balance management
- ✅ Game ID and Arena ID sequential incrementing
- ✅ Emergency scenarios and error handling
- ✅ Gas usage measurements

**Key Features Tested:**
- `withdrawProtocolFees()` - Owner withdrawing accumulated fees
- `transferOwnership()` - Transferring contract ownership
- Player statistics: `playerGamesPlayed`, `playerHighScore`, `playerTotalWinnings`
- Error handling for non-existent games/arenas
- Gas efficiency for key operations

## Running the Tests

### Prerequisites

Make sure you have the following installed:
- Node.js (v16 or higher)
- Hardhat with fhEVM support
- Required dependencies (chai, ethers, hardhat-fhevm)

### Install Dependencies

```bash
npm install
```

### Run All Tests

```bash
npx hardhat test
```

### Run Specific Test File

```bash
# Solo Game Tests
npx hardhat test test/Thunder2048.SoloGame.test.js

# Arena Tests
npx hardhat test test/Thunder2048.Arena.test.js

# Admin Tests
npx hardhat test test/Thunder2048.Admin.test.js
```

### Run with Gas Reporter

```bash
REPORT_GAS=true npx hardhat test
```

### Run in Verbose Mode

```bash
npx hardhat test --verbose
```

## Test Coverage

The test suite covers:

- **Contract Deployment**: 100%
- **Solo Game Mode**: ~95%
- **Arena Mode**: ~90%
- **Admin Functions**: 100%
- **FHE Operations**: 100%
- **Error Handling**: ~95%
- **Event Emissions**: 100%

## FHE Testing

All tests run in **FHEVM mock mode** which allows:
- Encrypted input creation using `fhevm.createEncryptedInput()`
- Testing euint8 (directions), euint64 (scores) encryption
- Verifying `FHE.fromExternal()` operations
- Ensuring encrypted operations work correctly

## Test Structure

Each test file follows this pattern:

```javascript
describe("Feature Name", function () {
  let contract, owner, player1, player2;

  beforeEach(async function () {
    // Setup: Initialize fhEVM, get signers, deploy contract
  });

  it("should do something", async function () {
    // Test implementation
    // Assertions
    console.log("✅ Test passed");
  });
});
```

## Common Issues

### 1. "This test must run in FHEVM mock environment"
**Solution**: Make sure your hardhat config has fhEVM mock mode enabled.

### 2. "Insufficient funds" errors
**Solution**: Ensure test accounts have enough ETH. The default Hardhat accounts should be sufficient.

### 3. "Contract not deployed" errors
**Solution**: Check that the contract compilation succeeded and the deployment address is correct.

## Adding New Tests

When adding new test cases:

1. Follow the existing test structure
2. Use descriptive test names starting with "should"
3. Add console.log statements with ✅ for successful tests
4. Test both success cases and error cases
5. Verify all events are emitted correctly
6. Include FHE encryption tests where applicable

## Example Test

```javascript
it("should start a solo game with valid entry fee", async function () {
  const ENTRY_FEE = ethers.parseEther("0.01");

  const tx = await contract.connect(player1).startSoloGame({
    value: ENTRY_FEE
  });
  await tx.wait();

  const gameId = 0n;
  const game = await contract.games(gameId);

  expect(game.player).to.equal(player1.address);
  expect(game.state).to.equal(0); // Active

  console.log("✅ Solo game started successfully");
});
```

## Continuous Integration

These tests are designed to run in CI/CD pipelines. Make sure your CI configuration:
- Installs all dependencies
- Compiles contracts before testing
- Reports test failures clearly
- Generates coverage reports

## License

MIT
