// PDF document for the MP detail export. Loaded on demand (it pulls in
// @react-pdf/renderer), so keep it out of page-level imports.
import { Document, Page, Text, View, StyleSheet, Image, Link } from '@react-pdf/renderer'
import { formatINRCompactPlain as formatINRCompact } from '../formatters'
import { createBaseStyles, createExtendedStyles, colors } from '../pdfUIStyles'
import {
  PaymentIcon,
  ChartIcon,
  CompletedWorkIcon,
  RecommendedWorkIcon,
  MPIcon,
} from '../../assets/svgIcon'

const baseStyles = createBaseStyles(StyleSheet)
const extendedStyles = createExtendedStyles(StyleSheet)
const styles = { ...baseStyles, ...extendedStyles }

const MPDetailDocument = ({ data }: any) => {
  const timestamp = new Date().toLocaleString()
  const mp = data.mp || {}

  // Get current URL for checkout link
  const currentUrl = `${window.location.origin}${window.location.pathname}`
  const completedWorksData = data.completedWorks || {}
  const recommendedWorksData = data.recommendedWorks || {}
  const allocatedAmount = mp.allocatedAmount || 0
  const totalExpenditure = mp.totalExpenditure || 0
  const totalRecommendedAmount = mp.totalRecommendedAmount || 0
  const utilizationPercentage = mp.utilizationPercentage || 0
  const expenditurePercentage = mp.expenditurePercentage || 0
  const completionRate = mp.completionRate || 0
  const unmatchedSpending = mp.inProgressPayments
  const unmatchedShare = mp.paymentGapPercentage
  const hasSpendingMatchData =
    Number.isFinite(totalExpenditure) &&
    totalExpenditure > 0 &&
    Number.isFinite(unmatchedSpending) &&
    unmatchedSpending >= 0 &&
    Number.isFinite(unmatchedShare) &&
    unmatchedShare >= 0
  const unmatchedShareLabel = !hasSpendingMatchData
    ? 'Not available'
    : unmatchedShare === 0
      ? '0%'
      : unmatchedShare < 0.05
        ? '<0.1%'
        : `${unmatchedShare.toFixed(1)}%`
  const isLegacyMetrics = mp.utilizationDefinition === 'vendor_expenditure_legacy'
  const balanceAmount = isLegacyMetrics
    ? (mp.unspentAmount ?? 0)
    : (mp.unpaidBalance ?? Math.max(totalRecommendedAmount - totalExpenditure, 0))
  const pendingWorks = mp.pendingWorks || 0

  const utilizationColor =
    utilizationPercentage >= 80
      ? colors.success
      : utilizationPercentage >= 50
        ? colors.warning
        : colors.accent
  const completionColor =
    completionRate >= 80 ? colors.success : completionRate >= 50 ? colors.warning : colors.accent
  // Get works arrays - handle both direct payload structure and nested structure
  let completedWorks = completedWorksData.works || completedWorksData.completedWorks || []
  let recommendedWorks = recommendedWorksData.works || recommendedWorksData.recommendedWorks || []

  // Sort completed works by finalAmount (highest first) and take top 5
  let completedWorksSliced = completedWorks.slice(0, 5)

  // Sort recommended works by recommendedAmount (highest first) and take top 5
  let recommendedWorksSliced = recommendedWorks.slice(0, 5)

  // Helper functions to get consistent data from works
  const getWorkAmount = work => work.finalAmount || work.recommendedAmount || work.totalPaid || 0
  const getWorkDate = work => work.completedDate || work.recommendationDate || work.date

  // Combine all works for stats calculation
  const allWorks = [...completedWorks, ...recommendedWorks]

  const categoryStats: Record<string, any> = {}
  allWorks.forEach(work => {
    const category = work.workCategory || 'Normal/Others'
    const amount = getWorkAmount(work)
    if (!categoryStats[category]) {
      categoryStats[category] = { count: 0, totalCost: 0 }
    }
    categoryStats[category].count++
    categoryStats[category].totalCost += amount
  })

  // Group works by year
  const yearlyStats: Record<string, any> = {}
  allWorks.forEach(work => {
    const date = getWorkDate(work)
    const year = date ? new Date(date).getFullYear().toString() : 'Unknown'
    const amount = getWorkAmount(work)
    if (!yearlyStats[year]) {
      yearlyStats[year] = { count: 0, totalCost: 0 }
    }
    yearlyStats[year].count++
    yearlyStats[year].totalCost += amount
  })

  // Prepare yearly data for chart
  const yearlyData = Object.entries(yearlyStats as Record<string, any>)
    .map(([year, stats]) => ({
      _id: year,
      totalAmount: (stats as any).totalCost,
      transactionCount: (stats as any).count,
    }))
    .sort((a, b) => Number(a._id) - Number(b._id))

  const maxYearlyCount = Math.max(...yearlyData.map(y => y.transactionCount || 0))
  const maxYearlyAmount = Math.max(...yearlyData.map(y => y.totalAmount || 0))

  return (
    <Document>
      {/* First Page - MP Overview and Completed Works */}
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerGradient} />
          <View style={styles.headerAccent} />
          <View style={styles.headerRow}>
            <Image
              style={styles.logo}
              src="https://avatars.githubusercontent.com/u/230681844?s=200&v=4"
            />
            <View style={styles.titleBlock}>
              <Text style={styles.title}>Empowered Indian</Text>
              <Text style={styles.subtitle}>MP Performance Report</Text>
              <Text style={[styles.smallText, { marginTop: 2 }]}>
                Transparent • Data-Driven • Impactful
              </Text>
            </View>
            <View style={{ width: '130px' }}>
              <Text style={styles.timestamp}>{timestamp}</Text>
              <Text style={styles.generatedBy}>Generated by Empowered Indian</Text>
            </View>
          </View>
        </View>

        <View style={styles.content}>
          {/* MP Info Header */}
          <View style={styles.summary}>
            <View style={styles.summaryHeader}>
              <MPIcon />
              <Text style={styles.summaryTitle}>{mp.name || 'MP Name'}</Text>
              <Link
                src={currentUrl}
                style={{
                  color: '#007AFF',
                  textDecoration: 'underline',
                  fontSize: 9,
                  marginBottom: 4,
                }}
              >
                <Image
                  src="https://img.icons8.com/?size=100&id=xPX4qmtKvtBp&format=png&color=000000"
                  style={styles.linkIcon}
                />
              </Link>
            </View>
            <Text style={[styles.smallText, { marginBottom: 4 }]}>
              {mp.constituency || 'Constituency'} • {mp.state || 'State'} •{' '}
              {mp.house !== 'Rajya Sabha' ? mp.house : ''}
            </Text>
            {/* Hindi translations if available */}
            {(mp.name_hi || mp.constituency_hi || mp.state_hi) && (
              <Text style={[styles.smallText, { marginBottom: 8, fontSize: 8, color: '#666' }]}>
                {mp.name_hi && mp.name_hi !== mp.name ? `${mp.name_hi} • ` : ''}
                {mp.constituency_hi && mp.constituency_hi !== mp.constituency
                  ? `${mp.constituency_hi} • `
                  : ''}
                {mp.state_hi && mp.state_hi !== mp.state ? mp.state_hi : ''}
              </Text>
            )}

            <View style={styles.summaryGrid}>
              <View style={styles.summaryColumn}>
                <View style={styles.summaryMetric}>
                  <Text style={styles.summaryMetricLabel}>Allocated Amount</Text>
                  <Text style={styles.summaryMetricValue}>{formatINRCompact(allocatedAmount)}</Text>
                  <Text style={styles.summaryMetricSub}>Total MPLADS allocation</Text>
                </View>
                <View style={styles.summaryMetric}>
                  <Text style={styles.summaryMetricLabel}>
                    {isLegacyMetrics ? 'Recommendation Metrics' : 'Amount Recommended'}
                  </Text>
                  <Text style={styles.summaryMetricValue}>
                    {isLegacyMetrics ? 'Pending refresh' : formatINRCompact(totalRecommendedAmount)}
                  </Text>
                  <Text style={styles.summaryMetricSub}>
                    {isLegacyMetrics ? (
                      'Legacy expenditure rate shown separately'
                    ) : (
                      <>
                        <Text style={{ color: utilizationColor }}>
                          {utilizationPercentage.toFixed(1)}%
                        </Text>{' '}
                        MP fund utilization
                      </>
                    )}
                  </Text>
                </View>
              </View>

              <View style={styles.summaryColumn}>
                <View style={styles.summaryMetric}>
                  <Text style={styles.summaryMetricLabel}>Recorded Expenditure</Text>
                  <Text style={styles.summaryMetricValue}>
                    {formatINRCompact(totalExpenditure)}
                  </Text>
                  <Text style={styles.summaryMetricSub}>
                    <Text>{expenditurePercentage.toFixed(1)}%</Text> of allocation
                  </Text>
                </View>
                <View style={styles.summaryMetric}>
                  <Text style={styles.summaryMetricLabel}>Works Completed</Text>
                  <Text style={styles.summaryMetricValue}>{mp.completedWorksCount}</Text>
                  <Text style={styles.summaryMetricSub}>
                    {pendingWorks || 0} works not yet marked complete
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Payment Analysis Section */}
          <View style={styles.paymentAnalysis}>
            <View style={styles.analysisHeader}>
              <PaymentIcon />
              <Text style={styles.analysisTitle}>Payment Analysis</Text>
            </View>
            <View style={styles.analysisGrid}>
              <View style={styles.analysisColumn}>
                <View style={styles.analysisMetric}>
                  <Text style={styles.analysisMetricLabel}>
                    {isLegacyMetrics ? 'Remaining Allocation' : 'Balance Not Yet Paid'}
                  </Text>
                  <Text style={styles.analysisMetricValue}>{formatINRCompact(balanceAmount)}</Text>
                  <Text style={styles.analysisMetricSub}>
                    {isLegacyMetrics ? 'Legacy snapshot' : 'Recommended but not yet paid'}
                  </Text>
                </View>
                <View style={styles.analysisMetric}>
                  <Text style={styles.analysisMetricLabel}>Unmatched spending amount</Text>
                  <Text style={styles.analysisMetricValue}>
                    {hasSpendingMatchData ? formatINRCompact(unmatchedSpending) : 'Not available'}
                  </Text>
                </View>
              </View>
              <View style={styles.analysisColumn}>
                <View style={styles.analysisMetric}>
                  <Text style={styles.analysisMetricLabel}>
                    Spending not matched to completed works
                  </Text>
                  <Text style={styles.analysisMetricValue}>{unmatchedShareLabel}</Text>
                  <Text style={styles.analysisMetricSub}>
                    Share of total recorded spending on works with no matching completion record. A
                    missing match does not mean the work is incomplete or the money is missing.
                  </Text>
                </View>
                <View style={styles.analysisMetric}>
                  <Text style={styles.analysisMetricLabel}>Pending Works</Text>
                  <Text style={styles.analysisMetricValue}>
                    {pendingWorks > 0 ? pendingWorks : 0}
                  </Text>
                  <Text style={styles.analysisMetricSub}>Works awaiting completion</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Yearly Trends */}
          {yearlyData.length > 0 && (
            <View style={styles.chart}>
              <View style={styles.chartHeader}>
                <ChartIcon />
                <Text style={styles.chartTitle}>Yearly Trends</Text>
              </View>
              <View style={styles.chartContainer}>
                {yearlyData.map((yearData, i) => {
                  const count = yearData.transactionCount || 0
                  const amount = yearData.totalAmount || 0
                  const countHeight =
                    maxYearlyCount > 0 ? Math.max(10, (count / maxYearlyCount) * 100) : 10
                  const amountHeight =
                    maxYearlyAmount > 0 ? Math.max(10, (amount / maxYearlyAmount) * 100) : 10
                  return (
                    <View key={i} style={styles.chartBar}>
                      <View style={styles.chartBarGroup}>
                        <View
                          style={[
                            styles.chartBarFill,
                            {
                              height: countHeight,
                              backgroundColor: '#007bff',
                              flex: 1,
                              marginRight: 1,
                            },
                          ]}
                        >
                          <Text style={styles.chartValue}>{count} Works</Text>
                        </View>
                        <View
                          style={[
                            styles.chartBarFill,
                            {
                              height: amountHeight,
                              backgroundColor: '#28a745',
                              flex: 1,
                              marginLeft: 1,
                            },
                          ]}
                        >
                          <Text style={styles.chartValue}>{formatINRCompact(amount)}</Text>
                        </View>
                      </View>
                      <Text style={styles.chartLabel}>{yearData._id}</Text>
                    </View>
                  )
                })}
              </View>
            </View>
          )}
        </View>
      </Page>

      {/* Completed Works - Always show top 5 if available */}
      {completedWorksSliced.length > 0 && (
        <Page size="A4" style={styles.page}>
          <View style={styles.content}>
            <View style={styles.works}>
              <View style={styles.worksHeader}>
                <CompletedWorkIcon />
                <Text style={styles.worksTitle}>Recent Completed Works</Text>
              </View>
              {completedWorksSliced.map((work, i) => (
                <View key={i} style={styles.workItem}>
                  <Text style={styles.workTitle}>{work.workCategory || 'Work'}</Text>
                  <Text style={styles.workDescription}>
                    {work.workDescription || 'No description'}
                  </Text>
                  <View style={styles.workMeta}>
                    <Text style={styles.workMetaItem}>
                      Completed: {new Date(work.completedDate || work.date).toLocaleDateString()}
                    </Text>
                    <Text style={styles.workMetaItem}>
                      Amount: {formatINRCompact(work.finalAmount || 0)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
          {recommendedWorksSliced.length === 0 && (
            <View style={styles.footer}>
              <View style={styles.footerLeft}>
                <Image
                  style={styles.footerLogo}
                  src="https://avatars.githubusercontent.com/u/230681844?s=200&v=4"
                />
                <Text style={[styles.smallText, { marginTop: 2, fontSize: 7 }]}>
                  * Data sourced from official MPLADS records. For latest updates, visit
                  empoweredindian.in
                </Text>
              </View>
            </View>
          )}
        </Page>
      )}

      {/* Recommended Works - Always show top 5 if available */}
      {recommendedWorksSliced.length > 0 && (
        <Page size="A4" style={styles.page}>
          <View style={styles.content}>
            <View style={styles.works}>
              <View style={styles.worksHeader}>
                <RecommendedWorkIcon />
                <Text style={styles.worksTitle}>Top Recommended / In-Progress Works</Text>
              </View>
              {recommendedWorksSliced.map((work, i) => (
                <View key={i} style={styles.workItem}>
                  <Text style={styles.workTitle}>{work.workCategory || 'Work'}</Text>
                  <Text style={styles.workDescription}>
                    {work.workDescription || 'No description'}
                  </Text>
                  <View style={styles.workMeta}>
                    <Text style={styles.workMetaItem}>
                      Recommended:{' '}
                      {new Date(work.recommendationDate || work.date).toLocaleDateString()}
                    </Text>
                    <Text style={styles.workMetaItem}>
                      Amount: {formatINRCompact(work.recommendedAmount || work.totalPaid || 0)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
          {completedWorksSliced.length !== 0 && (
            <View style={styles.footer}>
              <View style={styles.footerLeft}>
                <Image
                  style={styles.footerLogo}
                  src="https://avatars.githubusercontent.com/u/230681844?s=200&v=4"
                />
                <Text style={[styles.smallText, { marginTop: 2, fontSize: 7 }]}>
                  * Data sourced from official MPLADS records. For latest updates, visit
                  empoweredindian.in
                </Text>
              </View>
            </View>
          )}
        </Page>
      )}
    </Document>
  )
}

export default MPDetailDocument
