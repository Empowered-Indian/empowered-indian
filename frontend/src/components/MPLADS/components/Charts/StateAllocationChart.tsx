import ReactECharts from './EChart'
import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/common/page'
import { cn } from '@/lib/utils'
import { useResponsive } from '../../../../hooks/useMediaQuery'

const toCrores = (amount: number) => Math.round((amount || 0) / 10000000)
const stateSlug = (name: string) => name.toLowerCase().replace(/\s+/g, '-')

// Single-line axis labels; very long names are shortened (the tooltip shows them in full).
const shortStateLabel = (name: string) =>
  String(name || '').length > 16 ? `${String(name).slice(0, 15)}…` : String(name || '')

const isValidState = item => item.totalAllocated > 0 && item.state && item.state.trim()

const StateAllocationChart = ({ data, title = 'State-wise Allocation vs Expenditure' }) => {
  const [selectedState, setSelectedState] = useState<string | null>(null)
  const [selectedStates, setSelectedStates] = useState<string[]>([])
  const [showStateSelector, setShowStateSelector] = useState(false)
  const { isMobile, isTablet } = useResponsive()

  // Get all available states for the selector
  const allStates = useMemo(() => {
    if (!data || !Array.isArray(data)) return []
    return data
      .filter(isValidState)
      .map(item => item.state.trim())
      .sort()
  }, [data])

  // States sorted by utilization (highest first), optionally limited to the selection
  const chartData = useMemo(() => {
    if (!data || !Array.isArray(data) || data.length === 0) {
      return { states: [], allocated: [], expenditure: [], utilization: [] }
    }
    let rows = data.filter(isValidState)
    if (selectedStates.length > 0) {
      rows = rows.filter(item => selectedStates.includes(item.state.trim()))
    }
    rows = [...rows].sort((a, b) => b.utilizationPercentage - a.utilizationPercentage)
    return {
      states: rows.map(item => item.state?.trim() || 'Unknown'),
      allocated: rows.map(item => toCrores(item.totalAllocated)),
      expenditure: rows.map(item => toCrores(item.totalExpenditure)),
      utilization: rows.map(item => parseFloat((item.utilizationPercentage || 0).toFixed(1))),
    }
  }, [data, selectedStates])

  // State selection handlers
  const handleStateToggle = (state: string) => {
    setSelectedStates(prev =>
      prev.includes(state) ? prev.filter(s => s !== state) : [...prev, state]
    )
  }

  const handleSelectAll = () => setSelectedStates([...allStates])

  const handleReset = () => {
    setSelectedStates([])
    setShowStateSelector(false)
  }

  const handleQuickSelect = (type: 'top10' | 'bottom10') => {
    const sorted = (data || [])
      .filter(isValidState)
      .sort((a, b) =>
        type === 'top10'
          ? b.utilizationPercentage - a.utilizationPercentage
          : a.utilizationPercentage - b.utilizationPercentage
      )
    setSelectedStates(sorted.slice(0, 10).map(item => item.state.trim()))
  }

  // Show as many states at once as fit with readable labels; the slider scrolls the rest.
  const visibleCount = isMobile ? 6 : isTablet ? 12 : 18
  const needsZoom = chartData.states.length > visibleCount
  const labelSize = isMobile ? 10 : 11

  const option = {
    tooltip: {
      trigger: 'axis',
      confine: true,
      axisPointer: { type: 'shadow' },
      backgroundColor: 'rgba(255, 255, 255, 0.96)',
      borderColor: '#e2e8f0',
      textStyle: { color: '#0f172a', fontSize: 12 },
      formatter: function (params) {
        const stateIndex = params[0].dataIndex
        const state = chartData.states[stateIndex]
        const allocated = chartData.allocated[stateIndex]
        const expenditure = chartData.expenditure[stateIndex]
        const utilization = chartData.utilization[stateIndex]

        return `
          <strong>${state}</strong><br/>
          Allocated: ₹${allocated} Cr<br/>
          Expenditure: ₹${expenditure} Cr<br/>
          Utilization: ${utilization}%
        `
      },
    },
    toolbox: {
      feature: {
        dataView: { show: true, readOnly: false, title: 'Data View' },
        magicType: { show: true, type: ['line', 'bar'], title: { line: 'Line', bar: 'Bar' } },
        restore: { show: true, title: 'Restore' },
        saveAsImage: { show: true, title: 'Save' },
      },
      right: 0,
      top: 0,
      itemSize: 14,
      itemGap: isMobile ? 6 : 10,
    },
    legend: {
      data: ['Allocated Amount', 'Expenditure', 'Utilization %'],
      type: 'plain',
      top: 0,
      left: 0,
      // Leave room for the toolbox on the right; the legend wraps instead of overlapping it.
      right: isMobile ? 84 : 120,
      itemGap: isMobile ? 10 : 16,
      textStyle: { fontSize: isMobile ? 11 : 12, color: '#334155' },
    },
    grid: {
      left: 4,
      right: 4,
      // Room for the legend (up to three rows on phones) and the axis names.
      top: isMobile ? 84 : 72,
      bottom: needsZoom ? 44 : 8,
      containLabel: true,
    },
    xAxis: [
      {
        type: 'category',
        data: chartData.states,
        axisPointer: { type: 'shadow' },
        axisLabel: {
          rotate: 40,
          interval: 0,
          fontSize: labelSize,
          color: '#334155',
          margin: 8,
          formatter: shortStateLabel,
        },
      },
    ],
    yAxis: [
      {
        type: 'value',
        // On phones the legend already names both axes.
        name: isMobile ? '' : 'Amount (₹ Crores)',
        nameLocation: 'end',
        nameGap: 12,
        nameTextStyle: { fontSize: 11, color: '#64748b', align: 'left' },
        position: 'left',
        splitNumber: 4,
        axisLabel: { formatter: '₹{value}', fontSize: labelSize, color: '#475569' },
      },
      {
        type: 'value',
        name: isMobile ? '' : 'Utilization %',
        nameLocation: 'end',
        nameGap: 12,
        nameTextStyle: { fontSize: 11, color: '#64748b', align: 'right' },
        position: 'right',
        max: 100,
        interval: 25,
        splitLine: { show: false },
        axisLabel: { formatter: '{value}%', fontSize: labelSize, color: '#475569' },
      },
    ],
    series: [
      {
        name: 'Allocated Amount',
        type: 'bar',
        barMaxWidth: 18,
        itemStyle: { color: '#5470c6', borderRadius: [3, 3, 0, 0] },
        data: chartData.allocated,
        emphasis: { focus: 'series' },
      },
      {
        name: 'Expenditure',
        type: 'bar',
        barMaxWidth: 18,
        itemStyle: { color: '#91cc75', borderRadius: [3, 3, 0, 0] },
        data: chartData.expenditure,
        emphasis: { focus: 'series' },
      },
      {
        name: 'Utilization %',
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: { color: '#f59e0b', width: 3 },
        itemStyle: { color: '#f59e0b' },
        data: chartData.utilization,
        emphasis: { focus: 'series' },
      },
    ],
    dataZoom: needsZoom
      ? [
          { type: 'inside', startValue: 0, endValue: visibleCount - 1, zoomOnMouseWheel: false },
          {
            type: 'slider',
            startValue: 0,
            endValue: visibleCount - 1,
            height: 20,
            bottom: 4,
            showDetail: false,
            brushSelect: false,
          },
        ]
      : [],
  }

  const onEvents = {
    click: params => {
      if (params.componentType === 'series') {
        setSelectedState(chartData.states[params.dataIndex])
      }
    },
  }

  // Show message when no data is available
  if (chartData.states.length === 0) {
    return (
      <EmptyState
        title="State allocation data unavailable"
        description="Unable to load state-wise allocation and expenditure data"
      />
    )
  }

  return (
    <div className="min-w-0">
      {/* State filter controls */}
      <div className="mb-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={showStateSelector ? 'secondary' : 'outline'}
            aria-expanded={showStateSelector}
            aria-controls="state-allocation-selector"
            onClick={() => setShowStateSelector(!showStateSelector)}
          >
            {showStateSelector ? 'Hide' : 'Select'} States
          </Button>
          <Button size="sm" variant="outline" onClick={() => handleQuickSelect('top10')}>
            Top 10
          </Button>
          <Button size="sm" variant="outline" onClick={() => handleQuickSelect('bottom10')}>
            Bottom 10
          </Button>
          <Button size="sm" variant="ghost" onClick={handleReset}>
            Reset ({selectedStates.length === 0 ? 'All' : selectedStates.length})
          </Button>
          {selectedStates.length > 0 && (
            <span className="text-xs text-muted-foreground">
              Showing {selectedStates.length} of {allStates.length} states
            </span>
          )}
        </div>

        {showStateSelector && (
          <div id="state-allocation-selector" className="space-y-2">
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={handleSelectAll}>
                Select All
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelectedStates([])}>
                Clear All
              </Button>
            </div>
            <div className="grid max-h-52 grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-1 overflow-y-auto rounded-md border p-2">
              {allStates.map(state => {
                const checked = selectedStates.includes(state)
                return (
                  <label
                    key={state}
                    className={cn(
                      'flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted',
                      checked && 'bg-primary/10'
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleStateToggle(state)}
                      className="h-4 w-4 shrink-0 accent-[hsl(var(--primary))]"
                    />
                    <span className="min-w-0">{state}</span>
                  </label>
                )
              })}
            </div>
          </div>
        )}
      </div>

      <h3 className="mb-2 font-sans text-sm font-semibold text-foreground">{title}</h3>

      <ReactECharts
        option={option}
        notMerge={true}
        style={{ height: isMobile ? '380px' : 'clamp(420px, 50vh, 560px)', width: '100%' }}
        opts={{ renderer: 'svg' }}
        onEvents={onEvents}
      />
      <p className="mt-2 text-center text-xs text-muted-foreground">
        {selectedState ? (
          <>
            Selected:{' '}
            <Link
              to={`/mplads/states/${stateSlug(selectedState)}`}
              className="font-medium text-primary hover:underline"
            >
              {selectedState}
            </Link>{' '}
            · open the state page for its MPs and projects
          </>
        ) : needsZoom ? (
          'Drag the slider below the chart to see more states. Click a state to select it.'
        ) : (
          'Click a state to select it.'
        )}
      </p>
    </div>
  )
}

export default StateAllocationChart
