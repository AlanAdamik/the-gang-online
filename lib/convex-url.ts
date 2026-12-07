export function isValidConvexUrl(url: string | undefined, allowLocal = process.env.NODE_ENV === 'development'): boolean {
  if (!url) return false

  try {
    const parsed = new URL(url)
    if (parsed.protocol === 'https:') return true
    return allowLocal && parsed.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)
  } catch {
    return false
  }
}
