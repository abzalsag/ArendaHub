/** Formats a date as YYYY-MM-DD in the user's local time zone. */
export function toDateInputValue(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** Returns an error message, or an empty string when the period is valid. */
export function validateRentalDates(
  startDate: string,
  endDate: string,
  today: string,
): string {
  if (!startDate || !endDate) return 'Please select both rental dates.'
  if (startDate < today) return 'Start date cannot be in the past.'
  if (endDate <= startDate) return 'End date must be after start date.'
  return ''
}
