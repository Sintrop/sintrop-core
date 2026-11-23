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
import { MiningPage } from './pages/MiningPage/MiningPage'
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
        <Route path="/mining" element={<MiningPage />} />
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
