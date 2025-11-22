// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import { FHE, euint8, euint16, euint64, ebool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

/**
 * @title Thunder2048
 * @notice FHE-encrypted on-chain 2048 game with competitive arena mode
 * @dev Uses Zama fhEVM 0.9.x for encrypted board state and scores
 *
 * Game Modes:
 * 1. Solo Sprint - Single player, maximize score within move limit
 * 2. Thunder Arena - 2-4 players compete, highest score wins the prize pool
 *
 * FHE Encryption:
 * - Board cells (euint8[16]) - 4x4 grid, encrypted tile values
 * - Score (euint64) - Running score, revealed only after game ends
 * - Random seed (euint64) - For new tile placement
 */
contract Thunder2048 is ZamaEthereumConfig {

    // ============ Constants ============

    uint256 public constant MIN_ENTRY_FEE = 0.0001 ether;
    uint256 public constant MAX_ENTRY_FEE = 1 ether;
    uint256 public constant MAX_MOVES = 500;
    uint256 public constant ARENA_MIN_PLAYERS = 2;
    uint256 public constant ARENA_MAX_PLAYERS = 4;
    uint256 public constant PROTOCOL_FEE_BPS = 500; // 5%

    // Direction constants
    uint8 public constant DIR_UP = 0;
    uint8 public constant DIR_DOWN = 1;
    uint8 public constant DIR_LEFT = 2;
    uint8 public constant DIR_RIGHT = 3;

    // ============ Enums ============

    enum GameMode { Solo, Arena }
    enum GameState { Active, Ended, Revealed }
    enum ArenaState { Waiting, Started, Finished, Settled }

    // ============ Structs ============

    struct GameSession {
        address player;
        GameMode mode;
        GameState state;
        uint256 arenaId;        // 0 for solo games
        uint256 entryFee;
        uint256 moveCount;
        uint256 startTime;
        uint256 endTime;
        euint64 encryptedScore;
        uint64 revealedScore;
        bool scoreRevealed;
        // Board is stored separately in boardCells mapping
    }

    struct Arena {
        string name;
        address creator;
        ArenaState state;
        uint256 entryFee;
        uint256 maxPlayers;
        uint256 maxMoves;
        uint256 timeLimit;      // seconds, 0 = no limit
        uint256 startTime;
        uint256 prizePool;
        address[] players;
        uint256[] gameIds;
        address winner;
        uint64 winningScore;
    }

    // ============ State Variables ============

    address public owner;
    uint256 public protocolFees;

    uint256 public nextGameId;
    uint256 public nextArenaId;

    mapping(uint256 => GameSession) public games;
    mapping(uint256 => Arena) public arenas;

    // Board storage: gameId => position (0-15) => encrypted cell value
    mapping(uint256 => mapping(uint8 => euint8)) private boardCells;

    // Track if position has a tile
    mapping(uint256 => mapping(uint8 => bool)) public cellOccupied;

    // Player stats
    mapping(address => uint256) public playerGamesPlayed;
    mapping(address => uint256) public playerHighScore;
    mapping(address => uint256) public playerTotalWinnings;

    // ============ Events ============

    event GameCreated(uint256 indexed gameId, address indexed player, GameMode mode, uint256 entryFee);
    event MoveMade(uint256 indexed gameId, address indexed player, uint8 direction, uint256 moveCount);
    event GameEnded(uint256 indexed gameId, address indexed player, uint256 moveCount);
    event ScoreRevealed(uint256 indexed gameId, address indexed player, uint64 score);

    event ArenaCreated(uint256 indexed arenaId, address indexed creator, string name, uint256 entryFee, uint256 maxPlayers);
    event PlayerJoinedArena(uint256 indexed arenaId, address indexed player, uint256 gameId);
    event ArenaStarted(uint256 indexed arenaId, uint256 startTime);
    event ArenaSettled(uint256 indexed arenaId, address indexed winner, uint64 winningScore, uint256 prize);

    event ProtocolFeesWithdrawn(address indexed to, uint256 amount);

    // ============ Errors ============

    error NotOwner();
    error InvalidEntryFee();
    error GameNotFound();
    error GameNotActive();
    error GameAlreadyEnded();
    error NotGamePlayer();
    error InvalidDirection();
    error MaxMovesReached();
    error ScoreNotRevealed();
    error ScoreAlreadyRevealed();
    error ArenaNotFound();
    error ArenaFull();
    error ArenaNotWaiting();
    error ArenaNotStarted();
    error ArenaNotFinished();
    error AlreadyInArena();
    error NotEnoughPlayers();
    error ArenaTimeLimitNotReached();
    error TransferFailed();
    error InvalidMaxPlayers();
    error InvalidTimeLimit();

    // ============ Modifiers ============

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier gameExists(uint256 gameId) {
        if (games[gameId].player == address(0)) revert GameNotFound();
        _;
    }

    modifier gameActive(uint256 gameId) {
        if (games[gameId].state != GameState.Active) revert GameNotActive();
        _;
    }

    modifier onlyGamePlayer(uint256 gameId) {
        if (games[gameId].player != msg.sender) revert NotGamePlayer();
        _;
    }

    // ============ Constructor ============

    constructor() {
        owner = msg.sender;
    }

    // ============ Solo Game Functions ============

    /**
     * @notice Create a new solo game
     * @return gameId The ID of the created game
     */
    function createSoloGame() external payable returns (uint256 gameId) {
        if (msg.value < MIN_ENTRY_FEE || msg.value > MAX_ENTRY_FEE) revert InvalidEntryFee();

        gameId = nextGameId++;

        GameSession storage game = games[gameId];
        game.player = msg.sender;
        game.mode = GameMode.Solo;
        game.state = GameState.Active;
        game.entryFee = msg.value;
        game.startTime = block.timestamp;
        game.encryptedScore = FHE.asEuint64(0);

        // Initialize board with 2 random tiles
        _initializeBoard(gameId);

        playerGamesPlayed[msg.sender]++;

        emit GameCreated(gameId, msg.sender, GameMode.Solo, msg.value);
    }

    /**
     * @notice Make a move in the game
     * @param gameId The game ID
     * @param direction Move direction (0=up, 1=down, 2=left, 3=right)
     */
    function makeMove(uint256 gameId, uint8 direction)
        external
        gameExists(gameId)
        gameActive(gameId)
        onlyGamePlayer(gameId)
    {
        if (direction > DIR_RIGHT) revert InvalidDirection();

        GameSession storage game = games[gameId];
        if (game.moveCount >= MAX_MOVES) revert MaxMovesReached();

        // Check arena time limit if applicable
        if (game.arenaId > 0) {
            Arena storage arena = arenas[game.arenaId];
            if (arena.timeLimit > 0 && block.timestamp > arena.startTime + arena.timeLimit) {
                _endGame(gameId);
                return;
            }
        }

        // Process the move and update board
        _processMove(gameId, direction);

        game.moveCount++;

        emit MoveMade(gameId, msg.sender, direction, game.moveCount);

        // Check if game should end (no valid moves or max moves reached)
        if (game.moveCount >= MAX_MOVES || !_hasValidMoves(gameId)) {
            _endGame(gameId);
        }
    }

    /**
     * @notice End the game manually (no score submission)
     * @param gameId The game ID
     */
    function endGame(uint256 gameId)
        external
        gameExists(gameId)
        gameActive(gameId)
        onlyGamePlayer(gameId)
    {
        _endGame(gameId);
    }

    /**
     * @notice End the game with FHE encrypted score submission
     * @param gameId The game ID
     * @param scoreCt The encrypted score (externalEuint64)
     * @param inputProof The FHE input proof
     */
    function endGameWithScore(
        uint256 gameId,
        externalEuint64 scoreCt,
        bytes calldata inputProof
    )
        external
        gameExists(gameId)
        gameActive(gameId)
        onlyGamePlayer(gameId)
    {
        GameSession storage game = games[gameId];

        // Convert encrypted input to euint64 and store
        game.encryptedScore = FHE.fromExternal(scoreCt, inputProof);

        // Allow the player to decrypt their own score later
        FHE.allow(game.encryptedScore, game.player);
        // Allow the contract to use the score for comparisons
        FHE.allowThis(game.encryptedScore);

        _endGame(gameId);
    }

    /**
     * @notice Request score reveal for ended game
     * @param gameId The game ID
     */
    function requestScoreReveal(uint256 gameId) external gameExists(gameId) {
        GameSession storage game = games[gameId];
        if (game.state == GameState.Active) revert GameNotActive();
        if (game.scoreRevealed) revert ScoreAlreadyRevealed();

        // Make score publicly decryptable
        FHE.makePubliclyDecryptable(game.encryptedScore);

        game.state = GameState.Revealed;
    }

    /**
     * @notice Finalize score reveal with decrypted value
     * @param gameId The game ID
     * @param decryptedScore The decrypted score value
     */
    function finalizeScoreReveal(uint256 gameId, uint64 decryptedScore)
        external
        gameExists(gameId)
    {
        GameSession storage game = games[gameId];
        if (game.state != GameState.Revealed) revert ScoreNotRevealed();
        if (game.scoreRevealed) revert ScoreAlreadyRevealed();

        game.revealedScore = decryptedScore;
        game.scoreRevealed = true;

        // Update player high score
        if (decryptedScore > playerHighScore[game.player]) {
            playerHighScore[game.player] = decryptedScore;
        }

        emit ScoreRevealed(gameId, game.player, decryptedScore);

        // Handle solo game prize
        if (game.mode == GameMode.Solo && game.entryFee > 0) {
            uint256 fee = (game.entryFee * PROTOCOL_FEE_BPS) / 10000;
            uint256 prize = game.entryFee - fee;
            protocolFees += fee;

            // For solo, player gets back entry minus fee if they achieved a score
            if (decryptedScore > 0) {
                playerTotalWinnings[game.player] += prize;
                (bool success, ) = payable(game.player).call{value: prize}("");
                if (!success) revert TransferFailed();
            } else {
                protocolFees += prize; // No score = lose entry
            }
        }
    }

    // ============ Arena Functions ============

    /**
     * @notice Create a new arena for competitive play
     * @param name Arena name
     * @param maxPlayers Maximum number of players (2-4)
     * @param maxMoves Maximum moves per player
     * @param timeLimit Time limit in seconds (0 = no limit)
     * @return arenaId The ID of the created arena
     */
    function createArena(
        string calldata name,
        uint256 maxPlayers,
        uint256 maxMoves,
        uint256 timeLimit
    ) external payable returns (uint256 arenaId) {
        if (msg.value < MIN_ENTRY_FEE || msg.value > MAX_ENTRY_FEE) revert InvalidEntryFee();
        if (maxPlayers < ARENA_MIN_PLAYERS || maxPlayers > ARENA_MAX_PLAYERS) revert InvalidMaxPlayers();
        if (timeLimit > 0 && timeLimit < 60) revert InvalidTimeLimit(); // Min 1 minute

        arenaId = nextArenaId++;

        Arena storage arena = arenas[arenaId];
        arena.name = name;
        arena.creator = msg.sender;
        arena.state = ArenaState.Waiting;
        arena.entryFee = msg.value;
        arena.maxPlayers = maxPlayers;
        arena.maxMoves = maxMoves > 0 ? maxMoves : MAX_MOVES;
        arena.timeLimit = timeLimit;
        arena.prizePool = msg.value;

        // Creator joins automatically
        _joinArena(arenaId, msg.sender);

        emit ArenaCreated(arenaId, msg.sender, name, msg.value, maxPlayers);
    }

    /**
     * @notice Join an existing arena
     * @param arenaId The arena ID
     */
    function joinArena(uint256 arenaId) external payable {
        Arena storage arena = arenas[arenaId];
        if (arena.creator == address(0)) revert ArenaNotFound();
        if (arena.state != ArenaState.Waiting) revert ArenaNotWaiting();
        if (arena.players.length >= arena.maxPlayers) revert ArenaFull();
        if (msg.value != arena.entryFee) revert InvalidEntryFee();

        // Check if player already joined
        for (uint256 i = 0; i < arena.players.length; i++) {
            if (arena.players[i] == msg.sender) revert AlreadyInArena();
        }

        arena.prizePool += msg.value;
        _joinArena(arenaId, msg.sender);

        // Auto-start if arena is full
        if (arena.players.length == arena.maxPlayers) {
            _startArena(arenaId);
        }
    }

    /**
     * @notice Start the arena (creator only, or auto when full)
     * @param arenaId The arena ID
     */
    function startArena(uint256 arenaId) external {
        Arena storage arena = arenas[arenaId];
        if (arena.creator == address(0)) revert ArenaNotFound();
        if (arena.state != ArenaState.Waiting) revert ArenaNotWaiting();
        if (arena.players.length < ARENA_MIN_PLAYERS) revert NotEnoughPlayers();
        if (msg.sender != arena.creator && msg.sender != owner) revert NotOwner();

        _startArena(arenaId);
    }

    /**
     * @notice Settle the arena and distribute prizes
     * @param arenaId The arena ID
     */
    function settleArena(uint256 arenaId) external {
        Arena storage arena = arenas[arenaId];
        if (arena.creator == address(0)) revert ArenaNotFound();
        if (arena.state != ArenaState.Finished) revert ArenaNotFinished();

        // Find winner (highest revealed score)
        address winner;
        uint64 highestScore = 0;

        for (uint256 i = 0; i < arena.gameIds.length; i++) {
            GameSession storage game = games[arena.gameIds[i]];
            if (game.scoreRevealed && game.revealedScore > highestScore) {
                highestScore = game.revealedScore;
                winner = game.player;
            }
        }

        arena.winner = winner;
        arena.winningScore = highestScore;
        arena.state = ArenaState.Settled;

        // Distribute prizes
        uint256 fee = (arena.prizePool * PROTOCOL_FEE_BPS) / 10000;
        uint256 winnerPrize = arena.prizePool - fee;
        protocolFees += fee;

        if (winner != address(0)) {
            playerTotalWinnings[winner] += winnerPrize;
            (bool success, ) = payable(winner).call{value: winnerPrize}("");
            if (!success) revert TransferFailed();
        }

        emit ArenaSettled(arenaId, winner, highestScore, winnerPrize);
    }

    // ============ View Functions ============

    /**
     * @notice Get game details
     */
    function getGame(uint256 gameId) external view returns (
        address player,
        GameMode mode,
        GameState state,
        uint256 arenaId,
        uint256 entryFee,
        uint256 moveCount,
        uint256 startTime,
        uint256 endTime,
        uint64 revealedScore,
        bool scoreRevealed
    ) {
        GameSession storage game = games[gameId];
        return (
            game.player,
            game.mode,
            game.state,
            game.arenaId,
            game.entryFee,
            game.moveCount,
            game.startTime,
            game.endTime,
            game.revealedScore,
            game.scoreRevealed
        );
    }

    /**
     * @notice Get arena details
     */
    function getArena(uint256 arenaId) external view returns (
        string memory name,
        address creator,
        ArenaState state,
        uint256 entryFee,
        uint256 maxPlayers,
        uint256 currentPlayers,
        uint256 prizePool,
        address winner,
        uint64 winningScore
    ) {
        Arena storage arena = arenas[arenaId];
        return (
            arena.name,
            arena.creator,
            arena.state,
            arena.entryFee,
            arena.maxPlayers,
            arena.players.length,
            arena.prizePool,
            arena.winner,
            arena.winningScore
        );
    }

    /**
     * @notice Get arena players
     */
    function getArenaPlayers(uint256 arenaId) external view returns (address[] memory) {
        return arenas[arenaId].players;
    }

    /**
     * @notice Get arena game IDs
     */
    function getArenaGameIds(uint256 arenaId) external view returns (uint256[] memory) {
        return arenas[arenaId].gameIds;
    }

    /**
     * @notice Check if a cell is occupied
     */
    function isCellOccupied(uint256 gameId, uint8 position) external view returns (bool) {
        return cellOccupied[gameId][position];
    }

    /**
     * @notice Get player stats
     */
    function getPlayerStats(address player) external view returns (
        uint256 gamesPlayed,
        uint256 highScore,
        uint256 totalWinnings
    ) {
        return (
            playerGamesPlayed[player],
            playerHighScore[player],
            playerTotalWinnings[player]
        );
    }

    // ============ Admin Functions ============

    /**
     * @notice Withdraw protocol fees
     */
    function withdrawFees(address to) external onlyOwner {
        uint256 amount = protocolFees;
        protocolFees = 0;

        (bool success, ) = payable(to).call{value: amount}("");
        if (!success) revert TransferFailed();

        emit ProtocolFeesWithdrawn(to, amount);
    }

    /**
     * @notice Transfer ownership
     */
    function transferOwnership(address newOwner) external onlyOwner {
        owner = newOwner;
    }

    // ============ Internal Functions ============

    function _initializeBoard(uint256 gameId) internal {
        // Initialize all cells as empty (value 0)
        for (uint8 i = 0; i < 16; i++) {
            boardCells[gameId][i] = FHE.asEuint8(0);
            cellOccupied[gameId][i] = false;
        }

        // Place 2 random tiles (value 2 or 4)
        _spawnTile(gameId);
        _spawnTile(gameId);
    }

    function _spawnTile(uint256 gameId) internal {
        // Find empty cells
        uint8[] memory emptyCells = new uint8[](16);
        uint8 emptyCount = 0;

        for (uint8 i = 0; i < 16; i++) {
            if (!cellOccupied[gameId][i]) {
                emptyCells[emptyCount] = i;
                emptyCount++;
            }
        }

        if (emptyCount == 0) return;

        // Select random empty cell
        uint256 randomIndex = uint256(keccak256(abi.encodePacked(
            block.timestamp,
            block.prevrandao,
            gameId,
            games[gameId].moveCount
        ))) % emptyCount;

        uint8 position = emptyCells[randomIndex];

        // 90% chance for 2, 10% chance for 4
        uint8 value = (uint256(keccak256(abi.encodePacked(
            block.timestamp,
            position,
            gameId
        ))) % 10 < 9) ? 2 : 4;

        boardCells[gameId][position] = FHE.asEuint8(value);
        cellOccupied[gameId][position] = true;

        // Allow player to decrypt their own board
        FHE.allow(boardCells[gameId][position], games[gameId].player);
    }

    function _processMove(uint256 gameId, uint8 direction) internal {
        // Process 2048 game logic based on direction
        // This is a simplified version - full implementation would handle merging

        bool moved = false;

        if (direction == DIR_UP) {
            moved = _moveUp(gameId);
        } else if (direction == DIR_DOWN) {
            moved = _moveDown(gameId);
        } else if (direction == DIR_LEFT) {
            moved = _moveLeft(gameId);
        } else if (direction == DIR_RIGHT) {
            moved = _moveRight(gameId);
        }

        // Spawn new tile if move was valid
        if (moved) {
            _spawnTile(gameId);
        }
    }

    function _moveUp(uint256 gameId) internal returns (bool moved) {
        // Process each column
        for (uint8 col = 0; col < 4; col++) {
            // Move tiles up and merge
            for (uint8 row = 1; row < 4; row++) {
                uint8 pos = row * 4 + col;
                if (cellOccupied[gameId][pos]) {
                    // Find target position
                    uint8 targetRow = row;
                    while (targetRow > 0 && !cellOccupied[gameId][(targetRow - 1) * 4 + col]) {
                        targetRow--;
                    }

                    if (targetRow != row) {
                        uint8 targetPos = targetRow * 4 + col;
                        // Move tile
                        boardCells[gameId][targetPos] = boardCells[gameId][pos];
                        boardCells[gameId][pos] = FHE.asEuint8(0);
                        cellOccupied[gameId][targetPos] = true;
                        cellOccupied[gameId][pos] = false;

                        FHE.allow(boardCells[gameId][targetPos], games[gameId].player);
                        moved = true;
                    }
                }
            }
        }
        return moved;
    }

    function _moveDown(uint256 gameId) internal returns (bool moved) {
        for (uint8 col = 0; col < 4; col++) {
            for (uint8 row = 2; row < 4; row--) {
                uint8 pos = row * 4 + col;
                if (cellOccupied[gameId][pos]) {
                    uint8 targetRow = row;
                    while (targetRow < 3 && !cellOccupied[gameId][(targetRow + 1) * 4 + col]) {
                        targetRow++;
                    }

                    if (targetRow != row) {
                        uint8 targetPos = targetRow * 4 + col;
                        boardCells[gameId][targetPos] = boardCells[gameId][pos];
                        boardCells[gameId][pos] = FHE.asEuint8(0);
                        cellOccupied[gameId][targetPos] = true;
                        cellOccupied[gameId][pos] = false;

                        FHE.allow(boardCells[gameId][targetPos], games[gameId].player);
                        moved = true;
                    }
                }
            }
        }
        return moved;
    }

    function _moveLeft(uint256 gameId) internal returns (bool moved) {
        for (uint8 row = 0; row < 4; row++) {
            for (uint8 col = 1; col < 4; col++) {
                uint8 pos = row * 4 + col;
                if (cellOccupied[gameId][pos]) {
                    uint8 targetCol = col;
                    while (targetCol > 0 && !cellOccupied[gameId][row * 4 + targetCol - 1]) {
                        targetCol--;
                    }

                    if (targetCol != col) {
                        uint8 targetPos = row * 4 + targetCol;
                        boardCells[gameId][targetPos] = boardCells[gameId][pos];
                        boardCells[gameId][pos] = FHE.asEuint8(0);
                        cellOccupied[gameId][targetPos] = true;
                        cellOccupied[gameId][pos] = false;

                        FHE.allow(boardCells[gameId][targetPos], games[gameId].player);
                        moved = true;
                    }
                }
            }
        }
        return moved;
    }

    function _moveRight(uint256 gameId) internal returns (bool moved) {
        for (uint8 row = 0; row < 4; row++) {
            for (uint8 col = 2; col < 4; col--) {
                uint8 pos = row * 4 + col;
                if (cellOccupied[gameId][pos]) {
                    uint8 targetCol = col;
                    while (targetCol < 3 && !cellOccupied[gameId][row * 4 + targetCol + 1]) {
                        targetCol++;
                    }

                    if (targetCol != col) {
                        uint8 targetPos = row * 4 + targetCol;
                        boardCells[gameId][targetPos] = boardCells[gameId][pos];
                        boardCells[gameId][pos] = FHE.asEuint8(0);
                        cellOccupied[gameId][targetPos] = true;
                        cellOccupied[gameId][pos] = false;

                        FHE.allow(boardCells[gameId][targetPos], games[gameId].player);
                        moved = true;
                    }
                }
            }
        }
        return moved;
    }

    function _hasValidMoves(uint256 gameId) internal view returns (bool) {
        // Check if any cell is empty
        for (uint8 i = 0; i < 16; i++) {
            if (!cellOccupied[gameId][i]) {
                return true;
            }
        }

        // Check if any adjacent cells can merge (simplified - just check if board is not full)
        // Full merge check would require decrypting values
        return false;
    }

    function _endGame(uint256 gameId) internal {
        GameSession storage game = games[gameId];
        game.state = GameState.Ended;
        game.endTime = block.timestamp;

        emit GameEnded(gameId, game.player, game.moveCount);

        // Check if arena game and mark arena as finished if all games ended
        if (game.arenaId > 0) {
            _checkArenaFinished(game.arenaId);
        }
    }

    function _joinArena(uint256 arenaId, address player) internal {
        Arena storage arena = arenas[arenaId];

        // Create game for player
        uint256 gameId = nextGameId++;

        GameSession storage game = games[gameId];
        game.player = player;
        game.mode = GameMode.Arena;
        game.state = GameState.Active;
        game.arenaId = arenaId;
        game.entryFee = arena.entryFee;
        game.encryptedScore = FHE.asEuint64(0);

        arena.players.push(player);
        arena.gameIds.push(gameId);

        playerGamesPlayed[player]++;

        emit PlayerJoinedArena(arenaId, player, gameId);
        emit GameCreated(gameId, player, GameMode.Arena, arena.entryFee);
    }

    function _startArena(uint256 arenaId) internal {
        Arena storage arena = arenas[arenaId];
        arena.state = ArenaState.Started;
        arena.startTime = block.timestamp;

        // Initialize boards for all players
        for (uint256 i = 0; i < arena.gameIds.length; i++) {
            GameSession storage game = games[arena.gameIds[i]];
            game.startTime = block.timestamp;
            _initializeBoard(arena.gameIds[i]);
        }

        emit ArenaStarted(arenaId, block.timestamp);
    }

    function _checkArenaFinished(uint256 arenaId) internal {
        Arena storage arena = arenas[arenaId];

        // Check if all games have ended
        bool allEnded = true;
        for (uint256 i = 0; i < arena.gameIds.length; i++) {
            if (games[arena.gameIds[i]].state == GameState.Active) {
                allEnded = false;
                break;
            }
        }

        // Also check time limit
        if (arena.timeLimit > 0 && block.timestamp > arena.startTime + arena.timeLimit) {
            // Force end all active games
            for (uint256 i = 0; i < arena.gameIds.length; i++) {
                if (games[arena.gameIds[i]].state == GameState.Active) {
                    _endGame(arena.gameIds[i]);
                }
            }
            allEnded = true;
        }

        if (allEnded) {
            arena.state = ArenaState.Finished;
        }
    }
}
