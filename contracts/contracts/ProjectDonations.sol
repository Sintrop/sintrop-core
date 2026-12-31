// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title ProjectDonations
 * @notice Donations to socio-environmental projects, released as the project reports its work.
 * @dev Anyone can create a project. Donations in SIN or RC stay in the contract, with no one in
 * custody of them, and each report published by the project releases RELEASE_PERCENT of what is
 * still held, at most once every MIN_REPORT_INTERVAL blocks. Donors can take back, at any time,
 * their part of what was not released yet.
 *
 * Each donor holds shares of the amount held for a project, per token: a release lowers the value
 * of every share alike, so it is borne by everyone who had donated at that moment, in proportion
 * to their donations. Amounts are tracked by the contract itself, so tokens sent to it directly
 * change nothing.
 */
contract ProjectDonations is ReentrancyGuard {
  using SafeERC20 for IERC20;

  // --- Constants ---

  /// @notice Part of the amount held released by each report, in percent.
  uint256 public constant RELEASE_PERCENT = 25;

  /// @notice Minimum number of blocks between two reports of a project (about 30 days).
  uint256 public constant MIN_REPORT_INTERVAL = 200_000;

  /// @notice Maximum length, in bytes, of names and messages.
  uint256 public constant MAX_TEXT_LENGTH = 280;

  // --- Data ---

  enum Token {
    SIN,
    RC
  }

  struct Project {
    address owner;
    string name;
    /// @dev IPFS link to a JSON with the description, goals, location, photos...
    string metadataURI;
    uint64 createdAtBlock;
    uint64 lastReportBlock;
    uint32 reports;
    bool closed;
  }

  struct Report {
    uint64 blockNumber;
    /// @dev IPFS link to a JSON with what was done, expenses, photos...
    string metadataURI;
    uint256 releasedSin;
    uint256 releasedRc;
  }

  /// @dev Amount held for a project in one token and the donor shares over it.
  struct Pool {
    uint256 held;
    uint256 totalShares;
    uint256 donated;
    uint256 released;
    uint256 withdrawn;
  }

  /// @notice Regeneration Credit token.
  IERC20 public immutable rcToken;

  /// @dev Project ids start at 1.
  Project[] private projects;
  mapping(uint256 => Report[]) private reports;
  mapping(uint256 => mapping(Token => Pool)) private pools;
  mapping(uint256 => mapping(Token => mapping(address => uint256))) private shares;

  mapping(address => uint256[]) private projectsByOwner;
  mapping(address => uint256[]) private projectsByDonor;
  mapping(uint256 => mapping(address => bool)) private isDonor;

  // --- Events ---

  event ProjectCreated(uint256 indexed projectId, address indexed owner, string name, string metadataURI);
  event ProjectUpdated(uint256 indexed projectId, string name, string metadataURI);
  event ProjectClosed(uint256 indexed projectId);
  event Donated(
    uint256 indexed projectId,
    address indexed donor,
    Token token,
    uint256 amount,
    uint256 shares,
    string message
  );
  event Withdrawn(uint256 indexed projectId, address indexed donor, Token token, uint256 amount, uint256 shares);
  event ReportPublished(
    uint256 indexed projectId,
    uint256 indexed reportIndex,
    string metadataURI,
    uint256 releasedSin,
    uint256 releasedRc
  );

  // --- Errors ---

  error ProjectNotFound();
  error NotOwner();
  error ProjectIsClosed();
  error EmptyName();
  error TextTooLong();
  error EmptyMetadata();
  error ZeroAmount();
  error ReportTooSoon(uint256 nextReportBlock);
  error NotEnoughShares();
  error InvalidToken();

  constructor(address rcToken_) {
    if (rcToken_ == address(0)) revert InvalidToken();
    rcToken = IERC20(rcToken_);
    // index 0 is never used, so a zero id always means "none"
    projects.push();
  }

  // --- Projects ---

  /// @notice Creates a project. The caller is its owner and receives the released donations.
  function createProject(string calldata name, string calldata metadataURI) external returns (uint256 projectId) {
    _checkName(name);
    projectId = projects.length;
    projects.push(
      Project({
        owner: msg.sender,
        name: name,
        metadataURI: metadataURI,
        createdAtBlock: uint64(block.number),
        lastReportBlock: 0,
        reports: 0,
        closed: false
      })
    );
    projectsByOwner[msg.sender].push(projectId);
    emit ProjectCreated(projectId, msg.sender, name, metadataURI);
  }

  function updateProject(uint256 projectId, string calldata name, string calldata metadataURI) external {
    Project storage project = _ownProject(projectId);
    _checkName(name);
    project.name = name;
    project.metadataURI = metadataURI;
    emit ProjectUpdated(projectId, name, metadataURI);
  }

  /**
   * @notice Stops new donations to a project of the caller, for good. Reports still release what
   * is held and donors can still take back their part.
   */
  function closeProject(uint256 projectId) external {
    Project storage project = _ownProject(projectId);
    if (project.closed) revert ProjectIsClosed();
    project.closed = true;
    emit ProjectClosed(projectId);
  }

  // --- Donations ---

  /// @notice Donates the SIN sent with the call to a project.
  function donateSin(uint256 projectId, string calldata message) external payable nonReentrant {
    _donate(projectId, Token.SIN, msg.value, message);
  }

  /// @notice Donates `amount` RC to a project. The contract must be approved to move it first.
  function donateRc(uint256 projectId, uint256 amount, string calldata message) external nonReentrant {
    _donate(projectId, Token.RC, amount, message);
    rcToken.safeTransferFrom(msg.sender, address(this), amount);
  }

  /**
   * @notice Takes back `sharesAmount` of your shares in a project, receiving their part of what
   * was not released yet.
   */
  function withdraw(uint256 projectId, Token token, uint256 sharesAmount) external nonReentrant {
    _project(projectId);
    if (sharesAmount == 0) revert ZeroAmount();
    uint256 owned = shares[projectId][token][msg.sender];
    if (sharesAmount > owned) revert NotEnoughShares();

    Pool storage pool = pools[projectId][token];
    uint256 amount = (sharesAmount * pool.held) / pool.totalShares;
    shares[projectId][token][msg.sender] = owned - sharesAmount;
    pool.totalShares -= sharesAmount;
    pool.held -= amount;
    pool.withdrawn += amount;

    emit Withdrawn(projectId, msg.sender, token, amount, sharesAmount);
    _send(token, msg.sender, amount);
  }

  // --- Reports ---

  /**
   * @notice Publishes a report of a project of the caller and releases RELEASE_PERCENT of the SIN
   * and of the RC held for it. The first report can be published at any time; the next ones wait
   * MIN_REPORT_INTERVAL blocks from the previous one.
   */
  function publishReport(uint256 projectId, string calldata metadataURI) external nonReentrant {
    Project storage project = _ownProject(projectId);
    if (bytes(metadataURI).length == 0) revert EmptyMetadata();
    if (project.reports > 0) {
      uint256 next = uint256(project.lastReportBlock) + MIN_REPORT_INTERVAL;
      if (block.number < next) revert ReportTooSoon(next);
    }

    uint256 releasedSin = _release(projectId, Token.SIN);
    uint256 releasedRc = _release(projectId, Token.RC);
    project.lastReportBlock = uint64(block.number);
    project.reports++;
    reports[projectId].push(
      Report({
        blockNumber: uint64(block.number),
        metadataURI: metadataURI,
        releasedSin: releasedSin,
        releasedRc: releasedRc
      })
    );

    emit ReportPublished(projectId, reports[projectId].length - 1, metadataURI, releasedSin, releasedRc);
    _send(Token.SIN, project.owner, releasedSin);
    _send(Token.RC, project.owner, releasedRc);
  }

  // --- Views ---

  function getProject(uint256 projectId) external view returns (Project memory) {
    return _project(projectId);
  }

  function projectsCount() external view returns (uint256) {
    return projects.length - 1;
  }

  function getReports(uint256 projectId) external view returns (Report[] memory) {
    _project(projectId);
    return reports[projectId];
  }

  /// @notice Amounts of a project in one token: held now, donated, released and taken back.
  function getPool(uint256 projectId, Token token) external view returns (Pool memory) {
    return pools[projectId][token];
  }

  function sharesOf(uint256 projectId, Token token, address donor) external view returns (uint256) {
    return shares[projectId][token][donor];
  }

  /// @notice Amount `donor` would receive now by taking back all their shares in one token.
  function balanceOf(uint256 projectId, Token token, address donor) external view returns (uint256) {
    Pool storage pool = pools[projectId][token];
    if (pool.totalShares == 0) return 0;
    return (shares[projectId][token][donor] * pool.held) / pool.totalShares;
  }

  /// @notice First block in which the project can publish a report (0 when it can already).
  function nextReportBlock(uint256 projectId) external view returns (uint256) {
    Project storage project = _project(projectId);
    if (project.reports == 0) return 0;
    return uint256(project.lastReportBlock) + MIN_REPORT_INTERVAL;
  }

  function getProjectsByOwner(address owner) external view returns (uint256[] memory) {
    return projectsByOwner[owner];
  }

  function getProjectsByDonor(address donor) external view returns (uint256[] memory) {
    return projectsByDonor[donor];
  }

  // --- Internal ---

  function _donate(uint256 projectId, Token token, uint256 amount, string calldata message) private {
    Project storage project = _project(projectId);
    if (project.closed) revert ProjectIsClosed();
    if (amount == 0) revert ZeroAmount();
    if (bytes(message).length > MAX_TEXT_LENGTH) revert TextTooLong();

    Pool storage pool = pools[projectId][token];
    // the first donation, or one after every donor left, sets one share per unit
    uint256 newShares = pool.totalShares == 0 ? amount : (amount * pool.totalShares) / pool.held;
    if (newShares == 0) revert ZeroAmount();
    pool.held += amount;
    pool.totalShares += newShares;
    pool.donated += amount;
    shares[projectId][token][msg.sender] += newShares;

    if (!isDonor[projectId][msg.sender]) {
      isDonor[projectId][msg.sender] = true;
      projectsByDonor[msg.sender].push(projectId);
    }
    emit Donated(projectId, msg.sender, token, amount, newShares, message);
  }

  function _release(uint256 projectId, Token token) private returns (uint256 amount) {
    Pool storage pool = pools[projectId][token];
    amount = (pool.held * RELEASE_PERCENT) / 100;
    pool.held -= amount;
    pool.released += amount;
  }

  function _send(Token token, address to, uint256 amount) private {
    if (amount == 0) return;
    if (token == Token.RC) {
      rcToken.safeTransfer(to, amount);
    } else {
      (bool ok, ) = payable(to).call{ value: amount }("");
      require(ok, "SIN transfer failed");
    }
  }

  function _project(uint256 projectId) private view returns (Project storage) {
    if (projectId == 0 || projectId >= projects.length) revert ProjectNotFound();
    return projects[projectId];
  }

  function _ownProject(uint256 projectId) private view returns (Project storage project) {
    project = _project(projectId);
    if (project.owner != msg.sender) revert NotOwner();
  }

  function _checkName(string calldata name) private pure {
    if (bytes(name).length == 0) revert EmptyName();
    if (bytes(name).length > MAX_TEXT_LENGTH) revert TextTooLong();
  }
}
