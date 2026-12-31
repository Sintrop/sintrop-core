require("@nomicfoundation/hardhat-toolbox");
require("@nomicfoundation/hardhat-verify");
require("solidity-coverage");
require("dotenv").config({ path: __dirname + "/.env" });

const privateKey = process.env.PRIVATE_KEY_ACCOUNT_TO_DEPLOY || "set private key";
const etherscanApiKey = process.env.ETHERSCAN_API_KEY;
const coinMarketcapApiKey = process.env.COINMARKETCAP_API_KEY;
const gasReportEnabled = process.env.GAS_REPORT_ENABLED;

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  // Same compiler settings as the Regeneration Credit contracts (core-contracts), also used by the
  // contract publishing screen of Sintrop Core, so the published bytecode can be verified.
  solidity: {
    compilers: [
      {
        version: "0.8.27",
        settings: {
          optimizer: { enabled: true, runs: 200 },
          evmVersion: "paris",
        },
      },
      // Sinswap: the original settings of Uniswap v2 core (0.5.16) and periphery (0.6.6)
      { version: "0.5.16", settings: { optimizer: { enabled: true, runs: 999999 }, evmVersion: "istanbul" } },
      { version: "0.6.6", settings: { optimizer: { enabled: true, runs: 999999 }, evmVersion: "istanbul" } },
    ],
  },
  networks: {
    hardhat: {
      allowUnlimitedContractSize: true,
      accounts: {
        count: 30,
      },
    },
    localhost: {
      allowUnlimitedContractSize: true,
    },
    // mainnet: {
    //   url: "https://rpc.sintrop.com",
    //   accounts: [privateKey],
    // },
  },
  sourcify: {
    enabled: false,
  },
  gasReporter: {
    enabled: gasReportEnabled == "true",
    currency: "USD",
    L1Etherscan: etherscanApiKey,
    currencyDisplayPrecision: 2,
    outputFile: "gas_reporter.txt",
    noColors: true,
    coinmarketcap: coinMarketcapApiKey,
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
  mocha: {
    bail: false,
    parallel: false,
    jobs: 3,
    color: true,
    checkLeaks: false,
    reporter: "spec",
    ui: "bdd",
  },
};
