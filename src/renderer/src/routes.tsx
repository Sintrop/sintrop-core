import React from 'react'
import { HashRouter as Router, Routes, Route } from 'react-router-dom'

import { HomePage } from './pages/HomePage/HomePage'
import { AppsPage } from './pages/AppsPage/AppsPage'
import { AppDetailsPage } from './pages/AppDetailsPage/AppDetailsPage'
import { NetworkPage } from './pages/NetworkPage/NetworkPage'
import { IpfsPage } from './pages/IpfsPage/IpfsPage'
import { SettingsPage } from './pages/SettingsPage/SettingsPage'

export function AppRoutes(): React.JSX.Element {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/apps" element={<AppsPage />} />
        <Route path="/apps/:slug" element={<AppDetailsPage />} />
        <Route path="/network" element={<NetworkPage />} />
        <Route path="/ipfs" element={<IpfsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </Router>
  )
}
