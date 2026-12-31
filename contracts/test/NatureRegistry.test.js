const { expect } = require("chai");
const { ethers } = require("hardhat");

const Kind = { SeedTree: 0, Spring: 1 };
// -22.123456, -47.654321
const LAT = -22123456;
const LON = -47654321;

describe("NatureRegistry", function () {
  let registry, alice, bob, carol;

  beforeEach(async function () {
    [alice, bob, carol] = await ethers.getSigners();
    registry = await (await ethers.getContractFactory("NatureRegistry")).deploy();
  });

  async function registerTree() {
    await registry
      .connect(alice)
      .register(Kind.SeedTree, LAT, LON, "Jatobá (Hymenaea courbaril)", "ipfs://tree");
    return 1;
  }

  describe("#register", function () {
    it("registers a place with ids from 1 and lists it by kind and registrant", async function () {
      const tx = await registry
        .connect(alice)
        .register(Kind.SeedTree, LAT, LON, "Jatobá (Hymenaea courbaril)", "ipfs://tree");
      const block = (await tx.wait()).blockNumber;
      await expect(tx)
        .to.emit(registry, "PlaceRegistered")
        .withArgs(1, alice.address, Kind.SeedTree, LAT, LON, "Jatobá (Hymenaea courbaril)", "ipfs://tree");

      const place = await registry.getPlace(1);
      expect(place.registrant).to.equal(alice.address);
      expect(place.kind).to.equal(Kind.SeedTree);
      expect(place.latitude).to.equal(LAT);
      expect(place.longitude).to.equal(LON);
      expect(place.registeredAtBlock).to.equal(block);
      expect(place.active).to.be.true;
      expect(place.confirmations).to.equal(0);
      expect(await registry.placesCount()).to.equal(1);
      expect(await registry.getPlacesByKind(Kind.SeedTree)).to.deep.equal([1n]);
      expect(await registry.getPlacesByKind(Kind.Spring)).to.deep.equal([]);
      expect(await registry.getPlacesByRegistrant(alice.address)).to.deep.equal([1n]);
    });

    it("accepts the limits of the coordinates and rejects values beyond them", async function () {
      await registry.register(Kind.Spring, 90000000, -180000000, "Pole", "");
      await expect(registry.register(Kind.Spring, 90000001, 0, "x", "")).to.be.revertedWithCustomError(
        registry,
        "InvalidCoordinates"
      );
      await expect(registry.register(Kind.Spring, 0, -180000001, "x", "")).to.be.revertedWithCustomError(
        registry,
        "InvalidCoordinates"
      );
    });

    it("rejects an empty or too long name", async function () {
      await expect(registry.register(Kind.Spring, 0, 0, "", "")).to.be.revertedWithCustomError(
        registry,
        "EmptyName"
      );
      await expect(registry.register(Kind.Spring, 0, 0, "a".repeat(201), "")).to.be.revertedWithCustomError(
        registry,
        "TextTooLong"
      );
    });

    it("rejects an unknown kind", async function () {
      await expect(registry.register(2, 0, 0, "x", "")).to.be.reverted;
    });
  });

  describe("registrant actions", function () {
    it("lets only the registrant update a place", async function () {
      const id = await registerTree();
      await expect(registry.connect(alice).update(id, "Jatobá", "ipfs://new"))
        .to.emit(registry, "PlaceUpdated")
        .withArgs(id, "Jatobá", "ipfs://new");
      expect((await registry.getPlace(id)).metadataURI).to.equal("ipfs://new");
      await expect(registry.connect(bob).update(id, "x", "")).to.be.revertedWithCustomError(
        registry,
        "NotRegistrant"
      );
    });

    it("marks a place inactive and active again, keeping the record", async function () {
      const id = await registerTree();
      await expect(registry.connect(alice).setActive(id, false, "Cut down in the storm"))
        .to.emit(registry, "PlaceStatusChanged")
        .withArgs(id, false, "Cut down in the storm");
      expect((await registry.getPlace(id)).active).to.be.false;
      await expect(registry.connect(alice).setActive(id, false, "")).to.be.revertedWithCustomError(
        registry,
        "SameStatus"
      );
      await registry.connect(alice).setActive(id, true, "Sprouted again");
      expect((await registry.getPlace(id)).active).to.be.true;
      await expect(registry.connect(bob).setActive(id, false, "")).to.be.revertedWithCustomError(
        registry,
        "NotRegistrant"
      );
    });
  });

  describe("#confirm", function () {
    it("counts one confirmation per address, never the registrant", async function () {
      const id = await registerTree();
      await expect(registry.connect(alice).confirm(id)).to.be.revertedWithCustomError(registry, "OwnPlace");
      await expect(registry.connect(bob).confirm(id)).to.emit(registry, "PlaceConfirmed").withArgs(id, bob.address);
      await expect(registry.connect(bob).confirm(id)).to.be.revertedWithCustomError(
        registry,
        "AlreadyConfirmed"
      );
      await registry.connect(carol).confirm(id);
      expect((await registry.getPlace(id)).confirmations).to.equal(2);
      expect(await registry.hasConfirmed(id, bob.address)).to.be.true;
      expect(await registry.hasConfirmed(id, alice.address)).to.be.false;
    });
  });

  describe("#addObservation", function () {
    it("lets anyone add observations, kept in order", async function () {
      const id = await registerTree();
      await expect(registry.connect(bob).addObservation(id, "ipfs://flowering"))
        .to.emit(registry, "ObservationAdded")
        .withArgs(id, bob.address, "ipfs://flowering");
      await registry.connect(alice).addObservation(id, "ipfs://fruits");

      const list = await registry.getObservations(id);
      expect(list.length).to.equal(2);
      expect(list[0].author).to.equal(bob.address);
      expect(list[0].metadataURI).to.equal("ipfs://flowering");
      expect(list[1].author).to.equal(alice.address);
    });

    it("rejects an empty observation", async function () {
      const id = await registerTree();
      await expect(registry.connect(bob).addObservation(id, "")).to.be.revertedWithCustomError(
        registry,
        "EmptyMetadata"
      );
    });
  });

  it("reverts for places that do not exist", async function () {
    await expect(registry.getPlace(0)).to.be.revertedWithCustomError(registry, "PlaceNotFound");
    await expect(registry.getPlace(1)).to.be.revertedWithCustomError(registry, "PlaceNotFound");
    await expect(registry.confirm(1)).to.be.revertedWithCustomError(registry, "PlaceNotFound");
    await expect(registry.getObservations(1)).to.be.revertedWithCustomError(registry, "PlaceNotFound");
  });
});
