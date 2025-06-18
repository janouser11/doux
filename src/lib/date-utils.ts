/**
 * Utility function to parse date strings as local dates (avoiding timezone issues)
 *
 * When we receive a date string like "2025-06-17" from Claude or the database,
 * parsing it with new Date() creates a UTC date object, which can cause timezone
 * issues when comparing with local time. This function ensures dates are always
 * parsed in the local timezone.
 *
 * @param dateString - Date string in YYYY-MM-DD format
 * @returns Date object in local timezone
 */
export function parseLocalDate(dateString: string): Date {
  const dateParts = dateString.split('-');
  return new Date(parseInt(dateParts[0]), parseInt(dateParts[1]) - 1, parseInt(dateParts[2]));
}
