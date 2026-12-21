const { saveDeployment } = require("../scripts/shared/saveDeployment");
const verifyContract = require("../scripts/shared/verifyContract");

// Defaults for the Sintrop mainnet (about 13 s per block: 200,000 blocks are about 30 days).
const DEFAULTS = {
  dripAmount: "0.1", // SIN per new wallet
  windowBlocks: 6_646, // about 1 day
  maxClaimsPerWindow: 500, // at most 50 SIN per day for the whole distributor
};

async function sinGasDistributorDeploy() {
  const args = [
    ethers.parseEther(process.env.GAS_DISTRIBUTOR_DRIP_AMOUNT || DEFAULTS.dripAmount),
    Number(process.env.GAS_DISTRIBUTOR_WINDOW_BLOCKS || DEFAULTS.windowBlocks),
    Number(process.env.GAS_DISTRIBUTOR_MAX_CLAIMS_PER_WINDOW || DEFAULTS.maxClaimsPerWindow),
  ];

  const SinGasDistributor = await ethers.getContractFactory("SinGasDistributor");

  const sinGasDistributor = await SinGasDistributor.deploy(...args);

  await saveDeployment("SinGasDistributor", sinGasDistributor);

  console.log(`sinGasDistributor address ${sinGasDistributor.target}`);

  await verifyContract(sinGasDistributor, "sinGasDistributor", args);

  return { sinGasDistributor };
}

module.exports = sinGasDistributorDeploy;
