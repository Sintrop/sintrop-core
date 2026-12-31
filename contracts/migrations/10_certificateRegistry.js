const { saveDeployment } = require("../scripts/shared/saveDeployment");
const verifyContract = require("../scripts/shared/verifyContract");

async function certificateRegistryDeploy() {
  const CertificateRegistry = await ethers.getContractFactory("CertificateRegistry");

  const certificateRegistry = await CertificateRegistry.deploy();

  await saveDeployment("CertificateRegistry", certificateRegistry);

  console.log(`certificateRegistry address ${certificateRegistry.target}`);

  await verifyContract(certificateRegistry, "certificateRegistry");

  return { certificateRegistry };
}

module.exports = certificateRegistryDeploy;
