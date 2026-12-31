const hre = require("hardhat");
const fs = require("node:fs");
const path = require("node:path");
const { latestVersion, contractDir } = require("./saveDeployment");

async function getDeployedContract(contractName, version = latestVersion(contractName)) {
  if (!version) throw new Error(`${contractName} has no deployment on ${hre.network.name}`);

  const filepath = path.join(contractDir(contractName), version, "deployment.json");
  const { address } = JSON.parse(fs.readFileSync(filepath, "utf8"));

  const Contract = await hre.ethers.getContractFactory(contractName);

  return Contract.attach(address);
}

module.exports = getDeployedContract;
