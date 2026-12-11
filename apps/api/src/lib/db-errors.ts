export function isUniqueViolation(err: unknown) {
  return (err as { errno?: string })?.errno === '23505'
}