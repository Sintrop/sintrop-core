// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

/**
 * @title SinGasDistributor
 * @notice Sends a small, fixed amount of SIN to new wallets, so they can pay for their first
 * transactions on the Sintrop network, such as the registration in the Regeneration Credit.
 * @dev Any wallet can claim once. A new wallet has no SIN to pay for gas, so Sintrop nodes accept
 * a claim sent with gas price zero (the network has no base fee): only a call to claim() on this
 * contract, as the wallet's first transaction, with no SIN in it, and only when the claim would
 * succeed. Nodes check that by reading the storage slots below, so their positions are part of
 * the contract's interface and must not change:
 * - slot 0: claimedAtBlock (mapping, address => block of the claim);
 * - slot 1: currentWindow;
 * - slot 2: claimsInWindow;
 * - slot 3: held.
 *
 * Wallets created only to drain the distributor cannot be told apart from new users; what limits
 * them is maxClaimsPerWindow claims per window of windowBlocks for the whole distributor.
 *
 * Anyone can add SIN, and donations are final: the distributor has no owner, its rules are fixed
 * and nothing can take SIN out of it other than claims. SIN sent without a call counts as a
 * donation; SIN forced into the contract otherwise is ignored, since amounts are tracked by the
 * contract itself.
 */
contract SinGasDistributor {
  // --- Rules ---

  /// @notice SIN sent by each claim, in wei.
  uint256 public immutable dripAmount;

  /// @notice Length of the rate limit window, in blocks.
  uint256 public immutable windowBlocks;

  /// @notice Claims allowed in each window, for the whole distributor.
  uint256 public immutable maxClaimsPerWindow;

  // --- Claims (slots 0 to 3, read by the nodes) ---

  /// @notice Block of the claim of each wallet (0 if none).
  mapping(address => uint256) public claimedAtBlock;
  uint256 public currentWindow;
  uint256 public claimsInWindow;
  /// @notice SIN held for claims.
  uint256 public held;

  /// @notice Claims made since deployment.
  uint256 public claimsCount;

  /// @notice Reasons a claim is not possible, as returned by checkClaim.
  enum Refusal {
    NONE,
    NOT_A_WALLET,
    ALREADY_CLAIMED,
    HAS_BALANCE,
    WINDOW_LIMIT_REACHED,
    DISTRIBUTOR_EMPTY
  }

  // --- Events ---

  event Donated(address indexed donor, uint256 amount);
  event Claimed(address indexed wallet, uint256 amount);

  // --- Errors ---

  error InvalidRules();
  error ZeroAmount();
  error ClaimRefused(Refusal reason);
  error TransferFailed();

  constructor(uint256 dripAmount_, uint256 windowBlocks_, uint256 maxClaimsPerWindow_) {
    if (dripAmount_ == 0 || windowBlocks_ == 0 || maxClaimsPerWindow_ == 0) revert InvalidRules();
    dripAmount = dripAmount_;
    windowBlocks = windowBlocks_;
    maxClaimsPerWindow = maxClaimsPerWindow_;
  }

  // --- Claims ---

  /// @notice Sends dripAmount of SIN to the calling wallet, once per wallet.
  function claim() external {
    Refusal reason = _check(msg.sender, msg.sender == tx.origin);
    if (reason != Refusal.NONE) revert ClaimRefused(reason);

    uint256 window = block.number / windowBlocks;
    if (window != currentWindow) {
      currentWindow = window;
      claimsInWindow = 0;
    }
    claimsInWindow++;
    claimedAtBlock[msg.sender] = block.number;
    claimsCount++;
    held -= dripAmount;

    emit Claimed(msg.sender, dripAmount);
    // the state is final before the transfer, so a call back into claim() is refused
    (bool ok, ) = payable(msg.sender).call{ value: dripAmount }("");
    if (!ok) revert TransferFailed();
  }

  /// @notice Whether a claim by a wallet would succeed now. Lets apps explain a refusal before sending.
  function checkClaim(address wallet) external view returns (Refusal) {
    return _check(wallet, wallet.code.length == 0);
  }

  /// @notice Claims still allowed in the current window.
  function claimsLeftInWindow() public view returns (uint256) {
    if (block.number / windowBlocks != currentWindow) return maxClaimsPerWindow;
    return maxClaimsPerWindow - claimsInWindow;
  }

  /// @notice SIN sent by all claims since deployment.
  function totalClaimed() public view returns (uint256) {
    return claimsCount * dripAmount;
  }

  /// @notice SIN donated since deployment: donations only add to `held` and claims only take one drip from it.
  function totalDonated() external view returns (uint256) {
    return held + totalClaimed();
  }

  // --- Donations ---

  receive() external payable {
    _donate();
  }

  /// @notice Adds SIN to the distributor. Donations are final and only pay for claims.
  function donate() external payable {
    _donate();
  }

  // --- Internals ---

  function _check(address wallet, bool isWallet) private view returns (Refusal) {
    if (!isWallet || wallet == address(0)) return Refusal.NOT_A_WALLET;
    if (claimedAtBlock[wallet] != 0) return Refusal.ALREADY_CLAIMED;
    if (wallet.balance >= dripAmount) return Refusal.HAS_BALANCE;
    if (claimsLeftInWindow() == 0) return Refusal.WINDOW_LIMIT_REACHED;
    if (held < dripAmount) return Refusal.DISTRIBUTOR_EMPTY;
    return Refusal.NONE;
  }

  function _donate() private {
    if (msg.value == 0) revert ZeroAmount();
    held += msg.value;
    emit Donated(msg.sender, msg.value);
  }
}
