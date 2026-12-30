import React from 'react'
import { HashRouter as Router, Navigate, Routes, Route } from 'react-router-dom'

import { HomePage } from './pages/HomePage/HomePage'
import { ExplorerPage } from './pages/ExplorerPage/ExplorerPage'
import { BlockPage } from './pages/ExplorerPage/BlockPage'
import { TxPage } from './pages/ExplorerPage/TxPage'
import { AddressPage } from './pages/ExplorerPage/AddressPage'
import { TokenPage } from './pages/ExplorerPage/TokenPage'
import { AppsPage } from './pages/AppsPage/AppsPage'
import { AppDetailsPage } from './pages/AppDetailsPage/AppDetailsPage'
import { NetworkPage } from './pages/NetworkPage/NetworkPage'
import { MyTokensPage } from './pages/MyTokensPage/MyTokensPage'
import { TutorialsPage } from './pages/TutorialsPage/TutorialsPage'
import { MiningTutorial } from './pages/TutorialsPage/MiningTutorial'
import { FirstStepsTutorial } from './pages/TutorialsPage/FirstStepsTutorial'
import { RpcTutorial } from './pages/TutorialsPage/RpcTutorial'
import { ConnectAppTutorial } from './pages/TutorialsPage/ConnectAppTutorial'
import { PublishContractTutorial } from './pages/TutorialsPage/PublishContractTutorial'
import { DeployPage } from './pages/DeployPage/DeployPage'
import { ContractsPage } from './pages/ContractsPage/ContractsPage'
import { ContractPage } from './pages/ContractPage/ContractPage'
import { SinswapPage } from './pages/SinswapPage/SinswapPage'
import { IpfsPage } from './pages/IpfsPage/IpfsPage'
import { SettingsPage } from './pages/SettingsPage/SettingsPage'

export function AppRoutes(): React.JSX.Element {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/explorer" element={<ExplorerPage />} />
        <Route path="/explorer/block/:id" element={<BlockPage />} />
        <Route path="/explorer/tx/:hash" element={<TxPage />} />
        <Route path="/explorer/address/:address" element={<AddressPage />} />
        <Route path="/explorer/token" element={<TokenPage />} />
        <Route path="/apps" element={<AppsPage />} />
        <Route path="/apps/:slug" element={<AppDetailsPage />} />
        <Route path="/network" element={<NetworkPage />} />
        <Route path="/my-tokens" element={<MyTokensPage />} />
        <Route path="/tutorials" element={<TutorialsPage />} />
        <Route path="/tutorials/first-steps" element={<FirstStepsTutorial />} />
        <Route path="/tutorials/mining" element={<MiningTutorial />} />
        <Route path="/tutorials/rpc" element={<RpcTutorial />} />
        <Route path="/tutorials/connect-app" element={<ConnectAppTutorial />} />
        <Route path="/tutorials/publish-contract" element={<PublishContractTutorial />} />
        <Route path="/contracts" element={<ContractsPage />} />
        <Route path="/contract/:address" element={<ContractPage />} />
        <Route path="/deploy" element={<DeployPage />} />
        <Route path="/sinswap" element={<SinswapPage />} />
        <Route path="/ipfs" element={<IpfsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  )
}
