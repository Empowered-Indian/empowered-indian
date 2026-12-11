import { useEffect, useRef, useState } from 'react'
import { Download, FileText, Database, ChevronDown, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useFilters } from '../../../../contexts/FilterContext'
import { useAnalytics } from '../../../../hooks/useAnalytics'

const ExportButton = ({
  type = 'completed-works', // 'completed-works', 'recommended-works', 'expenditures', 'mp-summary'
  additionalFilters = {},
  data = null, // For JSON export
  label,
  variant = 'primary', // 'primary', 'secondary', 'dropdown'
}) => {
  const [isExporting, setIsExporting] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const { filters } = useFilters()
  const { trackExport } = useAnalytics()
  const containerRef = useRef<HTMLDivElement>(null)

  // Close the menu on outside click or Escape
  useEffect(() => {
    if (!showDropdown) return undefined
    const onDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setShowDropdown(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowDropdown(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [showDropdown])

  const handleExport = async exportType => {
    setIsExporting(true)

    try {
      const {
        exportCompletedWorks,
        exportRecommendedWorks,
        exportExpenditures,
        exportMPSummary,
        exportAsJSON,
        getCurrentFilters,
      } = await import('../../../../utils/exportUtils')
      const currentFilters = getCurrentFilters(filters)
      const combinedFilters = { ...currentFilters, ...additionalFilters }

      // Estimate record count for analytics
      const estimatedRecords = data
        ? Array.isArray(data)
          ? data.length
          : Object.keys(data).length
        : 0

      switch (exportType) {
        case 'completed-works':
          await exportCompletedWorks(combinedFilters)
          trackExport('completed_works', 'csv', estimatedRecords)
          break
        case 'recommended-works':
          await exportRecommendedWorks(combinedFilters)
          trackExport('recommended_works', 'csv', estimatedRecords)
          break
        case 'expenditures':
          await exportExpenditures(combinedFilters)
          trackExport('expenditures', 'csv', estimatedRecords)
          break
        case 'mp-summary':
          await exportMPSummary(combinedFilters)
          trackExport('mp_summary', 'csv', estimatedRecords)
          break
        case 'json':
          if (data) {
            const filename = `${exportType}_${new Date().toISOString().split('T')[0]}.json`
            exportAsJSON(data, filename)
            trackExport('current_data', 'json', estimatedRecords)
          }
          break
        default:
          console.warn('Unknown export type:', exportType)
      }
    } catch (error) {
      console.error('Export failed:', error)
    } finally {
      setIsExporting(false)
      setShowDropdown(false)
    }
  }

  if (variant === 'dropdown') {
    return (
      <div ref={containerRef} className="relative inline-block">
        <Button
          className="group"
          aria-expanded={showDropdown}
          aria-haspopup="menu"
          onClick={() => setShowDropdown(!showDropdown)}
          disabled={isExporting}
          variant="outline"
        >
          <Download aria-hidden="true" />
          <span>{label || 'Export'}</span>
          <ChevronDown
            aria-hidden="true"
            className="text-muted-foreground transition-transform group-aria-expanded:rotate-180"
          />
        </Button>

        {showDropdown && (
          <div
            role="menu"
            className="absolute left-0 top-full z-[100] mt-1 flex min-w-[200px] flex-col overflow-hidden rounded-md border bg-popover p-1 shadow-lg md:left-auto md:right-0"
          >
            <Button
              role="menuitem"
              className="h-9 justify-start px-3 font-normal [&_svg]:text-muted-foreground"
              onClick={() => handleExport('completed-works')}
              disabled={isExporting}
              variant="ghost"
            >
              <FileText aria-hidden="true" />
              <span>Completed Works (CSV)</span>
            </Button>
            <Button
              role="menuitem"
              className="h-9 justify-start px-3 font-normal [&_svg]:text-muted-foreground"
              onClick={() => handleExport('recommended-works')}
              disabled={isExporting}
              variant="ghost"
            >
              <FileText aria-hidden="true" />
              <span>Recommended Works (CSV)</span>
            </Button>
            <Button
              role="menuitem"
              className="h-9 justify-start px-3 font-normal [&_svg]:text-muted-foreground"
              onClick={() => handleExport('expenditures')}
              disabled={isExporting}
              variant="ghost"
            >
              <FileText aria-hidden="true" />
              <span>Expenditures (CSV)</span>
            </Button>
            <Button
              role="menuitem"
              className="h-9 justify-start px-3 font-normal [&_svg]:text-muted-foreground"
              onClick={() => handleExport('mp-summary')}
              disabled={isExporting}
              variant="ghost"
            >
              <FileText aria-hidden="true" />
              <span>MP Summary (CSV)</span>
            </Button>
            {data && (
              <Button
                role="menuitem"
                className="h-9 justify-start px-3 font-normal [&_svg]:text-muted-foreground"
                onClick={() => handleExport('json')}
                disabled={isExporting}
                variant="ghost"
              >
                <Database aria-hidden="true" />
                <span>Current Data (JSON)</span>
              </Button>
            )}
          </div>
        )}
      </div>
    )
  }

  const getButtonLabel = () => {
    if (label) return label

    switch (type) {
      case 'completed-works':
        return 'Export Completed Works'
      case 'recommended-works':
        return 'Export Recommended Works'
      case 'expenditures':
        return 'Export Expenditures'
      case 'mp-summary':
        return 'Export MP Summary'
      default:
        return 'Export Data'
    }
  }

  return (
    <Button
      onClick={() => handleExport(type)}
      disabled={isExporting}
      title={isExporting ? 'Exporting...' : `Export as CSV`}
      variant={variant === 'secondary' ? 'outline' : 'default'}
    >
      {isExporting ? (
        <>
          <LoaderCircle className="animate-spin" aria-hidden="true" />
          <span>Exporting...</span>
        </>
      ) : (
        <>
          <Download aria-hidden="true" />
          <span>{getButtonLabel()}</span>
        </>
      )}
    </Button>
  )
}

export default ExportButton
