import EChartsReactCore from 'echarts-for-react/esm/core'
import type { EChartsReactProps } from 'echarts-for-react/esm/types'
import echarts from '../../../../utils/echartsConfig'

// Attribute size-sensor (used by echarts-for-react for autoResize) puts on bound elements.
const SIZE_SENSOR_ATTR = 'size-sensor-id'

/**
 * echarts-for-react core bound to our tree-shaken ECharts build.
 *
 * Also works around an echarts-for-react 3.0.x bug: the size sensor is bound only after
 * the async chart init resolves, but dispose() always calls size-sensor's clear(), which
 * creates an empty sensor and then throws "Cannot read properties of undefined (reading
 * 'disconnect')" if the chart unmounts (or its opts/theme change) before init finished
 * (e.g. navigating away while a chart is loading, or a media-query flip right after mount).
 */
class SafeEChartsCore extends EChartsReactCore {}

const baseDispose = (EChartsReactCore.prototype as any).dispose
;(SafeEChartsCore.prototype as any).dispose = function dispose(this: any) {
  if (this.ele && !this.ele.hasAttribute(SIZE_SENSOR_ATTR)) {
    // No sensor bound yet: only the ECharts instance needs disposing.
    this.echarts.dispose(this.ele)
    return
  }
  baseDispose.call(this)
}

const EChart = (props: Omit<EChartsReactProps, 'echarts'>) => (
  <SafeEChartsCore echarts={echarts} {...props} />
)

export default EChart
