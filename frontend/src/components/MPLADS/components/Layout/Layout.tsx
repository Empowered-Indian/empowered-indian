import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import Navigation from './NavigationSimple'
import SiteFooter from '../../../common/SiteFooter'
import { API_BASE_URL } from '../../../../utils/constants/api'

const Layout = () => {
  const [syncInfo, setSyncInfo] = useState({
    lastUpdated: '8/10/2025',
    nextUpdate: 'in 3 hours',
  })

  useEffect(() => {
    let isMounted = true

    const fetchSyncInfo = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/metadata/sync-info`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        })
        const data = await response.json()
        if (!isMounted) return
        if (data && data.success && data.data) {
          setSyncInfo(prev => ({
            lastUpdated: data.data.lastUpdated || prev.lastUpdated,
            nextUpdate: data.data.nextUpdate || '',
          }))
        }
      } catch {
        // Silent fallback to existing state
      }
    }

    fetchSyncInfo()
    const interval = setInterval(fetchSyncInfo, 5 * 60 * 1000)
    return () => {
      isMounted = false
      clearInterval(interval)
    }
  }, [])

  return (
    <div className="flex min-h-screen flex-col bg-[#f7fafc]">
      <Navigation />
      <main className="min-h-svh flex-1 py-6 md:py-8">
        <div className="w-full px-4 lg:px-8">
          <Outlet />
        </div>
      </main>
      <SiteFooter
        extraInfo={`Data sourced from official MPLADS portal • Last updated: ${syncInfo.lastUpdated}${syncInfo.nextUpdate ? ` • Next update: ${syncInfo.nextUpdate}` : ''}`}
      />
    </div>
  )
}

export default Layout
