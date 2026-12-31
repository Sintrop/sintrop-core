const { saveDeployment } = require("../scripts/shared/saveDeployment");
const verifyContract = require("../scripts/shared/verifyContract");

async function regenerationCreditMarketDeploy() {
  // Addresses of the Regeneration Credit protocol on the target network
  const regenerationCreditAddress = process.env.RC_TOKEN_ADDRESS;
  const communityRulesAddress = process.env.COMMUNITY_RULES_ADDRESS;

  if (!regenerationCreditAddress || !communityRulesAddress) {
    throw new Error("RC_TOKEN_ADDRESS and COMMUNITY_RULES_ADDRESS environment variables are required");
  }

  const RegenerationCreditMarket = await ethers.getContractFactory("RegenerationCreditMarket");

  const args = [regenerationCreditAddress, communityRulesAddress];

  const regenerationCreditMarket = await RegenerationCreditMarket.deploy(...args);

  await saveDeployment("RegenerationCreditMarket", regenerationCreditMarket);

  console.log(`RegenerationCreditMarket address ${regenerationCreditMarket.target}`);

  await verifyContract(regenerationCreditMarket, "RegenerationCreditMarket", args);

  return { regenerationCreditMarket };
}

module.exports = regenerationCreditMarketDeploy;
