import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { Repo } from './data/types'
import { StoreProvider, useStore } from './data/store'
import { Today } from './screens/Today'
import { LockRoute } from './screens/Lock'
import { Entry } from './screens/Entry'
import { Record } from './screens/Record'
import { Witness } from './screens/Witness'
import { Standing } from './screens/Standing'
import { Settings, StandardEdit, Standards } from './screens/Settings'
import { Onboarding } from './screens/Onboarding'
import { Account } from './screens/Account'

function Boot({ error, retry }: { error: string | null; retry: () => void }) {
  return (
    <main className="screen boot" aria-busy={!error}>
      {error ? (<>
        <span className="x">The record could not be read</span>
        <p className="note err mt16" role="alert">{error}</p>
        <button className="bar line center mt24" onClick={retry}>Try again</button>
      </>) : <span className="ins lg reading" role="img" aria-label="Reading the record"><i /><i /></span>}
    </main>
  )
}

function Gate() {
  const { repo, email, snap } = useStore()
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  if (repo.capabilities.account && !email) return <Account gate />
  if (!snap.profile) return <Onboarding />
  return (
    <Routes>
      <Route path="/" element={<Today />} />
      <Route path="/lock/:id" element={<LockRoute />} />
      <Route path="/entry/:id" element={<Entry />} />
      <Route path="/record" element={<Record />} />
      <Route path="/witness" element={<Witness />} />
      <Route path="/standing" element={<Standing />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/settings/standards" element={<Standards />} />
      <Route path="/settings/standards/:id" element={<StandardEdit />} />
      <Route path="/account" element={<Account />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export function App({ repo }: { repo: Repo }) {
  return (
    <BrowserRouter>
      <StoreProvider repo={repo} fallback={(error, retry) => <Boot error={error} retry={retry} />}>
        <Gate />
      </StoreProvider>
    </BrowserRouter>
  )
}
