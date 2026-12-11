import { useEffect, useMemo, useRef } from 'react'
import echarts from '../../../../utils/echartsConfig'
import { Link } from 'react-router-dom'
import InfoTooltip from '../Common/InfoTooltip'
import { useResponsive } from '../../../../hooks/useMediaQuery'
import { EmptyState, ErrorState, LoadingState } from '@/components/common/page'
import { Percent } from '@/components/common/data'
import { getUtilizationLevel, UTILIZATION_COLORS } from '@/utils/utilization'

// Utility: convert rupees to crores
const toCrores = amountInRupees => (amountInRupees || 0) / 10000000

// Rotated single-line labels: full names for almost every state (wrapping rotated labels
// made neighbours overlap); only very long names are shortened (tooltip shows them in full).
const shortStateLabel = (name: string) =>
  String(name || '').length > 18 ? `${String(name).slice(0, 17)}…` : String(name || '')

const formatCrore = value =>
  `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 }).format(value)} Cr`

// Build ECharts option from props and responsive flags.
// One measure, one axis: fund utilization per state as bars coloured by level.
// Money figures are in the tooltip (no second axis, no lines joining separate states).
const buildChartOption = ({ seriesData, isMobile, isSmallMobile }) => {
  const { stateNames, utilizationSeries, top } = seriesData

  return {
    title: { show: false },
    legend: { show: false },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(148,163,184,0.15)' } },
      confine: true,
      position: isMobile ? 'top' : undefined,
      backgroundColor: 'rgba(255, 255, 255, 0.97)',
      borderColor: '#e2e8f0',
      borderWidth: 1,
      textStyle: { fontSize: isMobile ? 12 : 13, color: '#0f172a' },
      formatter: params => {
        const i = params?.[0]?.dataIndex ?? 0
        const s = top[i] || {}
        const row = (label, value) =>
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#64748b">${label}</span><b>${value}</b></div>`
        return [
          `<div style="font-weight:600;margin-bottom:4px">${s.state || ''}</div>`,
          row('Fund utilization', `${(s.utilizationPercentage || 0).toFixed(1)}%`),
          row('Allocated', formatCrore(toCrores(s.totalAllocated))),
          row('Recommended', formatCrore(toCrores(s.totalRecommendedAmount))),
          row('Spent', formatCrore(toCrores(s.totalExpenditure))),
        ].join('')
      },
    },
    grid: {
      left: isMobile ? 4 : 8,
      right: isMobile ? 4 : 8,
      top: 24,
      bottom: isMobile ? 4 : 8,
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: stateNames,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: '#cbd5e1' } },
      axisLabel: {
        fontSize: isMobile ? 10 : 11,
        rotate: isMobile ? 45 : 30,
        interval: 0,
        color: '#334155',
        margin: isMobile ? 6 : 8,
        formatter: shortStateLabel,
      },
    },
    yAxis: {
      type: 'value',
      max: 100,
      interval: 25,
      axisLabel: { formatter: '{value}%', fontSize: isMobile ? 10 : 11, color: '#475569' },
      splitLine: { lineStyle: { color: '#eef2f7' } },
    },
    series: [
      {
        name: 'Fund utilization',
        type: 'bar',
        data: utilizationSeries,
        barMaxWidth: isSmallMobile ? 14 : isMobile ? 18 : 28,
        itemStyle: { borderRadius: [3, 3, 0, 0] },
        label: {
          show: !isSmallMobile,
          position: 'top',
          fontSize: isMobile ? 9 : 11,
          color: '#334155',
          formatter: ({ value }) => `${Math.round(value)}%`,
        },
      },
    ],
    animation: true,
    animationDuration: 600,
    animationEasing: 'cubicOut',
  }
}

const StatePerformanceChart = ({
  data,
  isLoading,
  error,
  title = 'Top Performing States',
  height = 'auto',
  maxItems = 10,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLDivElement | null>(null)
  const chartRef = useRef<any>(null)
  const resizeObserverRef = useRef<ResizeObserver | null>(null)
  const responsive = useResponsive()

  // Prepare series data once per input change
  const seriesData = useMemo(() => {
    if (!Array.isArray(data)) return null
    const top = data.slice(0, maxItems)
    // Full names (tooltip shows them as-is); the axis label formatter shortens very long ones.
    const stateNames = top.map(s => s.state || '')
    const utilizationSeries = top.map(s => ({
      value: s.utilizationPercentage,
      itemStyle: { color: UTILIZATION_COLORS[getUtilizationLevel(s.utilizationPercentage)] },
    }))
    return { stateNames, utilizationSeries, top }
  }, [data, maxItems])

  // The canvas only exists once data has loaded (loading/error/empty render other markup).
  const showChart = !isLoading && !error && !!seriesData && seriesData.top.length > 0

  // Initialize chart when the container has a non-zero size (prevents random blank renders)
  useEffect(() => {
    if (!showChart || !containerRef.current || !canvasRef.current) return

    const tryInitOrResize = () => {
      const node = containerRef.current
      if (!node) return
      const hasSize = node.offsetWidth > 0 && node.offsetHeight > 0
      if (!chartRef.current && hasSize) {
        chartRef.current = echarts.init(canvasRef.current, undefined, { renderer: 'canvas' })
      }
      if (chartRef.current) {
        chartRef.current.resize()
      }
    }

    // Attempt immediately and on next frames (covers CSS transitions/opening sections)
    tryInitOrResize()
    const raf1 = requestAnimationFrame(tryInitOrResize)
    const raf2 = requestAnimationFrame(tryInitOrResize)

    const supportsResizeObserver = typeof (window as any).ResizeObserver === 'function'
    if (supportsResizeObserver) {
      resizeObserverRef.current = new ResizeObserver(() => tryInitOrResize())
      resizeObserverRef.current.observe(containerRef.current)
    } else {
      // Fallback to window resize
      window.addEventListener('resize', tryInitOrResize)
    }

    document.addEventListener('visibilitychange', tryInitOrResize)

    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
      document.removeEventListener('visibilitychange', tryInitOrResize)
      if (resizeObserverRef.current) {
        resizeObserverRef.current.disconnect()
      } else {
        window.removeEventListener('resize', tryInitOrResize)
      }
      chartRef.current?.dispose()
      chartRef.current = null
    }
  }, [showChart])

  // Dispose chart when it should be hidden (loading, error, or no data)
  useEffect(() => {
    const shouldHide = isLoading || !!error || !seriesData || seriesData?.top?.length === 0
    if (shouldHide && chartRef.current) {
      try {
        chartRef.current.dispose()
      } catch {
        // Ignore disposal errors
      }
      chartRef.current = null
    }
  }, [isLoading, error, seriesData])

  // Update chart when inputs change
  useEffect(() => {
    if (!seriesData || isLoading || error) return
    // Ensure chart instance is bound to current canvas
    if (canvasRef.current) {
      if (!chartRef.current) {
        chartRef.current = echarts.init(canvasRef.current, undefined, { renderer: 'canvas' })
      } else if (
        typeof chartRef.current.getDom === 'function' &&
        chartRef.current.getDom() !== canvasRef.current
      ) {
        try {
          chartRef.current.dispose()
        } catch {
          // Ignore disposal errors
        }
        chartRef.current = echarts.init(canvasRef.current, undefined, { renderer: 'canvas' })
      }
    }
    if (!chartRef.current) return
    const option = buildChartOption({
      seriesData,
      isMobile: responsive.isMobile,
      isSmallMobile: responsive.isSmallMobile,
    })
    chartRef.current.setOption(option, true)
    chartRef.current.resize()
  }, [
    seriesData,
    isLoading,
    error,
    responsive.isMobile,
    responsive.isSmallMobile,
    responsive.isTouchDevice,
  ])

  // Loading / error / empty states
  if (isLoading) return <LoadingState label="Loading state performance data…" />
  if (error) return <ErrorState title="Failed to load state performance data" />
  if (!seriesData || seriesData.top.length === 0)
    return <EmptyState title="No state performance data available" />

  const topState = seriesData.top[0]
  const avgUtilization =
    seriesData.top.length > 0
      ? seriesData.top.reduce((sum, s) => sum + (s.utilizationPercentage || 0), 0) /
        seriesData.top.length
      : 0
  // Responsive height calculation that works with parent containers
  const getEffectiveHeight = () => {
    // If height is 'auto', use responsive defaults
    if (height === 'auto') {
      if (responsive.isSmallMobile) return 280
      if (responsive.isMobile) return 300
      if (responsive.isTablet) return 320
      return 360
    }

    // If numeric height provided, respect it but apply mobile constraints
    const numHeight = Number(height) || 320
    if (responsive.isSmallMobile) return Math.min(280, numHeight)
    if (responsive.isMobile) return Math.min(300, numHeight)
    if (responsive.isTablet) return Math.min(320, numHeight)
    return numHeight
  }

  const effectiveHeight = getEffectiveHeight()
  const topStateName = String(topState.state || '').trim()

  return (
    <div ref={containerRef} className="flex min-h-0 min-w-0 flex-col">
      <div className="mb-2 flex items-center gap-1">
        <h3 className="font-sans text-sm font-semibold text-foreground">{title}</h3>
        <InfoTooltip
          label="About this chart"
          content="Top utilization states; bars: utilization, lines: allocated vs spent."
          position="top"
          size="small"
        />
      </div>

      <div className="relative" style={{ height: effectiveHeight }}>
        <div ref={canvasRef} className="absolute inset-0 h-full w-full" />
      </div>

      <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <div className="flex min-w-0 gap-1">
          <dt className="text-muted-foreground">Top performer:</dt>
          <dd className="min-w-0 font-medium">
            <Link
              to={`/mplads/states/${topStateName.toLowerCase().replace(/\s+/g, '-')}`}
              className="text-primary hover:underline"
            >
              {topStateName}
            </Link>{' '}
            (<Percent value={topState.utilizationPercentage || 0} />)
          </dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-muted-foreground">Avg utilization:</dt>
          <dd className="font-medium">
            <Percent value={avgUtilization} />
          </dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-muted-foreground">States:</dt>
          <dd className="font-medium">Top {seriesData.top.length}</dd>
        </div>
      </dl>
    </div>
  )
}

export default StatePerformanceChart
