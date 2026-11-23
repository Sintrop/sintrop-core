const { expect } = require("chai");
const { ethers } = require("hardhat");

const Status = { None: 0, Valid: 1, Revoked: 2, Refused: 3 };

describe("CertificateRegistry", function () {
  let registry, issuer, other, alice, bob;

  beforeEach(async function () {
    [issuer, other, alice, bob] = await ethers.getSigners();
    registry = await (await ethers.getContractFactory("CertificateRegistry")).deploy();
  });

  async function course(name = "Agroforestry basics") {
    await registry.connect(issuer).setIssuer("Andre Ravagnani", "ipfs://issuer");
    await registry.connect(issuer).createCourse(name, "ipfs://course");
    return 1;
  }

  describe("#setIssuer", function () {
    it("registers and updates an issuer", async function () {
      await expect(registry.connect(issuer).setIssuer("Andre", "ipfs://a"))
        .to.emit(registry, "IssuerUpdated")
        .withArgs(issuer.address, "Andre", "ipfs://a");
      await registry.connect(issuer).setIssuer("Andre Ravagnani", "ipfs://b");
      const data = await registry.getIssuer(issuer.address);
      expect(data.name).to.equal("Andre Ravagnani");
      expect(data.metadataURI).to.equal("ipfs://b");
      expect(data.registered).to.be.true;
    });

    it("rejects an empty or too long name", async function () {
      await expect(registry.setIssuer("", "")).to.be.revertedWithCustomError(registry, "EmptyName");
      await expect(registry.setIssuer("a".repeat(201), "")).to.be.revertedWithCustomError(
        registry,
        "TextTooLong"
      );
    });
  });

  describe("courses", function () {
    it("only lets registered issuers create courses", async function () {
      await expect(registry.connect(other).createCourse("Course", "")).to.be.revertedWithCustomError(
        registry,
        "NotRegistered"
      );
    });

    it("creates a course with ids from 1 and lists it by issuer", async function () {
      await registry.connect(issuer).setIssuer("Andre", "");
      await expect(registry.connect(issuer).createCourse("Agroforestry", "ipfs://c"))
        .to.emit(registry, "CourseCreated")
        .withArgs(1, issuer.address, "Agroforestry", "ipfs://c");
      const data = await registry.getCourse(1);
      expect(data.issuer).to.equal(issuer.address);
      expect(data.name).to.equal("Agroforestry");
      expect(await registry.coursesCount()).to.equal(1);
      expect(await registry.getCoursesByIssuer(issuer.address)).to.deep.equal([1n]);
    });

    it("lets only the issuer update a course", async function () {
      const id = await course();
      await registry.connect(issuer).updateCourse(id, "Agroforestry 2", "ipfs://d");
      expect((await registry.getCourse(id)).name).to.equal("Agroforestry 2");
      await registry.connect(other).setIssuer("Other", "");
      await expect(registry.connect(other).updateCourse(id, "X", "")).to.be.revertedWithCustomError(
        registry,
        "NotCourseIssuer"
      );
    });

    it("reverts for a course that does not exist", async function () {
      await expect(registry.getCourse(0)).to.be.revertedWithCustomError(registry, "CourseNotFound");
      await expect(registry.getCourse(1)).to.be.revertedWithCustomError(registry, "CourseNotFound");
    });
  });

  describe("#issue", function () {
    it("issues a certificate and lists it by holder and course", async function () {
      const id = await course();
      await expect(registry.connect(issuer).issue(id, alice.address, "ipfs://grade"))
        .to.emit(registry, "CertificateIssued")
        .withArgs(1, id, alice.address, "ipfs://grade");

      const certificate = await registry.getCertificate(1);
      expect(certificate.courseId).to.equal(id);
      expect(certificate.holder).to.equal(alice.address);
      expect(certificate.status).to.equal(Status.Valid);
      expect(certificate.metadataURI).to.equal("ipfs://grade");
      expect(await registry.isValid(1)).to.be.true;
      expect(await registry.certificateOf(id, alice.address)).to.equal(1);
      expect(await registry.getCertificatesByHolder(alice.address)).to.deep.equal([1n]);
      expect(await registry.getCertificatesByCourse(id)).to.deep.equal([1n]);
      expect(await registry.certificatesCount()).to.equal(1);
    });

    it("only lets the issuer of the course issue", async function () {
      const id = await course();
      await expect(registry.connect(other).issue(id, alice.address, "")).to.be.revertedWithCustomError(
        registry,
        "NotCourseIssuer"
      );
    });

    it("rejects the zero address and a second certificate of the same course", async function () {
      const id = await course();
      await expect(registry.connect(issuer).issue(id, ethers.ZeroAddress, "")).to.be.revertedWithCustomError(
        registry,
        "InvalidHolder"
      );
      await registry.connect(issuer).issue(id, alice.address, "");
      await expect(registry.connect(issuer).issue(id, alice.address, ""))
        .to.be.revertedWithCustomError(registry, "AlreadyIssued")
        .withArgs(alice.address);
    });

    it("issues in batch, within the limit", async function () {
      const id = await course();
      await registry.connect(issuer).issueBatch(id, [alice.address, bob.address]);
      expect(await registry.getCertificatesByCourse(id)).to.deep.equal([1n, 2n]);
      expect(await registry.isValid(2)).to.be.true;

      const many = Array.from({ length: 101 }, () => ethers.Wallet.createRandom().address);
      await expect(registry.connect(issuer).issueBatch(id, many)).to.be.revertedWithCustomError(
        registry,
        "BatchTooLarge"
      );
    });

    it("reverts the whole batch when one holder already has the certificate", async function () {
      const id = await course();
      await registry.connect(issuer).issue(id, bob.address, "");
      await expect(registry.connect(issuer).issueBatch(id, [alice.address, bob.address]))
        .to.be.revertedWithCustomError(registry, "AlreadyIssued")
        .withArgs(bob.address);
      expect(await registry.certificatesCount()).to.equal(1);
    });
  });

  describe("#revoke", function () {
    it("lets the issuer revoke with a reason and issue again", async function () {
      const id = await course();
      await registry.connect(issuer).issue(id, alice.address, "");
      await expect(registry.connect(issuer).revoke(1, "Issued by mistake"))
        .to.emit(registry, "CertificateRevoked")
        .withArgs(1, "Issued by mistake");
      expect(await registry.isValid(1)).to.be.false;
      expect((await registry.getCertificate(1)).status).to.equal(Status.Revoked);

      await registry.connect(issuer).issue(id, alice.address, "");
      expect(await registry.certificateOf(id, alice.address)).to.equal(2);
      expect(await registry.getCertificatesByHolder(alice.address)).to.deep.equal([1n, 2n]);
    });

    it("only lets the issuer revoke, and only a valid certificate", async function () {
      const id = await course();
      await registry.connect(issuer).issue(id, alice.address, "");
      await expect(registry.connect(alice).revoke(1, "")).to.be.revertedWithCustomError(
        registry,
        "NotCourseIssuer"
      );
      await registry.connect(issuer).revoke(1, "");
      await expect(registry.connect(issuer).revoke(1, "")).to.be.revertedWithCustomError(registry, "NotValid");
      await expect(registry.connect(issuer).revoke(9, "")).to.be.revertedWithCustomError(
        registry,
        "CertificateNotFound"
      );
    });
  });

  describe("#refuse", function () {
    it("lets the holder refuse for good", async function () {
      const id = await course();
      await registry.connect(issuer).issue(id, alice.address, "");
      await expect(registry.connect(bob).refuse(1)).to.be.revertedWithCustomError(registry, "NotHolder");
      await expect(registry.connect(alice).refuse(1)).to.emit(registry, "CertificateRefused").withArgs(1);
      expect(await registry.isValid(1)).to.be.false;
      expect((await registry.getCertificate(1)).status).to.equal(Status.Refused);
      await expect(registry.connect(issuer).issue(id, alice.address, "")).to.be.revertedWithCustomError(
        registry,
        "AlreadyIssued"
      );
    });
  });

  it("reports unknown certificates as not valid", async function () {
    expect(await registry.isValid(0)).to.be.false;
    expect(await registry.isValid(1)).to.be.false;
  });
});
