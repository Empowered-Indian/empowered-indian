import React, { useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'

const ExportStatesListAsPdf = React.forwardRef<any, any>(
  ({ filteredStates = [], meta = {}, layout = 'cards' }, ref) => {
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [currentFilteredStates, setCurrentFilteredStates] = useState(filteredStates)

    React.useEffect(() => {
      setCurrentFilteredStates(filteredStates)
    }, [filteredStates])

    React.useImperativeHandle(ref, () => ({
      updateFilteredStates: newStates => {
        setCurrentFilteredStates(newStates)
      },
    }))

    if (!currentFilteredStates || currentFilteredStates.length === 0) {
      return (
        <Button variant="outline" disabled className="gap-2">
          <Download /> No data to export
        </Button>
      )
    }

    const handleClick = async () => {
      setError(null)
      setLoading(true)
      try {
        const fileName = `empowered_indian_mplads_report_${meta.key || 'all'}_${new Date().toISOString().split('T')[0]}.pdf`
        // The PDF renderer is large; load it only when a report is requested.
        const [{ default: StatesListDocument }, { generateAndDownloadPdf }] = await Promise.all([
          import('./pdf/StatesListDocument'),
          import('./pdfGenerator'),
        ])
        await generateAndDownloadPdf(
          <StatesListDocument data={currentFilteredStates} meta={meta} layout={layout} />,
          fileName
        )
      } catch (e) {
        console.error('PDF generation failed', e)
        setError('Failed to generate PDF')
      } finally {
        setLoading(false)
      }
    }

    return (
      <Button variant="default" onClick={handleClick} disabled={loading} className="gap-2">
        <Download />
        {loading ? 'Generating PDF...' : error ? 'Export Failed' : 'Download Report'}
      </Button>
    )
  }
)

export default ExportStatesListAsPdf
