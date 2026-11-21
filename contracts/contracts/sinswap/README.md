# Sinswap

Swaps between SINTROP and ERC-20 tokens of the Sintrop network, such as the Regeneration Credit, through liquidity pools with a constant product price (x · y = k).

The contracts are [Uniswap v2](https://github.com/Uniswap/v2-core) unchanged, under the GPL-3.0-or-later license, with only these changes:

| File | Origin | Change |
|---|---|---|
| `core/*` | `@uniswap/v2-core` 1.0.1 | none |
| `periphery/UniswapV2Router02.sol`, `periphery/interfaces/*`, `periphery/libraries/SafeMath.sol` | `@uniswap/v2-periphery` 1.1.0-beta.0 | none |
| `periphery/libraries/UniswapV2Library.sol` | `@uniswap/v2-periphery` 1.1.0-beta.0 | the pair init code hash, which depends on how `UniswapV2Pair` is compiled |
| `WSIN.sol` | `WETH9` (Dapphub), as published in `@uniswap/v2-periphery` | contract name, `name` and `symbol` |

The periphery imports `@uniswap/v2-core` 1.0.1 and `@uniswap/lib` 1.1.1 from npm, as in the original repositories.

Compiler settings are the original ones: solc 0.5.16 (core) and 0.6.6 (periphery and WSIN), optimizer with 999,999 runs, EVM istanbul. Changing them changes the bytecode of `UniswapV2Pair`, and the init code hash in `UniswapV2Library.sol` must be updated (the tests check it).

## Fees

Each swap pays 0.3%, which stays in the pool for the liquidity providers. The factory can turn on a protocol fee (1/6 of the 0.3%) only through the `feeToSetter` set at deploy; the deploy script uses the zero address by default, which keeps it off forever.

## Deploy

`migrations/9_sinswap.js` deploys `WSIN`, `UniswapV2Factory` and `UniswapV2Router02` and saves the three deployments.
