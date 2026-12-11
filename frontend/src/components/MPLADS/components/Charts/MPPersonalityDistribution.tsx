import { useEffect, useState } from 'react'
import ReactECharts from './EChart'
import {
  getUtilizationLevel,
  UTILIZATION_COLORS,
  UTILIZATION_LEVEL_LABELS,
  UTILIZATION_LEVEL_RANGES,
  type UtilizationLevel,
} from '@/utils/utilization'

import { PERSONALITY_CHART_HEIGHT, PERSONALITY_FOOTER_HEIGHT } from '../Detail/chartSizes'

type Group = { name: string; value: number; color: string; description: string }

const LEVELS: UtilizationLevel[] = ['high', 'medium', 'low']
const NO_SPENDING = 'No spending recorded'

// Groups a state's MPs by the site-wide utilization levels (80% / 50%), plus MPs
// with no recorded spending at all.
const groupMPs = (mps: any[]): Group[] => {
  const counts: Record<string, number> = { [NO_SPENDING]: 0 }
  LEVELS.forEach(level => (counts[level] = 0))
  mps.forEach(mp => {
    if (!(Number(mp.totalExpenditure) > 0)) counts[NO_SPENDING] += 1
    else counts[getUtilizationLevel(mp.utilizationPercentage)] += 1
  })
  const groups: Group[] = LEVELS.map(level => ({
    name: UTILIZATION_LEVEL_LABELS[level],
    value: counts[level],
    color: UTILIZATION_COLORS[level],
    description: `MPs with ${UTILIZATION_LEVEL_RANGES[level]} fund utilization`,
  }))
  groups.push({
    name: NO_SPENDING,
    value: counts[NO_SPENDING],
    color: '#94a3b8',
    description: 'MPs with no spending recorded yet',
  })
  return groups.filter(g => g.value > 0)
}

const MPPersonalityDistribution = ({
  data,
  title = 'MP performance profiles',
}: {
  data: any[]
  title?: string
}) => {
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768)
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  const chartData = groupMPs(Array.isArray(data) ? data : [])
  const totalMPs = chartData.reduce((sum, item) => sum + item.value, 0)
  const pct = (n: number) => (totalMPs ? ((n / totalMPs) * 100).toFixed(1) : '0')
  const height = isMobile ? PERSONALITY_CHART_HEIGHT.mobile : PERSONALITY_CHART_HEIGHT.desktop

  if (chartData.length === 0) {
    return (
      <div
        className="flex flex-col items-center justify-center gap-1 text-center text-sm text-muted-foreground"
        style={{ height: height + PERSONALITY_FOOTER_HEIGHT }}
      >
        <p className="font-medium text-foreground">No MP performance data available</p>
        <p className="text-xs">MP utilization data is needed for this breakdown</p>
      </div>
    )
  }

  const option = {
    aria: { enabled: true, label: { description: title } },
    tooltip: {
      trigger: 'item',
      confine: true,
      formatter: (params: any) => {
        const item = chartData.find(d => d.name === params.name)
        return `<div style="text-align:left;max-width:200px">
            <strong>${params.name}</strong><br/>
            ${params.value} MPs (${pct(params.value)}%)<br/>
            <span style="font-size:11px;color:#64748b">${item?.description || ''}</span>
          </div>`
      },
    },
    legend: {
      orient: isMobile ? 'horizontal' : 'vertical',
      left: isMobile ? 'center' : '58%',
      bottom: isMobile ? 0 : 'auto',
      top: isMobile ? 'auto' : 'middle',
      itemGap: isMobile ? 8 : 14,
      itemWidth: 12,
      itemHeight: 12,
      icon: 'circle',
      textStyle: { fontSize: 12, color: '#334155', fontFamily: 'Outfit, sans-serif' },
      formatter: (name: string) => {
        const item = chartData.find(d => d.name === name)
        return `${name}  ${item ? item.value : 0} (${pct(item?.value || 0)}%)`
      },
    },
    series: [
      {
        name: 'MPs',
        type: 'pie',
        radius: isMobile ? ['34%', '58%'] : ['45%', '75%'],
        center: isMobile ? ['50%', '38%'] : ['28%', '50%'],
        avoidLabelOverlap: true,
        itemStyle: { borderRadius: 4, borderColor: '#fff', borderWidth: 2 },
        label: { show: false },
        labelLine: { show: false },
        emphasis: {
          label: {
            show: true,
            fontSize: 13,
            fontWeight: 'bold',
            formatter: (params: any) => `${params.value} MPs\n${pct(params.value)}%`,
          },
        },
        data: chartData.map(d => ({ name: d.name, value: d.value, itemStyle: { color: d.color } })),
      },
    ],
  }

  return (
    <div className="w-full min-w-0 overflow-hidden">
      <ReactECharts
        option={option}
        style={{ height: `${height}px`, width: '100%' }}
        opts={{ renderer: 'svg' }}
      />
      <p
        className="flex flex-col items-center justify-center rounded-md bg-muted/60 px-3 text-center text-xs text-muted-foreground"
        style={{ height: PERSONALITY_FOOTER_HEIGHT }}
      >
        <span className="font-medium text-foreground">Total MPs Analyzed: {totalMPs}</span>
        <span>Performance categories based on MPLADS fund utilization rates</span>
      </p>
    </div>
  )
}

export default MPPersonalityDistribution
