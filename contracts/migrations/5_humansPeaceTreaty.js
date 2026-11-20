const { saveDeployment } = require("../scripts/shared/saveDeployment");
const verifyContract = require("../scripts/shared/verifyContract");

async function humansPeaceTreatyDeploy() {

  const HumansPeaceTreaty = await ethers.getContractFactory("HumansPeaceTreaty");

  const humansPeaceTreaty = await HumansPeaceTreaty.deploy();

  await saveDeployment("HumansPeaceTreaty", humansPeaceTreaty);

  console.log(`humansPeaceTreaty address ${humansPeaceTreaty.target}`);

  await verifyContract(humansPeaceTreaty, "humansPeaceTreaty");

  return { humansPeaceTreaty };
}

module.exports = humansPeaceTreatyDeploy;
