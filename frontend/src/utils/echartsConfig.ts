// Tree-shaken ECharts setup shared by every chart in the app.
// Import `echarts` from here (never from 'echarts' directly). React charts should use
// components/MPLADS/components/Charts/EChart.tsx, which binds echarts-for-react's core to it.
//
// Every series type / component used by any option object must be registered below:
// an unregistered type renders nothing (only a console warning in development).

// Core module
import * as echarts from 'echarts/core'

// Series types: bar/line (Dashboard, Compare, MagicType switch), pie
// (MPPersonalityDistribution)
import { BarChart, LineChart, PieChart } from 'echarts/charts'

// Components
import {
  GridComponent,
  TooltipComponent, // also installs axisPointer (tooltip.axisPointer / xAxis.axisPointer)
  TitleComponent,
  LegendComponent, // plain + scroll legends
  ToolboxComponent, // dataView, magicType, restore, saveAsImage features
  // StateAllocationChart uses an inside zoom plus a slider (a dataZoom entry without a
  // `type` defaults to 'slider'), so register both.
  DataZoomComponent,
} from 'echarts/components'

// Renderers: charts use both `renderer: 'svg'` and `renderer: 'canvas'`
import { CanvasRenderer, SVGRenderer } from 'echarts/renderers'

echarts.use([
  BarChart,
  LineChart,
  PieChart,
  GridComponent,
  TooltipComponent,
  TitleComponent,
  LegendComponent,
  ToolboxComponent,
  DataZoomComponent,
  CanvasRenderer,
  SVGRenderer,
])

// Export the configured echarts
export default echarts

// Export utility functions for chart management
export const disposeChart = chartInstance => {
  if (chartInstance && typeof chartInstance.dispose === 'function') {
    chartInstance.dispose()
  }
}

export const resizeChart = chartInstance => {
  if (chartInstance && typeof chartInstance.resize === 'function') {
    chartInstance.resize()
  }
}

// Default chart options for consistent styling
export const defaultChartOptions = {
  textStyle: {
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  },
  color: [
    '#5B8FF9',
    '#61DDAA',
    '#65789B',
    '#F6BD16',
    '#7262FD',
    '#78D3F8',
    '#9661BC',
    '#F6903D',
    '#008685',
    '#F08BB4',
  ],
  tooltip: {
    trigger: 'axis',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderColor: '#e0e0e0',
    borderWidth: 1,
    textStyle: {
      color: '#333',
    },
    extraCssText: 'box-shadow: 0 2px 8px rgba(0,0,0,0.15);',
  },
  grid: {
    top: 60,
    right: 30,
    bottom: 60,
    left: 60,
    containLabel: true,
  },
  animation: true,
  animationDuration: 1000,
  animationEasing: 'cubicOut',
}

// Helper function to merge default options with custom options
export const mergeChartOptions = (customOptions = {}) => {
  return echarts.util.merge(defaultChartOptions, customOptions, true)
}
