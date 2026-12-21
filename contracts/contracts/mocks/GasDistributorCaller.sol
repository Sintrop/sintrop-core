// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

/**
 * @title GasDistributorCaller
 * @notice Test helper: a contract that tries to claim from the distributor, which only wallets may do.
 */
contract GasDistributorCaller {
  function claimFrom(address distributor) external {
    (bool ok, bytes memory reason) = distributor.call(abi.encodeWithSignature("claim()"));
    if (!ok) {
      assembly {
        revert(add(reason, 32), mload(reason))
      }
    }
  }

  receive() external payable {}
}
