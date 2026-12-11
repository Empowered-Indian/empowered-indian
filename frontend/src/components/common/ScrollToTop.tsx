import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

// Start each new page at the top. Back/forward (POP) keeps the browser's own
// scroll restoration, and hash links are left alone so in-page anchors work.
const ScrollToTop = () => {
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()

  useEffect(() => {
    if (navigationType === 'POP' || hash) return
    window.scrollTo(0, 0)
  }, [pathname, hash, navigationType])

  return null
}

export default ScrollToTop
