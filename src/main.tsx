import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/archivo/standard.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './styles/system.css'
import './styles/screens.css'
import { App } from './App'
import { createLocalRepo } from './data/localRepo'
import { createSupabaseRepo } from './data/supabaseRepo'

async function start() {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  let fixture = false
  if (import.meta.env.DEV) {
    // Development fixtures: /?seed=rich|held|broken|fresh|long|none. Never part of a production build.
    const seed = new URLSearchParams(location.search).get('seed')
    if (seed) { await (await import('./data/seed')).seed(seed); history.replaceState(null, '', location.pathname) }
    fixture = localStorage.getItem('locked.fixture') === '1'
  }
  const repo = url && key ? createSupabaseRepo(url, key) : createLocalRepo(fixture)
  createRoot(document.getElementById('root')!).render(<StrictMode><App repo={repo} /></StrictMode>)
}
void start()
