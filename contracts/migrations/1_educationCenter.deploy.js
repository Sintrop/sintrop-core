const { saveDeployment } = require("../scripts/shared/saveDeployment");
const verifyContract = require("../scripts/shared/verifyContract");

async function educationCenterDeploy() {

  const FreeEducationCenter = await ethers.getContractFactory("FreeEducationCenter");

  const educationCenter = await FreeEducationCenter.deploy();

  await saveDeployment("FreeEducationCenter", educationCenter);

  console.log(`EducationCenter address ${educationCenter.target}`);

  await verifyContract(educationCenter, "EducationCenter");

  return { educationCenter };
}

module.exports = educationCenterDeploy;
