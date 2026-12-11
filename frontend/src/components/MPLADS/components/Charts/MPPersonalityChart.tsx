import ReactECharts from './EChart'
import { useMemo } from 'react'
import { useResponsive } from '../../../../hooks/useMediaQuery'
import { Section } from '@/components/common/page'
import {
  getUtilizationLevel,
  UTILIZATION_COLORS,
  UTILIZATION_LEVEL_LABELS,
  UTILIZATION_LEVEL_RANGES,
  type UtilizationLevel,
} from '@/utils/utilization'

const LEVELS: UtilizationLevel[] = ['high', 'medium', 'low']

type Group = {
  level: UtilizationLevel
  name: string
  value: number
  percentage: string
  avgUtilization: string
  description: string
  mps: { name: string; utilization: string; state: string }[]
}

// Groups MPs by the site-wide fund-utilization levels (80% / 50%), so this chart
// agrees with the colours and labels used on every other page.
const groupMPs = (rawData: any[]): Group[] => {
  if (!Array.isArray(rawData) || rawData.length === 0) return []
  const buckets = Object.fromEntries(
    LEVELS.map(level => [level, { total: 0, sum: 0, mps: [] as Group['mps'] }])
  ) as Record<UtilizationLevel, { total: number; sum: number; mps: Group['mps'] }>

  rawData.forEach(mp => {
    const utilization = Number(mp.utilizationPercentage) || 0
    const bucket = buckets[getUtilizationLevel(utilization)]
    bucket.total += 1
    bucket.sum += utilization
    bucket.mps.push({
      name: mp.mpName || mp.name,
      utilization: utilization.toFixed(1),
      state: mp.state,
    })
  })

  return LEVELS.filter(level => buckets[level].total > 0).map(level => {
    const b = buckets[level]
    return {
      level,
      name: UTILIZATION_LEVEL_LABELS[level],
      value: b.total,
      percentage: ((b.total / rawData.length) * 100).toFixed(1),
      avgUtilization: (b.sum / b.total).toFixed(1),
      description: `${UTILIZATION_LEVEL_RANGES[level]} fund utilization`,
      mps: b.mps.slice(0, 5),
    }
  })
}

const MPPersonalityChart = ({ data, title = 'Fund Utilization Pattern Analysis' }) => {
  const responsive = useResponsive()
  const chartData = useMemo(() => groupMPs(data), [data])
  const total = Array.isArray(data) ? data.length : 0

  const option = useMemo(
    () => ({
      aria: { enabled: true },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        confine: true,
        formatter: (params: any) => {
          const item = chartData.find(d => d.name === params[0]?.name)
          if (!item) return ''
          const examples = item.mps
            .slice(0, 3)
            .map(mp => `• ${mp.name} (${mp.state}): ${mp.utilization}%`)
            .join('<br/>')
          return `<div style="max-width:280px">
              <strong>${item.name}</strong> <span style="color:#64748b">(${item.description})</span><br/>
              MPs: <strong>${item.value} (${item.percentage}%)</strong><br/>
              Avg utilization: <strong>${item.avgUtilization}%</strong>
              ${examples ? `<div style="margin-top:6px;font-size:11px">${examples}</div>` : ''}
            </div>`
        },
      },
      grid: { left: 8, right: 8, top: 36, bottom: 8, containLabel: true },
      xAxis: {
        type: 'category',
        data: chartData.map(item => item.name),
        axisLabel: {
          fontSize: responsive.isMobile ? 11 : 12,
          interval: 0,
          color: '#334155',
          fontFamily: 'Outfit, sans-serif',
        },
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisTick: { alignWithLabel: true },
      },
      yAxis: {
        type: 'value',
        axisLabel: { fontSize: 11, color: '#64748b', formatter: '{value}%' },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      series: [
        {
          name: 'Share of MPs',
          type: 'bar',
          barMaxWidth: 72,
          barWidth: responsive.isMobile ? '55%' : '45%',
          data: chartData.map(item => ({
            name: item.name,
            value: parseFloat(item.percentage),
            itemStyle: { color: UTILIZATION_COLORS[item.level], borderRadius: [4, 4, 0, 0] },
          })),
          label: {
            show: true,
            position: 'top',
            fontSize: 12,
            fontWeight: 600,
            color: '#0f172a',
            formatter: (params: any) => {
              const item = chartData.find(d => d.name === params.name)
              return `${params.value}% (${item ? item.value : 0})`
            },
          },
        },
      ],
    }),
    [chartData, responsive.isMobile]
  )

  return (
    <Section card={false} title={title} description={`Total MPs Analyzed: ${total}`}>
      {chartData.length === 0 ? (
        <div className="flex h-[360px] flex-col items-center justify-center text-center text-sm text-muted-foreground">
          <p className="mb-1 font-medium text-foreground">MP personality data unavailable</p>
          <p className="text-xs">MP fund utilization data needed for performance analysis</p>
        </div>
      ) : (
        <>
          <ReactECharts
            option={option}
            style={{ height: responsive.isSmallMobile ? '320px' : '360px', width: '100%' }}
            opts={{ renderer: 'svg' }}
            notMerge={true}
            lazyUpdate={true}
          />
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            {chartData.map(item => (
              <li key={item.level} className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: UTILIZATION_COLORS[item.level] }}
                />
                <span>
                  <span className="font-medium text-foreground">{item.name}</span>:{' '}
                  {item.description}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Section>
  )
}

export default MPPersonalityChart
