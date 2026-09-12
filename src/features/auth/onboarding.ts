export function studentIdValidationError(value: string) {
  if (!value) return 'Please enter your student ID.'
  if (!/^\d{6}$/.test(value)) return 'Student ID must be exactly 6 digits, e.g. 717224.'
  return null
}
