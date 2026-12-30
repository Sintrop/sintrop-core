# Deployments

Contracts published on the Sintrop networks. Each folder holds one published version, with everything needed to read and verify it:

```
deployments/
  <network>/             mainnet (Sintrop network, chain 250225)
    <Contract>/
      v1/
        deployment.json  name, version, network, chainId, address, deployedAt, compiler, settings, source, abi
        <Contract>.sol   exact source code of the published version
      v2/
        ...
```

- A new version never replaces an old one: deploy scripts create the next `v<N>` folder, so the history of every contract stays in the repository.
- `deployment.json` records the compiler (`compiler`) and its `settings` (optimizer, runs, EVM version), so anyone can compile the source again and compare it with the code on the network. Deploys also record `blockNumber` and `transactionHash`.
- The older contracts were verified against the network with solc 0.8.27, EVM paris and the optimizer off. New contracts use the settings of the Regeneration Credit contracts: optimizer on with 200 runs and EVM paris.
- `RegenerationCredit/v1` and `RegenerationCredit/v2` list the 22 contracts of the protocol in `contracts`. Their source code is maintained in [Sintrop/regeneration-credit](https://github.com/Sintrop/regeneration-credit). v2 replaced v1, whose state was migrated to it.
- `RegenerationCreditMarket` replaced `RCMarket`, which uses the v1 token.
- `deployments/localhost` is ignored by git.

## Apps

`mainnet/apps.json` lists the apps shown in Sintrop Core: name, description in English and Portuguese, icon, links and the deployments that compose each app (`<Contract>/v<N>`). The app reads every `deployment.json` automatically, so a new version only needs its folder and the updated reference in `apps.json`.

To add an app, open a Pull Request with the deployment folder of each contract (`deployment.json` and the source code) and its entry in `apps.json`.

Contracts can also be published from Sintrop Core (Publish contract): the app compiles the sources with solc 0.8.27 (OpenZeppelin 5.4.0 included), publishes them through the connected wallet, checks the published code against the source and saves this deployment folder.

The `SintropAppStore` deployment is kept as history: the on-chain App Store is no longer used by Sintrop Core.
