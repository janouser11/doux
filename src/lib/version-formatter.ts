/**
 * Utility function to format version strings to user-friendly display format
 */
export function formatVersionForDisplay(
  version: string,
  environment: string = 'production'
): string {
  // Check if already formatted (contains user-friendly designations with spaces)
  if (
    (version.includes('Beta') ||
      version.includes('beta') ||
      version.includes('RC') ||
      version.includes('Dev')) &&
    version.includes(' ')
  ) {
    return version; // Already has user-friendly designation
  }

  // Validate input - check if version looks like a valid semver or version-like string
  const isValidVersion = /^\d+(\.\d+)?(\.\d+)?/.test(version) || /^\d+-/.test(version);

  // If invalid format, return fallback
  if (!isValidVersion) {
    return 'v1.0';
  }

  // Convert technical version to user-friendly format
  // Check for special designations first (beta, rc) - these take precedence over environment
  if (version.includes('-beta')) {
    // Extract major.minor from "1.0.0-beta.1" or "1-beta.1" -> "v1.0 Beta"
    const [versionPart] = version.split('-beta');
    const parts = versionPart.split('.');
    const major = parts[0] || '1';
    const minor = parts[1] || '0';

    return `v${major}.${minor} Beta`;
  } else if (version.includes('-rc')) {
    // Release candidate: "1.0.0-rc.1" -> "v1.0 RC"
    const [major, minor] = version.split('.');
    return `v${major}.${minor || '0'} RC`;
  } else if (environment === 'development') {
    // Development: "1.0.0" -> "v1.0 Dev" (only if no special designation)
    const [major, minor] = version.split('.');
    return `v${major}.${minor || '0'} Dev`;
  } else {
    // Production release: "1.0.0" -> "v1.0"
    const [major, minor] = version.split('.');
    return `v${major}.${minor || '0'}`;
  }
}
