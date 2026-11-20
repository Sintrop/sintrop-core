const { saveDeployment } = require("../scripts/shared/saveDeployment");
const verifyContract = require("../scripts/shared/verifyContract");

async function whitepaperCenterDeploy() {

  const WhitepaperCenter = await ethers.getContractFactory("WhitepaperCenter");

  const whitepaperCenter = await WhitepaperCenter.deploy();

  await saveDeployment("WhitepaperCenter", whitepaperCenter);

  console.log(`WhitepaperCenter address ${whitepaperCenter.target}`);

  await verifyContract(whitepaperCenter, "WhitepaperCenter");

  return { whitepaperCenter };
}

module.exports = whitepaperCenterDeploy;
