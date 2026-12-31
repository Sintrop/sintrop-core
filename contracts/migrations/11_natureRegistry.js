const { saveDeployment } = require("../scripts/shared/saveDeployment");
const verifyContract = require("../scripts/shared/verifyContract");

async function natureRegistryDeploy() {
  const NatureRegistry = await ethers.getContractFactory("NatureRegistry");

  const natureRegistry = await NatureRegistry.deploy();

  await saveDeployment("NatureRegistry", natureRegistry);

  console.log(`natureRegistry address ${natureRegistry.target}`);

  await verifyContract(natureRegistry, "natureRegistry");

  return { natureRegistry };
}

module.exports = natureRegistryDeploy;
