const { saveDeployment } = require("../scripts/shared/saveDeployment");
const verifyContract = require("../scripts/shared/verifyContract");

async function projectDonationsDeploy() {
  // Regeneration Credit token on the target network
  const regenerationCreditAddress = process.env.RC_TOKEN_ADDRESS;

  if (!regenerationCreditAddress) {
    throw new Error("RC_TOKEN_ADDRESS environment variable is required");
  }

  const ProjectDonations = await ethers.getContractFactory("ProjectDonations");

  const projectDonations = await ProjectDonations.deploy(regenerationCreditAddress);

  await saveDeployment("ProjectDonations", projectDonations);

  console.log(`projectDonations address ${projectDonations.target}`);

  await verifyContract(projectDonations, "projectDonations", [regenerationCreditAddress]);

  return { projectDonations };
}

module.exports = projectDonationsDeploy;
