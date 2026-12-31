// SPDX-License-Identifier: GPL-3.0
pragma solidity 0.8.27;

import { ERC20 } from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title MockRegenerationCredit
 * @notice Test double of the RC token: a plain ERC-20 with the whole supply minted to the deployer.
 */
contract MockRegenerationCredit is ERC20 {
  constructor() ERC20("Regeneration Credit", "RC") {
    _mint(msg.sender, 1_000_000_000 * 10 ** 18);
  }
}
