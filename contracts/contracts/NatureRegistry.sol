// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title NatureRegistry
 * @notice Public, community-kept registry of seed trees (mother trees for seed collection) and
 * springs. Anyone can register a place, confirm places registered by others and add observations
 * such as flowering, fruiting, water flow or photos of each season.
 * @dev Coordinates are public and permanent: apps should round them (for example to 3 decimal
 * places, about 110 m) unless the registrant wants the exact point, mainly for springs on private
 * land. Photos and longer descriptions live in IPFS JSON files referenced by `metadataURI`.
 */
contract NatureRegistry {
  // --- Constants ---

  /// @notice Maximum length, in bytes, of names and reasons.
  uint256 public constant MAX_TEXT_LENGTH = 200;

  /// @dev Coordinates are stored in millionths of a degree.
  int32 private constant MAX_LATITUDE = 90_000_000;
  int32 private constant MAX_LONGITUDE = 180_000_000;

  // --- Data ---

  enum Kind {
    SeedTree,
    Spring
  }

  struct Place {
    address registrant;
    Kind kind;
    /// @dev millionths of a degree
    int32 latitude;
    /// @dev millionths of a degree
    int32 longitude;
    uint64 registeredAtBlock;
    uint32 confirmations;
    bool active;
    /// @dev species of the tree or name of the spring
    string name;
    /// @dev IPFS link to a JSON with photos, description, access...
    string metadataURI;
  }

  struct Observation {
    address author;
    uint64 blockNumber;
    /// @dev IPFS link to a JSON with the observation (text, photos, date)
    string metadataURI;
  }

  /// @dev Place ids start at 1.
  Place[] private places;
  mapping(uint256 => Observation[]) private observations;
  mapping(uint256 => mapping(address => bool)) public hasConfirmed;
  mapping(address => uint256[]) private placesByRegistrant;
  mapping(Kind => uint256[]) private placesByKind;

  // --- Events ---

  event PlaceRegistered(
    uint256 indexed placeId,
    address indexed registrant,
    Kind kind,
    int32 latitude,
    int32 longitude,
    string name,
    string metadataURI
  );
  event PlaceUpdated(uint256 indexed placeId, string name, string metadataURI);
  event PlaceStatusChanged(uint256 indexed placeId, bool active, string reason);
  event PlaceConfirmed(uint256 indexed placeId, address indexed confirmer);
  event ObservationAdded(uint256 indexed placeId, address indexed author, string metadataURI);

  // --- Errors ---

  error PlaceNotFound();
  error NotRegistrant();
  error InvalidCoordinates();
  error EmptyName();
  error TextTooLong();
  error EmptyMetadata();
  error OwnPlace();
  error AlreadyConfirmed();
  error SameStatus();

  constructor() {
    // index 0 is never used, so a zero id always means "none"
    places.push();
  }

  // --- Places ---

  /**
   * @notice Registers a seed tree or a spring.
   * @param latitude In millionths of a degree (-23.550520 is -23550520).
   * @param longitude In millionths of a degree.
   */
  function register(
    Kind kind,
    int32 latitude,
    int32 longitude,
    string calldata name,
    string calldata metadataURI
  ) external returns (uint256 placeId) {
    if (
      latitude < -MAX_LATITUDE ||
      latitude > MAX_LATITUDE ||
      longitude < -MAX_LONGITUDE ||
      longitude > MAX_LONGITUDE
    ) revert InvalidCoordinates();
    _checkName(name);

    placeId = places.length;
    places.push(
      Place({
        registrant: msg.sender,
        kind: kind,
        latitude: latitude,
        longitude: longitude,
        registeredAtBlock: uint64(block.number),
        confirmations: 0,
        active: true,
        name: name,
        metadataURI: metadataURI
      })
    );
    placesByRegistrant[msg.sender].push(placeId);
    placesByKind[kind].push(placeId);
    emit PlaceRegistered(placeId, msg.sender, kind, latitude, longitude, name, metadataURI);
  }

  /// @notice Updates the name and metadata of a place registered by the caller.
  function update(uint256 placeId, string calldata name, string calldata metadataURI) external {
    Place storage place = _ownPlace(placeId);
    _checkName(name);
    place.name = name;
    place.metadataURI = metadataURI;
    emit PlaceUpdated(placeId, name, metadataURI);
  }

  /**
   * @notice Marks a place registered by the caller as inactive (a tree that was cut down, a spring
   * that dried up) or active again. The record is kept.
   */
  function setActive(uint256 placeId, bool active, string calldata reason) external {
    Place storage place = _ownPlace(placeId);
    if (bytes(reason).length > MAX_TEXT_LENGTH) revert TextTooLong();
    if (place.active == active) revert SameStatus();
    place.active = active;
    emit PlaceStatusChanged(placeId, active, reason);
  }

  /// @notice Confirms that a place registered by someone else exists as described.
  function confirm(uint256 placeId) external {
    Place storage place = _place(placeId);
    if (place.registrant == msg.sender) revert OwnPlace();
    if (hasConfirmed[placeId][msg.sender]) revert AlreadyConfirmed();
    hasConfirmed[placeId][msg.sender] = true;
    place.confirmations++;
    emit PlaceConfirmed(placeId, msg.sender);
  }

  /// @notice Adds an observation to a place: anyone can contribute.
  function addObservation(uint256 placeId, string calldata metadataURI) external {
    _place(placeId);
    if (bytes(metadataURI).length == 0) revert EmptyMetadata();
    observations[placeId].push(
      Observation({ author: msg.sender, blockNumber: uint64(block.number), metadataURI: metadataURI })
    );
    emit ObservationAdded(placeId, msg.sender, metadataURI);
  }

  // --- Views ---

  function getPlace(uint256 placeId) external view returns (Place memory) {
    return _place(placeId);
  }

  function placesCount() external view returns (uint256) {
    return places.length - 1;
  }

  function getPlacesByKind(Kind kind) external view returns (uint256[] memory) {
    return placesByKind[kind];
  }

  function getPlacesByRegistrant(address registrant) external view returns (uint256[] memory) {
    return placesByRegistrant[registrant];
  }

  function getObservations(uint256 placeId) external view returns (Observation[] memory) {
    _place(placeId);
    return observations[placeId];
  }

  // --- Internal ---

  function _place(uint256 placeId) private view returns (Place storage) {
    if (placeId == 0 || placeId >= places.length) revert PlaceNotFound();
    return places[placeId];
  }

  function _ownPlace(uint256 placeId) private view returns (Place storage place) {
    place = _place(placeId);
    if (place.registrant != msg.sender) revert NotRegistrant();
  }

  function _checkName(string calldata name) private pure {
    if (bytes(name).length == 0) revert EmptyName();
    if (bytes(name).length > MAX_TEXT_LENGTH) revert TextTooLong();
  }
}
