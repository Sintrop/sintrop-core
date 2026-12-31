# Sintrop-core

For an immediately usable, binary version of the Sintrop Core software, see https://www.sintrop.com/resources/ or check the release tab.

## What is the Sintrop Core?

Sintrop core connects users to the Sintrop peer-to-peer network to check network data and interact with approved ImpactApplications.

## Repository structure

| Folder         | Content                                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------ |
| `src/`         | The Sintrop Core desktop app (Electron, React, wagmi).                                           |
| `contracts/`   | Hardhat project with the source code, tests and deploy scripts of the network contracts.         |
| `deployments/` | Every contract published on the network: address, ABI and the exact source code of each version. |

The app reads addresses and ABIs from `deployments/`, so a new contract version only needs a new deployment folder. See [`deployments/README.md`](deployments/README.md) and [`contracts/README.md`](contracts/README.md).

## Project Setup

### Recommended IDE Setup

- [VSCode](https://code.visualstudio.com/) + [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint) + [Prettier](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode)

### Install

```bash
$ npm install
```

### Development

```bash
$ npm run dev
```

```bash
$ npm run start
```

### Build

```bash
# For windows
$ npm run build:win

# For macOS
$ npm run build:mac

# For Linux
$ npm run build:linux
```
