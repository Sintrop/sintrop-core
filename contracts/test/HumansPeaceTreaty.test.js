const { expect } = require("chai");
const { ethers } = require("hardhat");
const { mine } = require("@nomicfoundation/hardhat-network-helpers");

const PLEDGE =
  "I hereby commit myself to the principles of peace and non-violence. I recognize the inherent " +
  "dignity and worth of every individual, regardless of origin, belief, or status. With the " +
  "exception of defending myself or others from imminent harm, I pledge to abstain from physical " +
  "violence, theft, and any act intended to kill or make harm to another human being.";

const INTERVAL = 46_500;

async function blockOf(tx) {
  return (await tx.wait()).blockNumber;
}

describe("HumansPeaceTreaty", function () {
  let treaty, alice, bob;

  beforeEach(async function () {
    [, alice, bob] = await ethers.getSigners();
    const HumansPeaceTreaty = await ethers.getContractFactory("HumansPeaceTreaty");
    treaty = await HumansPeaceTreaty.deploy();
  });

  describe("Deployment", function () {
    it("starts without signatures or proofs", async function () {
      expect(await treaty.totalSignatures()).to.equal(0);
      expect(await treaty.totalProofs()).to.equal(0);
    });

    it("returns the text of the pledge", async function () {
      expect(await treaty.pledgeText()).to.equal(PLEDGE);
    });

    it("exposes the proof interval and the message limit", async function () {
      expect(await treaty.MIN_PROOF_INTERVAL()).to.equal(INTERVAL);
      expect(await treaty.MAX_MESSAGE_LENGTH()).to.equal(280);
    });
  });

  describe("#signPeacePledge", function () {
    it("records the signature block, counts it and emits the message", async function () {
      const tx = await treaty.connect(alice).signPeacePledge("For my children");
      const block = await blockOf(tx);
      await expect(tx).to.emit(treaty, "PledgeSigned").withArgs(alice.address, block, "For my children");

      const signature = await treaty.getSignature(alice.address);
      expect(signature.signed).to.be.true;
      expect(signature.signedAtBlock).to.equal(block);
      expect(signature.lastProofBlock).to.equal(block);
      expect(signature.proofs).to.equal(0);
      expect(await treaty.hasSigned(alice.address)).to.be.true;
      expect(await treaty.totalSignatures()).to.equal(1);
    });

    it("accepts an empty message", async function () {
      await expect(treaty.connect(alice).signPeacePledge(""))
        .to.emit(treaty, "PledgeSigned")
        .withArgs(alice.address, await ethers.provider.getBlockNumber() + 1, "");
    });

    it("reverts when the address already signed", async function () {
      await treaty.connect(alice).signPeacePledge("");
      await expect(treaty.connect(alice).signPeacePledge("")).to.be.revertedWithCustomError(
        treaty,
        "AlreadySigned"
      );
      expect(await treaty.totalSignatures()).to.equal(1);
    });

    it("accepts a message of 280 bytes and rejects a longer one", async function () {
      await treaty.connect(alice).signPeacePledge("a".repeat(280));
      await expect(treaty.connect(bob).signPeacePledge("a".repeat(281))).to.be.revertedWithCustomError(
        treaty,
        "MessageTooLong"
      );
    });
  });

  describe("#proveCommitment", function () {
    it("reverts for an address that did not sign", async function () {
      await expect(treaty.connect(alice).proveCommitment("")).to.be.revertedWithCustomError(
        treaty,
        "NotSigned"
      );
    });

    it("reverts before the interval, counted from the signature", async function () {
      const signedAt = await blockOf(await treaty.connect(alice).signPeacePledge(""));
      expect(await treaty.nextProofBlock(alice.address)).to.equal(signedAt + INTERVAL);
      await mine(INTERVAL - 2);
      await expect(treaty.connect(alice).proveCommitment(""))
        .to.be.revertedWithCustomError(treaty, "ProofTooSoon")
        .withArgs(signedAt + INTERVAL);
    });

    it("records a proof after the interval and keeps the signature block", async function () {
      const signedAt = await blockOf(await treaty.connect(alice).signPeacePledge(""));
      await mine(INTERVAL - 1);
      const tx = await treaty.connect(alice).proveCommitment("Still here");
      const provedAt = await blockOf(tx);
      await expect(tx).to.emit(treaty, "CommitmentProven").withArgs(alice.address, provedAt, "Still here");

      const signature = await treaty.getSignature(alice.address);
      expect(provedAt).to.equal(signedAt + INTERVAL);
      expect(signature.signedAtBlock).to.equal(signedAt);
      expect(signature.lastProofBlock).to.equal(provedAt);
      expect(signature.proofs).to.equal(1);
      expect(await treaty.totalProofs()).to.equal(1);
      expect(await treaty.totalSignatures()).to.equal(1);
    });

    it("counts the next interval from the last proof", async function () {
      await treaty.connect(alice).signPeacePledge("");
      await mine(INTERVAL);
      const provedAt = await blockOf(await treaty.connect(alice).proveCommitment(""));
      await expect(treaty.connect(alice).proveCommitment(""))
        .to.be.revertedWithCustomError(treaty, "ProofTooSoon")
        .withArgs(provedAt + INTERVAL);
      await mine(INTERVAL);
      await treaty.connect(alice).proveCommitment("");
      expect((await treaty.getSignature(alice.address)).proofs).to.equal(2);
      expect(await treaty.totalProofs()).to.equal(2);
    });
  });

  describe("#revokePledge", function () {
    it("reverts for an address that did not sign", async function () {
      await expect(treaty.connect(alice).revokePledge("")).to.be.revertedWithCustomError(
        treaty,
        "NotSigned"
      );
    });

    it("removes the signature, discounts it and emits the message", async function () {
      await treaty.connect(alice).signPeacePledge("");
      await treaty.connect(bob).signPeacePledge("");
      const tx = await treaty.connect(alice).revokePledge("Changed my mind");
      await expect(tx)
        .to.emit(treaty, "PledgeRevoked")
        .withArgs(alice.address, await blockOf(tx), "Changed my mind");

      const signature = await treaty.getSignature(alice.address);
      expect(signature.signed).to.be.false;
      expect(signature.signedAtBlock).to.equal(0);
      expect(signature.lastProofBlock).to.equal(0);
      expect(await treaty.hasSigned(alice.address)).to.be.false;
      expect(await treaty.nextProofBlock(alice.address)).to.equal(0);
      expect(await treaty.totalSignatures()).to.equal(1);
    });

    it("allows signing again as a new signature", async function () {
      await treaty.connect(alice).signPeacePledge("");
      await mine(INTERVAL);
      await treaty.connect(alice).proveCommitment("");
      await treaty.connect(alice).revokePledge("");
      const signedAgain = await blockOf(await treaty.connect(alice).signPeacePledge(""));

      const signature = await treaty.getSignature(alice.address);
      expect(signature.signed).to.be.true;
      expect(signature.signedAtBlock).to.equal(signedAgain);
      expect(signature.proofs).to.equal(0);
      expect(await treaty.totalSignatures()).to.equal(1);
    });
  });
});
