const { saveDeployment } = require("../scripts/shared/saveDeployment");
const verifyContract = require("../scripts/shared/verifyContract");

async function sintropAppStoreDeploy() {

  const SintropAppStore = await ethers.getContractFactory("SintropAppStore");

  const sintropAppStore = await SintropAppStore.deploy();

  await saveDeployment("SintropAppStore", sintropAppStore);

  console.log(`sintropAppStore address ${sintropAppStore.target}`);

  await verifyContract(sintropAppStore, "sintropAppStore");

  return { sintropAppStore };
}

module.exports = sintropAppStoreDeploy;
