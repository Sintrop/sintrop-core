const { saveDeployment } = require("../scripts/shared/saveDeployment");
const verifyContract = require("../scripts/shared/verifyContract");

async function sinswapDeploy() {
  // Address allowed to turn on the protocol fee of the pools. The zero address leaves it off forever:
  // no one can collect a share of the swap fees, which all go to the liquidity providers.
  const feeToSetter = process.env.SINSWAP_FEE_TO_SETTER || ethers.ZeroAddress;

  const wsin = await (await ethers.getContractFactory("WSIN")).deploy();
  await saveDeployment("WSIN", wsin);
  console.log(`WSIN address ${wsin.target}`);

  const factory = await (await ethers.getContractFactory("UniswapV2Factory")).deploy(feeToSetter);
  await saveDeployment("UniswapV2Factory", factory);
  console.log(`Sinswap factory address ${factory.target}`);

  const router = await (await ethers.getContractFactory("UniswapV2Router02")).deploy(factory.target, wsin.target);
  await saveDeployment("UniswapV2Router02", router);
  console.log(`Sinswap router address ${router.target}`);

  await verifyContract(router, "UniswapV2Router02", [factory.target, wsin.target]);

  return { wsin, factory, router };
}

module.exports = sinswapDeploy;
