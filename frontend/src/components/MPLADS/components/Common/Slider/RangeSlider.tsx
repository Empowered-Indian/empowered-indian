import { useState, useEffect, useRef, useCallback } from 'react'
import { Slider } from '@/components/ui/slider'

/**
 * RangeSlider Component
 *
 * A dual-handle range slider component using shadcn's Slider (Radix UI)
 * with debounced onChange and custom formatting.
 *
 * Features:
 * - Dual handles powered by shadcn/Radix UI
 * - Debounced onChange (300ms) to prevent excessive API calls
 * - Custom value formatting
 * - Full accessibility via Radix UI
 *
 * @param {Object} props
 * @param {number} props.min - Minimum value of the range
 * @param {number} props.max - Maximum value of the range
 * @param {Array} props.value - Current value as [minValue, maxValue]
 * @param {Function} props.onChange - Callback function with debounced updates (300ms delay)
 * @param {Function} props.format - Function to format display values (default: toString)
 * @param {string} props.label - Accessible label for the slider
 * @param {number} props.step - Increment size (default: 1)
 * @param {boolean} props.disabled - Whether the slider is disabled (default: false)
 * @param {string} props.className - Additional CSS classes
 */
const RangeSlider = ({
  min = 0,
  max = 100,
  value = [min, max],
  onChange,
  format = val => val.toString(),
  formatValue,
  label = 'Range Slider',
  step = 1,
  disabled = false,
  className = '',
  debounceDelay = 300,
}: any) => {
  // Internal state for immediate UI updates
  const [internalValue, setInternalValue] = useState(value)
  const debounceTimerRef = useRef(null)

  // Sync with the parent only when the numbers change: parents often pass a new
  // array literal every render, which would otherwise snap the handle back mid-drag.
  const [valueMin, valueMax] = value
  useEffect(() => {
    setInternalValue([valueMin, valueMax])
  }, [valueMin, valueMax])

  // Debounced onChange function
  const debouncedOnChange = useCallback(
    newValue => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
      }

      debounceTimerRef.current = setTimeout(() => {
        if (onChange) {
          onChange(newValue)
        }
      }, debounceDelay)
    },
    [onChange, debounceDelay]
  )

  const formatDisplay = formatValue || format

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
      }
    }
  }, [])

  // Handle value change from slider
  const handleValueChange = useCallback(
    newValue => {
      setInternalValue(newValue)
      debouncedOnChange(newValue)
    },
    [debouncedOnChange]
  )

  return (
    <div className={`range-slider ${className}`}>
      {/* Value display */}
      <div className="range-slider__values mb-1 flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-foreground">{label}</span>
        <span className="text-sm tabular-nums text-muted-foreground">
          {formatDisplay(internalValue[0])} – {formatDisplay(internalValue[1])}
        </span>
      </div>

      {/* Slider component */}
      <Slider
        min={min}
        max={max}
        step={step}
        value={internalValue}
        onValueChange={handleValueChange}
        disabled={disabled}
        minStepsBetweenThumbs={1}
        thumbLabels={[`${label} minimum`, `${label} maximum`]}
        className="range-slider__container"
      />
    </div>
  )
}

export default RangeSlider
