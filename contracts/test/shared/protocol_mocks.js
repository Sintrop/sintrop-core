const { ethers } = require("hardhat");

const userTypes = {
  Undefined: 0,
  Regenerator: 1,
  Inspector: 2,
  Researcher: 3,
  Developer: 4,
  Contributor: 5,
  Activist: 6,
  Supporter: 7,
};

async function communityRulesDeployed() {
  const factory = await ethers.getContractFactory("MockCommunityRules");
  return factory.deploy();
}

async function regenerationCreditDeployed() {
  const factory = await ethers.getContractFactory("MockRegenerationCredit");
  return factory.deploy();
}

module.exports = { userTypes, communityRulesDeployed, regenerationCreditDeployed };
