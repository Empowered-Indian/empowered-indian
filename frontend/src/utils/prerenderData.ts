// Data embedded in prerendered pages by scripts/prerender.mjs:
//   <script type="application/json" id="prerender-data">{ kind, path, builtAt, mp }</script>
// Read once at startup (React replaces #root, the script sits after it). Only used while the
// browser is still on the page it was prerendered for.

type PrerenderData = {
  kind: 'mp'
  path: string
  builtAt?: string
  mp: Record<string, unknown> & { id?: string; name?: string; lsTerm?: number | null }
}

const read = (): PrerenderData | null => {
  if (typeof document === 'undefined') return null
  const el = document.getElementById('prerender-data')
  if (!el?.textContent) return null
  try {
    const data = JSON.parse(el.textContent)
    return data && typeof data === 'object' && typeof data.path === 'string' ? data : null
  } catch {
    return null
  }
}

const embedded = read()

/** The prerendered MP record for this MP page, or null (other pages, or after navigating). */
export const getPrerenderedMp = (mpSlug: string | undefined) => {
  if (!embedded || embedded.kind !== 'mp' || !mpSlug || !embedded.mp?.id) return null
  if (embedded.path !== `/mplads/mps/${mpSlug}`) return null
  return embedded.mp
}
