// We require the Hardhat Runtime Environment explicitly here. This is optional
// but useful for running the script in a standalone fashion through `node <script>`.
//
// You can also run a script with `npx hardhat run <script>`. If you do that, Hardhat
// will compile your contracts, add the Hardhat Runtime Environment's members to the
// global scope, and execute the script.
const hre = require("hardhat");
const humansPeaceTreatyDeploy = require("../migrations/5_humansPeaceTreaty.js");
const rcMarketDeploy = require("../migrations/7_rcMarket.js");
const regenerationCreditMarketDeploy = require("../migrations/8_regenerationCreditMarket.js");
const sinswapDeploy = require("../migrations/9_sinswap.js");
const certificateRegistryDeploy = require("../migrations/10_certificateRegistry.js");
const natureRegistryDeploy = require("../migrations/11_natureRegistry.js");
const projectDonationsDeploy = require("../migrations/12_projectDonations.js");
const sinGasDistributorDeploy = require("../migrations/13_sinGasDistributor.js");

const sleep = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

async function startDeployAlert() {
  const etherscanVerificationEnabled = process.env["ETHERSCAN_VERIFICATION_ENABLED"];
  const etherscanVerifyEnabledText = etherscanVerificationEnabled == 'true' ? "HABILITADA" : 'DESABILITADA'
  const deployStartSeconds = process.env["DEPLOY_START_SECONDS"] || 1;

  console.log(`-------------------  REDE ${hre.network.name} (CTRL + C para cancelar) -------------------`);

  console.log(`VERIFICAÇÃO DOS CONTRATOS ESTÁ ${etherscanVerifyEnabledText}`);
  

  for (let i = deployStartSeconds; i > 0; i--) {
    await sleep(1000);
    console.log(`-------------------  DEPLOY INICIANDO EM ${i} SEGUNDOS -------------------`);
  }

  console.log("------------------- DEPLOY INICIADO -------------------");
}

async function main() {
  await startDeployAlert();

  // await humansPeaceTreatyDeploy();
  // await rcMarketDeploy();
  // await regenerationCreditMarketDeploy();
  // await sinswapDeploy();
  // await certificateRegistryDeploy();
  // await natureRegistryDeploy();
  // await projectDonationsDeploy();
  // await sinGasDistributorDeploy();

}
// We recommend this pattern to be able to use async/await everywhere
// and properly handle errors.
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
