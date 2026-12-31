// SPDX-License-Identifier: GPL-3.0
pragma solidity 0.8.27;

import { CommunityTypes } from "../types/CommunityTypes.sol";

/**
 * @title MockCommunityRules
 * @notice Test double of the CommunityRules of the Regeneration Credit protocol, with only the
 * user registry read by RegenerationCreditMarket.
 */
contract MockCommunityRules {
  mapping(address => CommunityTypes.UserType) private users;
  mapping(address => bool) private denied;

  function newAllowedCaller(address) external {}

  function addUser(address addr, CommunityTypes.UserType userType) external {
    users[addr] = userType;
  }

  function setToDenied(address addr) external {
    denied[addr] = true;
  }

  function getUser(address addr) external view returns (CommunityTypes.UserType) {
    return users[addr];
  }

  function isDenied(address addr) external view returns (bool) {
    return denied[addr];
  }
}
