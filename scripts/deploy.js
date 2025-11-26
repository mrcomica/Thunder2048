const hre = require("hardhat");

async function main() {
  console.log("Deploying Thunder2048 contract...");

  const Thunder2048 = await hre.ethers.getContractFactory("Thunder2048");
  const contract = await Thunder2048.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("✅ Thunder2048 deployed to:", address);

  // Read contract constants
  const minFee = await contract.MIN_ENTRY_FEE();
  const maxFee = await contract.MAX_ENTRY_FEE();
  const maxMoves = await contract.MAX_MOVES();

  console.log("\n📋 Contract Configuration:");
  console.log("  MIN_ENTRY_FEE:", hre.ethers.formatEther(minFee), "ETH");
  console.log("  MAX_ENTRY_FEE:", hre.ethers.formatEther(maxFee), "ETH");
  console.log("  MAX_MOVES:", maxMoves.toString());

  console.log("\n🔧 Update frontend/src/constants/contracts.ts with:");
  console.log(`export const THUNDER_2048_ADDRESS: Address = "${address}";`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
