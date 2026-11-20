# Deployments

Contracts published on the Sintrop networks. Each folder holds one published version, with everything needed to read and verify it:

```
deployments/
  <network>/             mainnet (chain 250225) or sequoia (testnet, chain 1600)
    <Contract>/
      v1/
        deployment.json  name, version, network, chainId, address, deployedAt, source, abi
        <Contract>.sol   exact source code of the published version
      v2/
        ...
```

- A new version never replaces an old one: deploy scripts create the next `v<N>` folder, so the history of every contract stays in the repository.
- `deployment.json` files written by the deploy scripts also record `blockNumber`, `transactionHash` and `compiler`. Older versions, imported from previous repositories, only record what was available.
- `RegenerationCredit/v1` lists the 22 contracts of the protocol in `contracts`. Their source code is maintained in [Sintrop/core-contracts](https://github.com/Sintrop/core-contracts).
- `deployments/localhost` is ignored by git.

## Verify an ImpactApp

To show the source code of an ImpactApp as verified in Sintrop Core, open a Pull Request adding its deployment folder (`deployment.json` and the source code) for each contract address registered in the App Store.
