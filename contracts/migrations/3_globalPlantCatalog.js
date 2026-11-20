const { saveDeployment } = require("../scripts/shared/saveDeployment");
const verifyContract = require("../scripts/shared/verifyContract");

async function globalPlantCatalogDeploy() {

  const GlobalPlantCatalog = await ethers.getContractFactory("GlobalPlantCatalog");

  const globalPlantCatalog = await GlobalPlantCatalog.deploy();

  await saveDeployment("GlobalPlantCatalog", globalPlantCatalog);

  console.log(`globalPlantCatalog address ${globalPlantCatalog.target}`);

  await verifyContract(globalPlantCatalog, "globalPlantCatalog");

  return { globalPlantCatalog };
}

module.exports = globalPlantCatalogDeploy;
