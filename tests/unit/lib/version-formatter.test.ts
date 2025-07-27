import { formatVersionForDisplay } from '@/lib/version-formatter';

describe('Version Formatter', () => {
  test('should format beta versions correctly', () => {
    expect(formatVersionForDisplay('1.0.0-beta.1')).toBe('v1.0 Beta');
    expect(formatVersionForDisplay('2.5.0-beta.3')).toBe('v2.5 Beta');
    expect(formatVersionForDisplay('10.15.0-beta.1')).toBe('v10.15 Beta');
  });

  test('should format release candidate versions correctly', () => {
    expect(formatVersionForDisplay('1.0.0-rc.1')).toBe('v1.0 RC');
    expect(formatVersionForDisplay('2.3.0-rc.2')).toBe('v2.3 RC');
  });

  test('should format development versions correctly', () => {
    expect(formatVersionForDisplay('1.0.0', 'development')).toBe('v1.0 Dev');
    expect(formatVersionForDisplay('3.2.0', 'development')).toBe('v3.2 Dev');
  });

  test('should format production versions correctly', () => {
    expect(formatVersionForDisplay('1.0.0', 'production')).toBe('v1.0');
    expect(formatVersionForDisplay('2.5.0', 'production')).toBe('v2.5');
    expect(formatVersionForDisplay('1.0.0')).toBe('v1.0'); // default environment
  });

  test('should handle already formatted versions', () => {
    expect(formatVersionForDisplay('v1.0 Beta')).toBe('v1.0 Beta');
    expect(formatVersionForDisplay('Beta v2.0')).toBe('Beta v2.0');
    expect(formatVersionForDisplay('v1.5 beta')).toBe('v1.5 beta');
  });

  test('should handle edge cases', () => {
    // Single digit versions
    expect(formatVersionForDisplay('1.0.0-beta.1')).toBe('v1.0 Beta');

    // Missing minor version (graceful fallback)
    expect(formatVersionForDisplay('1-beta.1')).toBe('v1.0 Beta');

    // Empty or undefined minor
    expect(formatVersionForDisplay('5.0.0-beta.2')).toBe('v5.0 Beta');
  });

  test('should prioritize user-friendly formats', () => {
    // The current package.json version should become user-friendly
    expect(formatVersionForDisplay('1.0.0-beta.1')).toBe('v1.0 Beta');
  });
});
