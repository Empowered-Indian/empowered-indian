import { useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useMPWorks } from '../hooks/useApi'

const ExportMPsDetailAsPdf = ({ mpData }: any) => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const mpComWorksParams = {
    state: mpData?.state || '',
    constituency: mpData?.constituency || '',
    status: 'completed',
  }

  const mpRecWorksParams = {
    state: mpData?.state || '',
    constituency: mpData?.constituency || '',
    status: 'recommended',
  }

  const completedWorks = useMPWorks(mpData.id, mpComWorksParams)
  const recommendedWorks = useMPWorks(mpData.id, mpRecWorksParams)

  const data = {
    mp: mpData,
    completedWorks: completedWorks?.data?.data ? completedWorks?.data?.data : completedWorks?.data,
    recommendedWorks: recommendedWorks?.data?.data
      ? recommendedWorks?.data?.data
      : recommendedWorks?.data,
  }

  // Removed console.log for production

  if (!data) {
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
      const fileName = `empowered_indian_mp_detail_${data.mp?.name?.replace(/\s+/g, '_') || 'mp'}_${new Date().toISOString().split('T')[0]}.pdf`
      // The PDF renderer is large; load it only when a report is requested.
      const [{ default: MPDetailDocument }, { generateAndDownloadPdf }] = await Promise.all([
        import('./pdf/MPDetailDocument'),
        import('./pdfGenerator'),
      ])
      await generateAndDownloadPdf(<MPDetailDocument data={data} />, fileName)
    } catch (e) {
      console.error('PDF generation failed', e)
      setError('Failed to generate PDF')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button variant="outline" onClick={handleClick} disabled={loading} className="gap-2">
      <Download />
      {loading ? 'Generating PDF...' : error ? 'Export Failed' : 'Download Report'}
    </Button>
  )
}

export default ExportMPsDetailAsPdf
