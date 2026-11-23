// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title CertificateRegistry
 * @notice Public certificates of courses, workshops and other learning, issued on the Sintrop network.
 * @dev Anyone can issue certificates: a certificate is as trustworthy as the address that issued
 * it, so each website or app shows the certificates of the issuers it trusts. Issuers create
 * courses and issue certificates of a course to one or many addresses. Certificates cannot be
 * transferred. The issuer can revoke a certificate and its holder can refuse it.
 * All lists (by holder, by issuer and by course) are kept on-chain, so no indexer is needed.
 */
contract CertificateRegistry {
  // --- Constants ---

  /// @notice Maximum number of certificates issued in one transaction.
  uint256 public constant MAX_BATCH = 100;

  /// @notice Maximum length, in bytes, of names and reasons.
  uint256 public constant MAX_TEXT_LENGTH = 200;

  // --- Data ---

  struct Issuer {
    string name;
    /// @dev IPFS link to a JSON with the description, website, logo...
    string metadataURI;
    bool registered;
  }

  struct Course {
    address issuer;
    string name;
    /// @dev IPFS link to a JSON with the description, workload, syllabus...
    string metadataURI;
    uint64 createdAtBlock;
  }

  enum Status {
    None,
    Valid,
    Revoked,
    Refused
  }

  struct Certificate {
    uint256 courseId;
    address holder;
    uint64 issuedAtBlock;
    Status status;
    /// @dev Optional IPFS link with data of this certificate (completion date, grade, hours...).
    string metadataURI;
  }

  mapping(address => Issuer) private issuers;
  /// @dev Course ids start at 1.
  Course[] private courses;
  /// @dev Certificate ids start at 1.
  Certificate[] private certificates;

  mapping(address => uint256[]) private coursesByIssuer;
  mapping(uint256 => uint256[]) private certificatesByCourse;
  mapping(address => uint256[]) private certificatesByHolder;
  /// @dev Latest certificate of a course issued to a holder (one valid per course and holder).
  mapping(uint256 => mapping(address => uint256)) public certificateOf;

  // --- Events ---

  event IssuerUpdated(address indexed issuer, string name, string metadataURI);
  event CourseCreated(uint256 indexed courseId, address indexed issuer, string name, string metadataURI);
  event CourseUpdated(uint256 indexed courseId, string name, string metadataURI);
  event CertificateIssued(
    uint256 indexed certificateId,
    uint256 indexed courseId,
    address indexed holder,
    string metadataURI
  );
  event CertificateRevoked(uint256 indexed certificateId, string reason);
  event CertificateRefused(uint256 indexed certificateId);

  // --- Errors ---

  error NotRegistered();
  error NotCourseIssuer();
  error CourseNotFound();
  error CertificateNotFound();
  error AlreadyIssued(address holder);
  error InvalidHolder();
  error NotValid();
  error NotHolder();
  error EmptyName();
  error TextTooLong();
  error BatchTooLarge();

  constructor() {
    // index 0 is never used, so a zero id always means "none"
    courses.push();
    certificates.push();
  }

  // --- Issuers ---

  /// @notice Registers the caller as an issuer, or updates its name and metadata.
  function setIssuer(string calldata name, string calldata metadataURI) external {
    _checkName(name);
    issuers[msg.sender] = Issuer({ name: name, metadataURI: metadataURI, registered: true });
    emit IssuerUpdated(msg.sender, name, metadataURI);
  }

  function getIssuer(address issuer) external view returns (Issuer memory) {
    return issuers[issuer];
  }

  // --- Courses ---

  /// @notice Creates a course of the caller, who must be a registered issuer.
  function createCourse(string calldata name, string calldata metadataURI) external returns (uint256 courseId) {
    if (!issuers[msg.sender].registered) revert NotRegistered();
    _checkName(name);
    courseId = courses.length;
    courses.push(
      Course({
        issuer: msg.sender,
        name: name,
        metadataURI: metadataURI,
        createdAtBlock: uint64(block.number)
      })
    );
    coursesByIssuer[msg.sender].push(courseId);
    emit CourseCreated(courseId, msg.sender, name, metadataURI);
  }

  /// @notice Updates the name and metadata of a course of the caller.
  function updateCourse(uint256 courseId, string calldata name, string calldata metadataURI) external {
    Course storage course = _ownCourse(courseId);
    _checkName(name);
    course.name = name;
    course.metadataURI = metadataURI;
    emit CourseUpdated(courseId, name, metadataURI);
  }

  function getCourse(uint256 courseId) external view returns (Course memory) {
    if (courseId == 0 || courseId >= courses.length) revert CourseNotFound();
    return courses[courseId];
  }

  function coursesCount() external view returns (uint256) {
    return courses.length - 1;
  }

  function getCoursesByIssuer(address issuer) external view returns (uint256[] memory) {
    return coursesByIssuer[issuer];
  }

  // --- Certificates ---

  /// @notice Issues a certificate of a course of the caller to `holder`.
  function issue(
    uint256 courseId,
    address holder,
    string calldata metadataURI
  ) external returns (uint256 certificateId) {
    _ownCourse(courseId);
    return _issue(courseId, holder, metadataURI);
  }

  /// @notice Issues certificates of a course of the caller to several holders, without metadata.
  function issueBatch(uint256 courseId, address[] calldata holders) external {
    if (holders.length > MAX_BATCH) revert BatchTooLarge();
    _ownCourse(courseId);
    for (uint256 i = 0; i < holders.length; i++) {
      _issue(courseId, holders[i], "");
    }
  }

  /// @notice Revokes a valid certificate issued by the caller.
  function revoke(uint256 certificateId, string calldata reason) external {
    if (bytes(reason).length > MAX_TEXT_LENGTH) revert TextTooLong();
    Certificate storage certificate = _certificate(certificateId);
    if (courses[certificate.courseId].issuer != msg.sender) revert NotCourseIssuer();
    if (certificate.status != Status.Valid) revert NotValid();
    certificate.status = Status.Revoked;
    emit CertificateRevoked(certificateId, reason);
  }

  /// @notice Refuses a certificate issued to the caller. It stops being valid for good.
  function refuse(uint256 certificateId) external {
    Certificate storage certificate = _certificate(certificateId);
    if (certificate.holder != msg.sender) revert NotHolder();
    if (certificate.status != Status.Valid) revert NotValid();
    certificate.status = Status.Refused;
    emit CertificateRefused(certificateId);
  }

  function getCertificate(uint256 certificateId) external view returns (Certificate memory) {
    return _certificate(certificateId);
  }

  /// @notice Whether `certificateId` is valid: issued, not revoked and not refused.
  function isValid(uint256 certificateId) external view returns (bool) {
    return
      certificateId != 0 &&
      certificateId < certificates.length &&
      certificates[certificateId].status == Status.Valid;
  }

  function certificatesCount() external view returns (uint256) {
    return certificates.length - 1;
  }

  function getCertificatesByHolder(address holder) external view returns (uint256[] memory) {
    return certificatesByHolder[holder];
  }

  function getCertificatesByCourse(uint256 courseId) external view returns (uint256[] memory) {
    return certificatesByCourse[courseId];
  }

  // --- Internal ---

  function _issue(uint256 courseId, address holder, string memory metadataURI) private returns (uint256 id) {
    if (holder == address(0)) revert InvalidHolder();
    // a revoked certificate can be issued again; a refused one cannot, by choice of the holder
    uint256 previous = certificateOf[courseId][holder];
    if (previous != 0 && certificates[previous].status != Status.Revoked) revert AlreadyIssued(holder);
    id = certificates.length;
    certificates.push(
      Certificate({
        courseId: courseId,
        holder: holder,
        issuedAtBlock: uint64(block.number),
        status: Status.Valid,
        metadataURI: metadataURI
      })
    );
    certificateOf[courseId][holder] = id;
    certificatesByCourse[courseId].push(id);
    certificatesByHolder[holder].push(id);
    emit CertificateIssued(id, courseId, holder, metadataURI);
  }

  function _ownCourse(uint256 courseId) private view returns (Course storage course) {
    if (courseId == 0 || courseId >= courses.length) revert CourseNotFound();
    course = courses[courseId];
    if (course.issuer != msg.sender) revert NotCourseIssuer();
  }

  function _certificate(uint256 certificateId) private view returns (Certificate storage) {
    if (certificateId == 0 || certificateId >= certificates.length) revert CertificateNotFound();
    return certificates[certificateId];
  }

  function _checkName(string calldata name) private pure {
    if (bytes(name).length == 0) revert EmptyName();
    if (bytes(name).length > MAX_TEXT_LENGTH) revert TextTooLong();
  }
}
