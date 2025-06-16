/**
 * Utility function to format version strings to user-friendly display format
 */
export function formatVersionForDisplay(version: string, environment: string = 'production'): string {
  // Check if already formatted (starts with 'v' and contains spaces)
  if ((version.includes('Beta') || version.includes('beta')) && (version.includes(' ') || version.startsWith('v'))) {
    return version // Already has user-friendly designation
  }
  
  // Convert technical version to user-friendly format
  if (version.includes('-beta')) {
    // Extract major.minor from "1.0.0-beta.1" -> "v1.0 Beta"
    // First, handle the beta part by splitting on '-beta'
    const [versionPart] = version.split('-beta')
    const parts = versionPart.split('.')
    const major = parts[0] || '1'
    const minor = parts[1] || '0'
    
    return `v${major}.${minor} Beta`
  } else if (version.includes('-rc')) {
    // Release candidate: "1.0.0-rc.1" -> "v1.0 RC"
    const [major, minor] = version.split('.')
    return `v${major}.${minor || '0'} RC`
  } else if (environment === 'development') {
    // Development: "1.0.0" -> "v1.0 Dev"
    const [major, minor] = version.split('.')
    return `v${major}.${minor || '0'} Dev`
  } else {
    // Production release: "1.0.0" -> "v1.0"
    const [major, minor] = version.split('.')
    return `v${major}.${minor || '0'}`
  }
}