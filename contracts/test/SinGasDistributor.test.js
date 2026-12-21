const { expect } = require("chai");
const { ethers, network } = require("hardhat");
const { mine } = require("@nomicfoundation/hardhat-network-helpers");

const SIN = (value) => ethers.parseEther(String(value));
const DRIP = SIN("0.1");
const WINDOW = 50;
const PER_WINDOW = 3;

const Refusal = {
  NONE: 0,
  NOT_A_WALLET: 1,
  ALREADY_CLAIMED: 2,
  HAS_BALANCE: 3,
  WINDOW_LIMIT_REACHED: 4,
  DISTRIBUTOR_EMPTY: 5,
};

/** A wallet that was just created: no SIN and no code. */
const newWallet = () => ethers.Wallet.createRandom().connect(ethers.provider);

describe("SinGasDistributor", function () {
  let distributor, donor, donor2, funded;

  async function deployDistributor(overrides = {}) {
    const rules = { dripAmount: DRIP, window: WINDOW, perWindow: PER_WINDOW, ...overrides };
    return (await ethers.getContractFactory("SinGasDistributor")).deploy(
      rules.dripAmount,
      rules.window,
      rules.perWindow
    );
  }

  /** Mines up to the first block of the next rate limit window. */
  async function startNewWindow() {
    const current = await ethers.provider.getBlockNumber();
    await mine(WINDOW - (current % WINDOW));
  }

  /** Sends a claim from a wallet with no SIN, at gas price zero, as Sintrop nodes accept it. */
  async function claimWithoutGas(wallet, target = distributor) {
    await network.provider.send("hardhat_setNextBlockBaseFeePerGas", ["0x0"]);
    return target.connect(wallet).claim({ gasPrice: 0, gasLimit: 200_000 });
  }

  async function expectRefused(wallet, reason) {
    expect(await distributor.checkClaim(wallet.address)).to.equal(reason);
    await expect(distributor.connect(wallet).claim())
      .to.be.revertedWithCustomError(distributor, "ClaimRefused")
      .withArgs(reason);
  }

  beforeEach(async function () {
    [donor, donor2, funded] = await ethers.getSigners();
    distributor = await deployDistributor();
    await startNewWindow();
  });

  describe("deployment", function () {
    it("keeps the rules it was deployed with", async function () {
      expect(await distributor.dripAmount()).to.equal(DRIP);
      expect(await distributor.windowBlocks()).to.equal(WINDOW);
      expect(await distributor.maxClaimsPerWindow()).to.equal(PER_WINDOW);
    });

    it("rejects zero rules", async function () {
      for (const overrides of [{ dripAmount: 0 }, { window: 0 }, { perWindow: 0 }]) {
        await expect(deployDistributor(overrides)).to.be.revertedWithCustomError(distributor, "InvalidRules");
      }
    });
  });

  describe("donations", function () {
    it("lets anyone add SIN, by call or by plain transfer", async function () {
      await expect(distributor.connect(donor).donate({ value: SIN(1) }))
        .to.emit(distributor, "Donated")
        .withArgs(donor.address, SIN(1));
      await expect(donor2.sendTransaction({ to: distributor.target, value: SIN(3) }))
        .to.emit(distributor, "Donated")
        .withArgs(donor2.address, SIN(3));
      expect(await distributor.held()).to.equal(SIN(4));
      expect(await distributor.totalDonated()).to.equal(SIN(4));
      expect(await ethers.provider.getBalance(distributor.target)).to.equal(SIN(4));
    });

    it("rejects empty donations", async function () {
      await expect(distributor.donate({ value: 0 })).to.be.revertedWithCustomError(distributor, "ZeroAmount");
      await expect(donor.sendTransaction({ to: distributor.target, value: 0 })).to.be.revertedWithCustomError(
        distributor,
        "ZeroAmount"
      );
    });

    it("keeps donations for claims only: nothing else moves SIN out", async function () {
      const writable = distributor.interface.fragments
        .filter((f) => f.type === "function" && !["view", "pure"].includes(f.stateMutability))
        .map((f) => f.name)
        .sort();
      expect(writable).to.deep.equal(["claim", "donate"]);
    });
  });

  describe("claims", function () {
    beforeEach(async function () {
      await distributor.connect(donor).donate({ value: SIN(10) });
    });

    it("lets a wallet with no SIN claim with a gas price of zero", async function () {
      const wallet = newWallet();
      expect(await ethers.provider.getBalance(wallet.address)).to.equal(0);
      expect(await distributor.checkClaim(wallet.address)).to.equal(Refusal.NONE);

      await expect(claimWithoutGas(wallet)).to.emit(distributor, "Claimed").withArgs(wallet.address, DRIP);

      expect(await ethers.provider.getBalance(wallet.address)).to.equal(DRIP);
      expect(await distributor.claimedAtBlock(wallet.address)).to.equal(await ethers.provider.getBlockNumber());
      expect(await distributor.held()).to.equal(SIN("9.9"));
      expect(await distributor.totalClaimed()).to.equal(DRIP);
      expect(await distributor.totalDonated()).to.equal(SIN(10));
      expect(await distributor.claimsCount()).to.equal(1);
    });

    it("refuses a second claim from the same wallet", async function () {
      const wallet = newWallet();
      await claimWithoutGas(wallet);
      await expectRefused(wallet, Refusal.ALREADY_CLAIMED);
    });

    it("refuses wallets that already hold one drip or more", async function () {
      await expectRefused(funded, Refusal.HAS_BALANCE);
      const wallet = newWallet();
      await donor.sendTransaction({ to: wallet.address, value: SIN("0.05") });
      await claimWithoutGas(wallet);
    });

    it("refuses claims made by contracts", async function () {
      const caller = await (await ethers.getContractFactory("GasDistributorCaller")).deploy();
      expect(await distributor.checkClaim(caller.target)).to.equal(Refusal.NOT_A_WALLET);
      await expect(caller.claimFrom(distributor.target))
        .to.be.revertedWithCustomError(distributor, "ClaimRefused")
        .withArgs(Refusal.NOT_A_WALLET);
      expect(await distributor.checkClaim(ethers.ZeroAddress)).to.equal(Refusal.NOT_A_WALLET);
    });

    it("limits the claims of the whole distributor per window of blocks", async function () {
      await startNewWindow();
      for (let i = 0; i < PER_WINDOW; i++) await claimWithoutGas(newWallet());
      expect(await distributor.claimsLeftInWindow()).to.equal(0);
      const late = newWallet();
      expect(await distributor.checkClaim(late.address)).to.equal(Refusal.WINDOW_LIMIT_REACHED);
      await expect(claimWithoutGas(late))
        .to.be.revertedWithCustomError(distributor, "ClaimRefused")
        .withArgs(Refusal.WINDOW_LIMIT_REACHED);

      await startNewWindow();
      expect(await distributor.claimsLeftInWindow()).to.equal(PER_WINDOW);
      await claimWithoutGas(late);
      expect(await distributor.claimsLeftInWindow()).to.equal(PER_WINDOW - 1);
    });

    it("refuses claims when the distributor holds less than one drip", async function () {
      const small = await deployDistributor();
      await small.connect(donor).donate({ value: SIN("0.15") });
      await claimWithoutGas(newWallet(), small);
      const wallet = newWallet();
      expect(await small.checkClaim(wallet.address)).to.equal(Refusal.DISTRIBUTOR_EMPTY);
      await expect(claimWithoutGas(wallet, small))
        .to.be.revertedWithCustomError(small, "ClaimRefused")
        .withArgs(Refusal.DISTRIBUTOR_EMPTY);
      // the remainder stays for the next claim, once a new donation covers it
      expect(await small.held()).to.equal(SIN("0.05"));
      await small.connect(donor2).donate({ value: SIN("0.05") });
      await claimWithoutGas(wallet, small);
      expect(await small.held()).to.equal(0);
    });
  });

  describe("storage read by Sintrop nodes", function () {
    it("keeps the claim state in slots 0 to 3", async function () {
      await distributor.connect(donor).donate({ value: SIN(1) });
      const wallet = newWallet();
      await claimWithoutGas(wallet);
      const block = BigInt(await ethers.provider.getBlockNumber());
      const coder = ethers.AbiCoder.defaultAbiCoder();
      const slotOf = (address) => ethers.keccak256(coder.encode(["address", "uint256"], [address, 0]));
      const read = async (slot) => BigInt(await ethers.provider.getStorage(distributor.target, slot));

      expect(await read(slotOf(wallet.address))).to.equal(block);
      expect(await read(1)).to.equal(block / BigInt(WINDOW));
      expect(await read(2)).to.equal(1n);
      expect(await read(3)).to.equal(SIN("0.9"));
    });
  });
});
