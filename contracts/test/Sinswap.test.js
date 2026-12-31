const { expect } = require("chai");
const { ethers } = require("hardhat");
const { regenerationCreditDeployed } = require("./shared/protocol_mocks");

const SIN = (value) => ethers.parseEther(value.toString());
const RC = (value) => ethers.parseUnits(value.toString(), 18);

describe("Sinswap", () => {
  let wsin, factory, router, rc, owner, trader, provider;

  const deadline = async () => (await ethers.provider.getBlock("latest")).timestamp + 600;

  const addLiquidity = async (from, rcAmount, sinAmount) => {
    await rc.connect(from).approve(router.target, rcAmount);
    return router.connect(from).addLiquidityETH(rc.target, rcAmount, 0, 0, from.address, await deadline(), {
      value: sinAmount,
    });
  };

  const pair = async () => {
    const address = await factory.getPair(rc.target, wsin.target);
    return ethers.getContractAt("contracts/sinswap/core/UniswapV2Pair.sol:UniswapV2Pair", address);
  };

  beforeEach(async () => {
    [owner, trader, provider] = await ethers.getSigners();

    wsin = await (await ethers.getContractFactory("WSIN")).deploy();
    factory = await (await ethers.getContractFactory("UniswapV2Factory")).deploy(owner.address);
    router = await (await ethers.getContractFactory("UniswapV2Router02")).deploy(factory.target, wsin.target);
    rc = await regenerationCreditDeployed();

    await rc.transfer(provider.address, RC(100_000));
    await rc.transfer(trader.address, RC(1_000));
  });

  describe("WSIN", () => {
    it("wraps and unwraps SIN one to one", async () => {
      await wsin.connect(trader).deposit({ value: SIN(2) });
      expect(await wsin.balanceOf(trader.address)).to.equal(SIN(2));
      expect(await wsin.symbol()).to.equal("WSIN");

      await wsin.connect(trader).withdraw(SIN(2));
      expect(await wsin.balanceOf(trader.address)).to.equal(0);
    });
  });

  describe("pair address", () => {
    it("matches the init code hash used by the router library", async () => {
      await addLiquidity(provider, RC(10_000), SIN(100));
      const pairAddress = await factory.getPair(rc.target, wsin.target);
      const amounts = await router.getAmountsOut(SIN(1), [wsin.target, rc.target]);

      expect(pairAddress).to.not.equal(ethers.ZeroAddress);
      // getAmountsOut reads the reserves through UniswapV2Library.pairFor: a wrong hash would revert
      expect(amounts[1]).to.be.gt(0);
    });
  });

  describe("#addLiquidityETH", () => {
    it("creates the RC/WSIN pool and mints liquidity to the provider", async () => {
      await addLiquidity(provider, RC(10_000), SIN(100));
      const pool = await pair();
      const [reserve0, reserve1] = await pool.getReserves();
      const reserves = (await pool.token0()) === rc.target ? [reserve0, reserve1] : [reserve1, reserve0];

      expect(reserves[0]).to.equal(RC(10_000));
      expect(reserves[1]).to.equal(SIN(100));
      expect(await pool.balanceOf(provider.address)).to.be.gt(0);
    });
  });

  describe("swaps", () => {
    beforeEach(async () => {
      await addLiquidity(provider, RC(10_000), SIN(100));
    });

    it("swaps SIN for RC with the 0.3% fee", async () => {
      const before = await rc.balanceOf(trader.address);
      const [, expected] = await router.getAmountsOut(SIN(1), [wsin.target, rc.target]);

      await router
        .connect(trader)
        .swapExactETHForTokens(expected, [wsin.target, rc.target], trader.address, await deadline(), { value: SIN(1) });

      expect((await rc.balanceOf(trader.address)) - before).to.equal(expected);
      // constant product with fee: 10,000 * 0.997 / (100 + 0.997)
      expect(expected).to.equal((RC(10_000) * 997n * SIN(1)) / (SIN(100) * 1000n + 997n * SIN(1)));
    });

    it("swaps RC for SIN", async () => {
      const [, expected] = await router.getAmountsOut(RC(100), [rc.target, wsin.target]);
      await rc.connect(trader).approve(router.target, RC(100));

      await expect(
        router
          .connect(trader)
          .swapExactTokensForETH(RC(100), expected, [rc.target, wsin.target], trader.address, await deadline())
      ).to.changeEtherBalance(trader, expected);
    });

    it("reverts when the price moves beyond the minimum accepted", async () => {
      const [, expected] = await router.getAmountsOut(SIN(1), [wsin.target, rc.target]);

      await expect(
        router
          .connect(trader)
          .swapExactETHForTokens(expected + 1n, [wsin.target, rc.target], trader.address, await deadline(), {
            value: SIN(1),
          })
      ).to.be.revertedWith("UniswapV2Router: INSUFFICIENT_OUTPUT_AMOUNT");
    });

    it("reverts after the deadline", async () => {
      const past = (await ethers.provider.getBlock("latest")).timestamp - 1;
      await expect(
        router
          .connect(trader)
          .swapExactETHForTokens(0, [wsin.target, rc.target], trader.address, past, { value: SIN(1) })
      ).to.be.revertedWith("UniswapV2Router: EXPIRED");
    });
  });

  describe("#removeLiquidityETH", () => {
    it("returns RC and SIN to the provider", async () => {
      await addLiquidity(provider, RC(10_000), SIN(100));
      const pool = await pair();
      const liquidity = await pool.balanceOf(provider.address);
      const rcBefore = await rc.balanceOf(provider.address);

      await pool.connect(provider).approve(router.target, liquidity);
      await expect(
        router.connect(provider).removeLiquidityETH(rc.target, liquidity, 0, 0, provider.address, await deadline())
      ).to.changeEtherBalance(provider, (value) => value > SIN(99), { includeFee: false });

      expect((await rc.balanceOf(provider.address)) - rcBefore).to.be.gt(RC(9_999));
    });
  });
});
