const hre = require("hardhat");
const fs = require("node:fs");
const path = require("node:path");

const DEPLOYMENTS_DIR = path.join(__dirname, "..", "..", "..", "deployments");

function contractDir(contractName) {
  return path.join(DEPLOYMENTS_DIR, hre.network.name, contractName);
}

function versions(contractName) {
  const dir = contractDir(contractName);
  if (!fs.existsSync(dir)) return [];

  return fs
    .readdirSync(dir)
    .filter((name) => /^v\d+$/.test(name))
    .map((name) => Number(name.slice(1)))
    .sort((a, b) => a - b);
}

function latestVersion(contractName) {
  const list = versions(contractName);
  return list.length ? `v${list[list.length - 1]}` : null;
}

async function saveDeployment(contractName, contract) {
  if (hre.network.name === "hardhat") return;

  const list = versions(contractName);
  const version = `v${list.length ? list[list.length - 1] + 1 : 1}`;
  const dir = path.join(contractDir(contractName), version);
  fs.mkdirSync(dir, { recursive: true });

  const artifact = await hre.artifacts.readArtifact(contractName);
  const receipt = await contract.deploymentTransaction().wait();
  const { chainId } = await hre.ethers.provider.getNetwork();

  const sourceName = path.basename(artifact.sourceName);
  fs.copyFileSync(path.join(hre.config.paths.root, artifact.sourceName), path.join(dir, sourceName));

  const deployment = {
    name: contractName,
    version,
    network: hre.network.name,
    chainId: Number(chainId),
    address: contract.target,
    deployedAt: new Date().toISOString().slice(0, 10),
    blockNumber: receipt.blockNumber,
    transactionHash: receipt.hash,
    compiler: hre.config.solidity.compilers[0].version,
    source: sourceName,
    abi: artifact.abi,
  };

  fs.writeFileSync(path.join(dir, "deployment.json"), `${JSON.stringify(deployment, null, 2)}\n`);

  console.log(`${contractName} ${version} saved at deployments/${hre.network.name}/${contractName}/${version}`);
}

module.exports = { saveDeployment, latestVersion, contractDir };
