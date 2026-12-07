import { AnimatePresence, motion } from 'framer-motion'
import { lazy, Suspense } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { DemoBadge, MuteButton } from './components/Decor'
import Snowfall from './components/Snowfall'
import { IS_DEMO } from './lib/api'
import Draw from './pages/Draw'
import Home from './pages/Home'

const Admin = lazy(() => import('./pages/Admin'))

export default function App() {
  const location = useLocation()
  const isAdmin = location.pathname.startsWith('/admin')
  return (
    <div className="party-bg relative min-h-[100svh] overflow-x-hidden">
      <Snowfall density={isAdmin ? 0.35 : 1} />
      {!isAdmin && <MuteButton />}
      {IS_DEMO && <DemoBadge />}
      <AnimatePresence mode="wait">
        <motion.main
          key={isAdmin ? 'admin' : location.pathname}
          className="relative z-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.5 } }}
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
        >
          <Routes location={location}>
            <Route path="/" element={<Home />} />
            <Route path="/draw" element={<Draw />} />
            <Route path="/admin" element={<Suspense fallback={null}><Admin /></Suspense>} />
            <Route path="*" element={<Home />} />
          </Routes>
        </motion.main>
      </AnimatePresence>
    </div>
  )
}
