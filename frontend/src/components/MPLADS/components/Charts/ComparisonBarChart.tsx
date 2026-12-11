import ReactECharts from './EChart'
import { memo, useEffect, useState } from 'react'
import { useResponsive } from '../../../../hooks/useMediaQuery'
import {
  getResponsiveChartOptions,
  getResponsiveChartDimensions,
} from '../../../../utils/chartHelpers'

type ComparisonSeries = {
  name?: string
  data?: number[]
}

type ComparisonChartData = {
  categories?: string[]
  series?: ComparisonSeries[]
}

type ComparisonBarChartProps = {
  data?: ComparisonChartData
  title?: string
  xAxisLabel?: string
  yAxisLabel?: string
}

const ComparisonBarChart = ({
  data = {},
  title = 'Constituency Performance Comparison',
  xAxisLabel = 'Constituencies',
  yAxisLabel = 'Utilization %',
}: ComparisonBarChartProps) => {
  const responsive = useResponsive()
  // Track the chart's width so each x-axis label can be given exactly the room
  // its bar group has (labels are then cut with "…" instead of overlapping).
  const [containerEl, setContainerEl] = useState<HTMLDivElement | null>(null)
  const [containerWidth, setContainerWidth] = useState(0)
  useEffect(() => {
    const el = containerEl
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(entries => {
      setContainerWidth(Math.round(entries[0].contentRect.width))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [containerEl])
  const chartData = {
    categories: Array.isArray(data?.categories) ? data.categories : [],
    series: Array.isArray(data?.series) ? data.series : [],
  }
  // Check if data has the correct structure
  const hasValidData = chartData.categories.length > 0 && chartData.series.length > 0

  // Don't render chart if no valid data
  if (!hasValidData) {
    return (
      <div className="comparison-chart-container">
        <div
          style={{
            minHeight: '300px',
            maxHeight: '500px',
            height: 'clamp(300px, 40vh, 500px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#666',
            fontSize: '16px',
          }}
        >
          No data available for comparison
        </div>
      </div>
    )
  }

  const baseOption = {
    title: {
      text: title,
      left: 'center',
      top: 10,
      textStyle: {
        fontSize: 18,
        fontWeight: 'bold',
      },
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'shadow',
      },
      formatter: function (params: any[]) {
        let tooltip = params[0].name + '<br/>'
        params.forEach(item => {
          tooltip += `${item.marker} ${item.seriesName}: ${item.value}%<br/>`
        })
        return tooltip
      },
    },
    legend: {
      data: chartData.series.map((s, index) => s.name || `Series ${index + 1}`),
      top: 40,
      type: 'scroll',
    },
    toolbox: {
      feature: {
        magicType: {
          type: ['line', 'bar'],
          title: {
            line: 'Line',
            bar: 'Bar',
          },
        },
        restore: {
          title: 'Restore',
        },
        saveAsImage: {
          title: 'Save',
          pixelRatio: 2,
        },
      },
      right: 20,
      top: 10,
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '15%',
      top: '20%',
      containLabel: true,
    },
    xAxis: [
      {
        type: 'category',
        data: chartData.categories,
        axisTick: {
          alignWithLabel: true,
        },
        axisLabel: {
          rotate: responsive.isMobile ? 45 : 30,
          interval: 0,
          fontSize: responsive.isSmallMobile ? 9 : 11,
        },
        name: xAxisLabel,
        nameLocation: 'middle',
        nameGap: 60,
      },
    ],
    yAxis: [
      {
        type: 'value',
        name: yAxisLabel,
        nameLocation: 'middle',
        nameGap: 50,
        min: 0,
        max: 100,
        axisLabel: {
          formatter: '{value}%',
          fontSize: responsive.isSmallMobile ? 9 : 11,
        },
      },
    ],
    series: chartData.series.map((serie, index) => ({
      name: serie.name || `Series ${index + 1}`,
      type: 'bar',
      barGap: 0,
      emphasis: {
        focus: 'series',
      },
      itemStyle: {
        color: index === 0 ? '#5470c6' : index === 1 ? '#91cc75' : '#fac858',
      },
      data: Array.isArray(serie.data) ? serie.data : [],
      barMaxWidth: responsive.isMobile ? (responsive.isSmallMobile ? 15 : 20) : 30,
    })),
  }

  // Apply responsive optimizations
  const option = getResponsiveChartOptions(baseOption, {
    isMobile: responsive.isMobile,
    isSmallMobile: responsive.isSmallMobile,
    isTouchDevice: responsive.isTouchDevice,
  })

  // Readable x-axis labels at every width: horizontal (no rotation), each
  // label limited to its own slot, and the axis titles placed outside the
  // label area so they never sit on top of the labels.
  const categoryCount = Math.max(chartData.categories.length, 1)
  const plotWidth = Math.max((containerWidth || 600) - 80, 120)
  const labelWidth = Math.max(Math.floor(plotWidth / categoryCount) - 8, 48)
  const labelFontSize = responsive.isSmallMobile ? 10 : 11
  const xAxisOpt = Array.isArray(option.xAxis) ? option.xAxis[0] : option.xAxis
  const yAxisOpt = Array.isArray(option.yAxis) ? option.yAxis[0] : option.yAxis
  Object.assign(xAxisOpt, {
    nameGap: 2 * (labelFontSize + 4) + 18,
    nameTextStyle: { fontSize: labelFontSize, color: '#64748b' },
  })
  xAxisOpt.axisLabel = {
    ...xAxisOpt.axisLabel,
    rotate: 0,
    interval: 0,
    margin: 8,
    fontSize: labelFontSize,
    lineHeight: labelFontSize + 4,
    width: labelWidth,
    overflow: 'truncate',
    ellipsis: '…',
  }
  Object.assign(yAxisOpt, {
    nameGap: 40,
    nameTextStyle: { fontSize: labelFontSize, color: '#64748b' },
  })
  option.grid = {
    left: 28,
    right: 16,
    // Title and legend sit above the plot at every width.
    top: 80,
    bottom: 36,
    containLabel: true,
  }

  // Get responsive dimensions
  const chartDimensions = getResponsiveChartDimensions({
    isMobile: responsive.isMobile,
    isSmallMobile: responsive.isSmallMobile,
    aspectRatio: 1.4,
  })

  return (
    <div
      ref={setContainerEl}
      className="comparison-chart-container"
      style={{
        width: '100%',
        overflow: 'hidden',
      }}
    >
      <ReactECharts
        option={option}
        style={chartDimensions.style}
        opts={{
          renderer: responsive.isMobile ? 'svg' : 'canvas',
          devicePixelRatio: responsive.isMobile ? 2 : 1,
        }}
        notMerge={true}
        lazyUpdate={true}
      />

      {/* Mobile scroll hint */}
      {responsive.isMobile && chartData.categories && chartData.categories.length > 6 && (
        <div
          style={{
            textAlign: 'center',
            fontSize: '12px',
            color: '#64748b',
            marginTop: '8px',
            padding: '4px',
          }}
        >
          Swipe or scroll to view more data points
        </div>
      )}
    </div>
  )
}

export default memo(ComparisonBarChart)
