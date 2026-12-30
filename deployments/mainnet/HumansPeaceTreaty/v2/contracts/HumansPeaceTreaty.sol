// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title HumansPeaceTreaty
 * @notice Enough violence. Enough war. We want peace!
 * Sign this pledge if you agree on this Humans Peace Treaty and demand commitment to peace from others.
 * @dev A public, permanent record of peace commitments. Each signatory can prove their ongoing
 * commitment from time to time and can revoke their signature.
 * Totals count addresses, so they show participation, not a number of unique people.
 */
contract HumansPeaceTreaty {
  // --- Constants ---

  /// @dev The pledge every signatory agrees to.
  string private constant PLEDGE =
    "I hereby commit myself to the principles of peace and non-violence. I recognize the inherent "
    "dignity and worth of every individual, regardless of origin, belief, or status. With the "
    "exception of defending myself or others from imminent harm, I pledge to abstain from physical "
    "violence, theft, and any act intended to kill or make harm to another human being.";

  /// @notice Minimum number of blocks between two proofs of commitment (about one week).
  uint256 public constant MIN_PROOF_INTERVAL = 46_500;

  /// @notice Maximum length, in bytes, of the optional messages recorded in the events.
  uint256 public constant MAX_MESSAGE_LENGTH = 280;

  // --- Data ---

  /// @dev Data of each address, packed in a single storage slot.
  struct Signature {
    uint64 signedAtBlock;
    uint64 lastProofBlock;
    uint32 proofs;
    bool signed;
  }

  mapping(address => Signature) private signatures;

  /// @notice Number of valid signatures.
  uint256 public totalSignatures;

  /// @notice Number of proofs of commitment made by all signatories in this version.
  uint256 public totalProofs;

  // --- Events ---

  /// @notice A new signature, with an optional message of the signatory.
  event PledgeSigned(address indexed signer, uint256 blockNumber, string message);

  /// @notice A proof of ongoing commitment, with an optional message.
  event CommitmentProven(address indexed prover, uint256 blockNumber, string message);

  /// @notice A revoked signature, with an optional message.
  event PledgeRevoked(address indexed signer, uint256 blockNumber, string message);

  // --- Errors ---

  error AlreadySigned();
  error NotSigned();
  error ProofTooSoon(uint256 nextProofBlock);
  error MessageTooLong();

  // --- Functions ---

  /// @notice Text of the pledge every signatory agrees to.
  function pledgeText() external pure returns (string memory) {
    return PLEDGE;
  }

  /**
   * @notice Signs the pledge: a solemn, public and permanent declaration of your commitment to
   * peace. Signing is also the first proof of commitment.
   * @param message Optional message, recorded only in the event (up to MAX_MESSAGE_LENGTH bytes).
   */
  function signPeacePledge(string calldata message) external {
    _checkMessage(message);
    Signature storage signature = signatures[msg.sender];
    if (signature.signed) revert AlreadySigned();

    signature.signed = true;
    signature.signedAtBlock = uint64(block.number);
    signature.lastProofBlock = uint64(block.number);
    totalSignatures++;

    emit PledgeSigned(msg.sender, block.number, message);
  }

  /**
   * @notice Reaffirms your pledge. Allowed once every MIN_PROOF_INTERVAL blocks, counted from your
   * signature or your last proof.
   * @param message Optional message, recorded only in the event (up to MAX_MESSAGE_LENGTH bytes).
   */
  function proveCommitment(string calldata message) external {
    _checkMessage(message);
    Signature storage signature = signatures[msg.sender];
    if (!signature.signed) revert NotSigned();
    uint256 next = uint256(signature.lastProofBlock) + MIN_PROOF_INTERVAL;
    if (block.number < next) revert ProofTooSoon(next);

    signature.lastProofBlock = uint64(block.number);
    signature.proofs++;
    totalProofs++;

    emit CommitmentProven(msg.sender, block.number, message);
  }

  /**
   * @notice Revokes your signature. You can sign again later, as a new signature.
   * @param message Optional message, recorded only in the event (up to MAX_MESSAGE_LENGTH bytes).
   */
  function revokePledge(string calldata message) external {
    _checkMessage(message);
    Signature storage signature = signatures[msg.sender];
    if (!signature.signed) revert NotSigned();

    delete signatures[msg.sender];
    totalSignatures--;

    emit PledgeRevoked(msg.sender, block.number, message);
  }

  /// @notice Whether `account` has a valid signature.
  function hasSigned(address account) external view returns (bool) {
    return signatures[account].signed;
  }

  /**
   * @notice Signature data of `account`.
   * @return signed Whether the signature is valid.
   * @return signedAtBlock Block of the signature.
   * @return lastProofBlock Block of the signature or of the last proof of commitment.
   * @return proofs Number of proofs made after the signature.
   */
  function getSignature(
    address account
  ) external view returns (bool signed, uint256 signedAtBlock, uint256 lastProofBlock, uint256 proofs) {
    Signature memory signature = signatures[account];
    return (signature.signed, signature.signedAtBlock, signature.lastProofBlock, signature.proofs);
  }

  /// @notice First block in which `account` can prove commitment again (0 when not signed).
  function nextProofBlock(address account) external view returns (uint256) {
    Signature memory signature = signatures[account];
    if (!signature.signed) return 0;
    return uint256(signature.lastProofBlock) + MIN_PROOF_INTERVAL;
  }

  // --- Internal ---

  function _checkMessage(string calldata message) private pure {
    if (bytes(message).length > MAX_MESSAGE_LENGTH) revert MessageTooLong();
  }
}
