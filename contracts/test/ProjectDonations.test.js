const { expect } = require("chai");
const { ethers } = require("hardhat");
const { mine } = require("@nomicfoundation/hardhat-network-helpers");

const Token = { SIN: 0, RC: 1 };
const INTERVAL = 200_000;
const SIN = (value) => ethers.parseEther(String(value));
const RC = (value) => ethers.parseEther(String(value));

describe("ProjectDonations", function () {
  let donations, rc, owner, alice, bob, other;

  beforeEach(async function () {
    [owner, alice, bob, other] = await ethers.getSigners();
    rc = await (await ethers.getContractFactory("MockRegenerationCredit")).deploy();
    donations = await (await ethers.getContractFactory("ProjectDonations")).deploy(rc.target);
    for (const donor of [alice, bob]) {
      await rc.transfer(donor.address, RC(1000));
      await rc.connect(donor).approve(donations.target, ethers.MaxUint256);
    }
  });

  async function createProject() {
    await donations.connect(owner).createProject("Spring recovery", "ipfs://project");
    return 1;
  }

  describe("projects", function () {
    it("creates a project with ids from 1, owned by the caller", async function () {
      await expect(donations.connect(owner).createProject("Spring recovery", "ipfs://project"))
        .to.emit(donations, "ProjectCreated")
        .withArgs(1, owner.address, "Spring recovery", "ipfs://project");
      const project = await donations.getProject(1);
      expect(project.owner).to.equal(owner.address);
      expect(project.reports).to.equal(0);
      expect(project.closed).to.be.false;
      expect(await donations.projectsCount()).to.equal(1);
      expect(await donations.getProjectsByOwner(owner.address)).to.deep.equal([1n]);
      expect(await donations.nextReportBlock(1)).to.equal(0);
    });

    it("lets only the owner update and close a project", async function () {
      const id = await createProject();
      await expect(donations.connect(alice).updateProject(id, "X", "")).to.be.revertedWithCustomError(
        donations,
        "NotOwner"
      );
      await donations.connect(owner).updateProject(id, "Spring recovery 2", "ipfs://v2");
      expect((await donations.getProject(id)).name).to.equal("Spring recovery 2");
      await expect(donations.connect(alice).closeProject(id)).to.be.revertedWithCustomError(donations, "NotOwner");
      await expect(donations.connect(owner).closeProject(id)).to.emit(donations, "ProjectClosed").withArgs(id);
      await expect(donations.connect(owner).closeProject(id)).to.be.revertedWithCustomError(
        donations,
        "ProjectIsClosed"
      );
    });

    it("rejects an empty name and unknown projects", async function () {
      await expect(donations.createProject("", "")).to.be.revertedWithCustomError(donations, "EmptyName");
      await expect(donations.getProject(1)).to.be.revertedWithCustomError(donations, "ProjectNotFound");
      await expect(donations.donateSin(1, "", { value: 1 })).to.be.revertedWithCustomError(
        donations,
        "ProjectNotFound"
      );
    });
  });

  describe("donations", function () {
    it("holds SIN and RC donations and gives one share per unit to the first donor", async function () {
      const id = await createProject();
      await expect(donations.connect(alice).donateSin(id, "Good luck", { value: SIN(10) }))
        .to.emit(donations, "Donated")
        .withArgs(id, alice.address, Token.SIN, SIN(10), SIN(10), "Good luck");
      await donations.connect(alice).donateRc(id, RC(100), "");

      expect(await ethers.provider.getBalance(donations.target)).to.equal(SIN(10));
      expect(await rc.balanceOf(donations.target)).to.equal(RC(100));
      expect((await donations.getPool(id, Token.SIN)).held).to.equal(SIN(10));
      expect(await donations.sharesOf(id, Token.RC, alice.address)).to.equal(RC(100));
      expect(await donations.balanceOf(id, Token.RC, alice.address)).to.equal(RC(100));
      expect(await donations.getProjectsByDonor(alice.address)).to.deep.equal([1n]);
    });

    it("rejects zero amounts, long messages and closed projects", async function () {
      const id = await createProject();
      await expect(donations.connect(alice).donateSin(id, "", { value: 0 })).to.be.revertedWithCustomError(
        donations,
        "ZeroAmount"
      );
      await expect(donations.connect(alice).donateRc(id, 0, "")).to.be.revertedWithCustomError(
        donations,
        "ZeroAmount"
      );
      await expect(
        donations.connect(alice).donateSin(id, "a".repeat(281), { value: 1 })
      ).to.be.revertedWithCustomError(donations, "TextTooLong");
      await donations.connect(owner).closeProject(id);
      await expect(donations.connect(alice).donateSin(id, "", { value: 1 })).to.be.revertedWithCustomError(
        donations,
        "ProjectIsClosed"
      );
    });

    it("refuses SIN sent without donating", async function () {
      await expect(alice.sendTransaction({ to: donations.target, value: 1 })).to.be.reverted;
    });

    it("ignores tokens sent directly to the contract", async function () {
      const id = await createProject();
      await donations.connect(alice).donateRc(id, RC(100), "");
      await rc.connect(bob).transfer(donations.target, RC(50));
      expect(await donations.balanceOf(id, Token.RC, alice.address)).to.equal(RC(100));
    });
  });

  describe("reports", function () {
    it("releases 25% of each token to the owner on each report", async function () {
      const id = await createProject();
      await donations.connect(alice).donateSin(id, "", { value: SIN(100) });
      await donations.connect(alice).donateRc(id, RC(400), "");

      const rcBefore = await rc.balanceOf(owner.address);
      const tx = donations.connect(owner).publishReport(id, "ipfs://report-1");
      await expect(tx)
        .to.emit(donations, "ReportPublished")
        .withArgs(id, 0, "ipfs://report-1", SIN(25), RC(100));
      await expect(tx).to.changeEtherBalances([owner, donations], [SIN(25), -SIN(25)]);
      expect((await rc.balanceOf(owner.address)) - rcBefore).to.equal(RC(100));

      const pool = await donations.getPool(id, Token.SIN);
      expect(pool.held).to.equal(SIN(75));
      expect(pool.released).to.equal(SIN(25));
      const list = await donations.getReports(id);
      expect(list.length).to.equal(1);
      expect(list[0].metadataURI).to.equal("ipfs://report-1");
      expect(list[0].releasedRc).to.equal(RC(100));
    });

    it("waits the interval between reports, the first one being free", async function () {
      const id = await createProject();
      await donations.connect(alice).donateSin(id, "", { value: SIN(100) });
      const first = (await (await donations.connect(owner).publishReport(id, "ipfs://1")).wait()).blockNumber;
      expect(await donations.nextReportBlock(id)).to.equal(first + INTERVAL);

      await mine(INTERVAL - 2);
      await expect(donations.connect(owner).publishReport(id, "ipfs://2"))
        .to.be.revertedWithCustomError(donations, "ReportTooSoon")
        .withArgs(first + INTERVAL);
      await donations.connect(owner).publishReport(id, "ipfs://2");
      // 100 -> 75 -> 56.25
      expect((await donations.getPool(id, Token.SIN)).held).to.equal(SIN("56.25"));
      expect((await donations.getProject(id)).reports).to.equal(2);
    });

    it("lets only the owner report, always with a report link", async function () {
      const id = await createProject();
      await expect(donations.connect(alice).publishReport(id, "ipfs://x")).to.be.revertedWithCustomError(
        donations,
        "NotOwner"
      );
      await expect(donations.connect(owner).publishReport(id, "")).to.be.revertedWithCustomError(
        donations,
        "EmptyMetadata"
      );
    });

    it("still releases after the project is closed", async function () {
      const id = await createProject();
      await donations.connect(alice).donateSin(id, "", { value: SIN(100) });
      await donations.connect(owner).closeProject(id);
      await expect(donations.connect(owner).publishReport(id, "ipfs://1")).to.changeEtherBalance(owner, SIN(25));
    });
  });

  describe("#withdraw", function () {
    it("gives back the part not released yet", async function () {
      const id = await createProject();
      await donations.connect(alice).donateSin(id, "", { value: SIN(100) });
      await donations.connect(owner).publishReport(id, "ipfs://1");
      expect(await donations.balanceOf(id, Token.SIN, alice.address)).to.equal(SIN(75));

      const tx = donations.connect(alice).withdraw(id, Token.SIN, SIN(100));
      await expect(tx).to.emit(donations, "Withdrawn").withArgs(id, alice.address, Token.SIN, SIN(75), SIN(100));
      await expect(tx).to.changeEtherBalances([alice, donations], [SIN(75), -SIN(75)]);
      const pool = await donations.getPool(id, Token.SIN);
      expect(pool.held).to.equal(0);
      expect(pool.totalShares).to.equal(0);
      expect(pool.withdrawn).to.equal(SIN(75));
    });

    it("shares each release among the donors present at that moment", async function () {
      const id = await createProject();
      await donations.connect(alice).donateRc(id, RC(100), "");
      await donations.connect(owner).publishReport(id, "ipfs://1"); // alice: 100 -> 75
      await donations.connect(bob).donateRc(id, RC(75), ""); // bob joins after the release

      expect(await donations.balanceOf(id, Token.RC, alice.address)).to.equal(RC(75));
      expect(await donations.balanceOf(id, Token.RC, bob.address)).to.equal(RC(75));

      await mine(INTERVAL);
      await donations.connect(owner).publishReport(id, "ipfs://2"); // 150 -> 112.5, half each
      expect(await donations.balanceOf(id, Token.RC, alice.address)).to.equal(RC("56.25"));
      expect(await donations.balanceOf(id, Token.RC, bob.address)).to.equal(RC("56.25"));

      const before = await rc.balanceOf(bob.address);
      await donations.connect(bob).withdraw(id, Token.RC, await donations.sharesOf(id, Token.RC, bob.address));
      expect((await rc.balanceOf(bob.address)) - before).to.equal(RC("56.25"));
      expect(await donations.balanceOf(id, Token.RC, alice.address)).to.equal(RC("56.25"));
    });

    it("allows partial withdrawals and rejects more than the shares owned", async function () {
      const id = await createProject();
      await donations.connect(alice).donateSin(id, "", { value: SIN(10) });
      await donations.connect(alice).withdraw(id, Token.SIN, SIN(4));
      expect(await donations.sharesOf(id, Token.SIN, alice.address)).to.equal(SIN(6));
      await expect(donations.connect(alice).withdraw(id, Token.SIN, SIN(7))).to.be.revertedWithCustomError(
        donations,
        "NotEnoughShares"
      );
      await expect(donations.connect(bob).withdraw(id, Token.SIN, 1)).to.be.revertedWithCustomError(
        donations,
        "NotEnoughShares"
      );
      await expect(donations.connect(alice).withdraw(id, Token.SIN, 0)).to.be.revertedWithCustomError(
        donations,
        "ZeroAmount"
      );
    });

    it("keeps working after a closed project", async function () {
      const id = await createProject();
      await donations.connect(alice).donateSin(id, "", { value: SIN(10) });
      await donations.connect(owner).closeProject(id);
      await expect(donations.connect(alice).withdraw(id, Token.SIN, SIN(10))).to.changeEtherBalance(alice, SIN(10));
    });

    it("starts again at one share per unit after every donor left", async function () {
      const id = await createProject();
      await donations.connect(alice).donateSin(id, "", { value: SIN(10) });
      await donations.connect(owner).publishReport(id, "ipfs://1");
      await donations.connect(alice).withdraw(id, Token.SIN, SIN(10));
      await donations.connect(bob).donateSin(id, "", { value: SIN(5) });
      expect(await donations.sharesOf(id, Token.SIN, bob.address)).to.equal(SIN(5));
      expect(await donations.balanceOf(id, Token.SIN, bob.address)).to.equal(SIN(5));
    });
  });

  it("requires the RC token address", async function () {
    const factory = await ethers.getContractFactory("ProjectDonations");
    await expect(factory.deploy(ethers.ZeroAddress)).to.be.revertedWithCustomError(factory, "InvalidToken");
  });
});
