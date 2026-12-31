# Sintrop Core contracts

Source code, tests and deploy scripts of the contracts published on the Sintrop network: the Humans Peace Treaty, the Regeneration Credit market and Sinswap, among others. Contracts that are no longer maintained keep their published versions in `deployments/`.

The protocol contracts of the Regeneration Credit are maintained in [Sintrop/regeneration-credit](https://github.com/Sintrop/regeneration-credit).

## Setup

```bash
cd contracts
npm install
cp .env.example .env
```

## Tests

```bash
npx hardhat test
```

## Deploy

1. Uncomment the target network in `hardhat.config.js` and set `PRIVATE_KEY_ACCOUNT_TO_DEPLOY` in `.env`.
2. Uncomment the deploy calls in `scripts/deploy.js`.
3. Run `npm run deploy:mainnet`.

Each deployed contract is saved in `../deployments/<network>/<Contract>/v<N>/`, with its address, ABI and source code. The next deploy of the same contract creates `v<N+1>`.

For a local test, run `npx hardhat node` and `npm run deploy:localhost`; the result goes to `deployments/localhost`, which is ignored by git.

## Contributing

Each Pull Request must be associated with an existing issue and change only the lines needed for it. Make sure all tests pass before opening it.
