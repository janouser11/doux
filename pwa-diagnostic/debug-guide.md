# PWA DevTools Diagnostic Guide

This guide provides step-by-step instructions for manually inspecting PWA functionality using browser developer tools.

## Chrome DevTools PWA Inspection

### Application Tab Inspection

1. **Open DevTools**
   - Press F12 or Ctrl+Shift+I (Cmd+Option+I on Mac)
   - Navigate to the **Application** tab

2. **Manifest Inspection**
   - Select **Manifest** in the left sidebar
   - Verify all required fields are present:
     - ✅ Name, Short name, Start URL, Display mode
     - ✅ Icons (especially 192x192 and 512x512)
     - ✅ Theme color, Background color
   - Check for warnings or errors in red text
   - Click "Add to homescreen" link to test installation

3. **Service Workers Inspection**
   - Select **Service Workers** in the left sidebar
   - Verify registration status:
     - ✅ Status should be "activated and is running"
     - ✅ Source should point to your SW file
     - ✅ Scope should cover your app
   - Test SW functionality:
     - Click "Update" to force update
     - Click "Unregister" and refresh to test re-registration

4. **Storage Inspection**
   - Check **Local Storage**, **Session Storage**, **IndexedDB**
   - Verify **Cache Storage** contains expected caches
   - Test offline functionality by checking **Application > Storage**

### Console Error Patterns

Common PWA-related errors to look for:

```javascript
// Manifest errors
"Manifest: property 'start_url' ignored, should be same origin as document."
"Manifest: property 'icons' ignored, type array expected."

// Service Worker errors
"Failed to register ServiceWorker: The script has an unsupported MIME type"
"Uncaught (in promise) DOMException: Only secure origins are allowed"

// Installation errors
"Site cannot be installed: no matching service worker detected"
"Site cannot be installed: a service worker with a fetch event is required"
```

### Lighthouse PWA Audit

1. **Run Lighthouse Audit**
   - Go to DevTools > **Lighthouse** tab
   - Select **Progressive Web App** category
   - Click **Generate report**

2. **Interpret Results**
   - **Installable**: Must pass for PWA installation
   - **PWA Optimized**: Recommendations for better UX
   - **Fast and reliable**: Performance requirements

3. **Key PWA Requirements**
   - ✅ Registers a service worker that controls page and start_url
   - ✅ Web app manifest meets the installability requirements
   - ✅ Configured for a custom splash screen
   - ✅ Sets a theme color for the address bar
   - ✅ Content is sized correctly for the viewport
   - ✅ Has a `<meta name="viewport">` tag with width or initial-scale
   - ✅ Provides a valid apple-touch-icon

## Firefox Developer Tools

### PWA Debugging in Firefox

1. **Application Panel**
   - Open DevTools (F12)
   - Go to **Application** tab (if available) or **Storage** tab
   - Check **Manifest** section for validation

2. **Service Worker Debugging**
   - Navigate to `about:debugging#/runtime/this-firefox`
   - Find your origin under **Service Workers**
   - Click **Inspect** to debug the service worker

3. **PWA Installation**
   - Firefox shows install prompt in address bar (+ icon)
   - Check browser console for installation-related messages

### Firefox-Specific Considerations

- Firefox requires user interaction before showing install prompt
- Installation criteria may differ from Chrome
- Check `about:config` for PWA-related preferences

## Safari PWA Debugging

### iOS Safari PWA Support

1. **Web Inspector**
   - Enable **Develop** menu in Safari preferences
   - Connect iOS device and select it from Develop menu
   - Inspect the web app

2. **Add to Home Screen**
   - Safari uses different installation method
   - Share menu > "Add to Home Screen"
   - No beforeinstallprompt event in Safari

3. **iOS-Specific Meta Tags**
   ```html
   <meta name="apple-mobile-web-app-capable" content="yes">
   <meta name="apple-mobile-web-app-status-bar-style" content="default">
   <link rel="apple-touch-icon" href="/icon-192x192.png">
   ```

## Edge DevTools

### PWA Inspection in Edge

1. **Application Tab**
   - Similar to Chrome DevTools
   - Enhanced PWA debugging features
   - Built-in PWA installation testing

2. **PWA Builder Integration**
   - Edge provides PWA optimization suggestions
   - Integration with Microsoft Store for PWA distribution

## Common PWA Installation Issues

### Issue: No Install Prompt Appearing

**Diagnostic Steps:**
1. Check DevTools Console for errors
2. Verify HTTPS/secure context
3. Confirm Service Worker registration
4. Validate manifest file
5. Test user engagement requirements

**Chrome Requirements:**
- Secure context (HTTPS)
- Registered service worker with fetch event
- Valid web app manifest
- User engagement (user has interacted with page)
- Not already installed

### Issue: Service Worker Not Registering

**Diagnostic Steps:**
1. Check file path and MIME type
2. Verify HTTPS requirement
3. Check browser console for specific errors
4. Test service worker scope
5. Validate service worker syntax

### Issue: Manifest Validation Failures

**Common Problems:**
- Invalid JSON syntax
- Missing required fields
- Invalid icon formats or missing files
- Incorrect start_url (must be same origin)
- Invalid display mode values

### Issue: Icons Not Loading

**Diagnostic Steps:**
1. Verify icon file accessibility (HTTP 200)
2. Check correct MIME types (image/png, image/svg+xml)
3. Validate icon sizes in manifest
4. Test icon rendering in different contexts

## Browser-Specific Testing Commands

### Chrome DevTools Console Commands

```javascript
// Test Service Worker registration
navigator.serviceWorker.getRegistration().then(reg => {
  console.log('SW Registration:', reg);
});

// Test manifest parsing
fetch('/manifest.json').then(r => r.json()).then(console.log);

// Test installation eligibility
console.log('beforeinstallprompt available:', !!window.deferredPrompt);

// Test display mode
console.log('Display mode:', window.matchMedia('(display-mode: standalone)').matches);
```

### Firefox Console Commands

```javascript
// Check PWA support
console.log('Service Worker support:', 'serviceWorker' in navigator);
console.log('Web App Manifest support:', 'onappinstalled' in window);

// Test installation event
window.addEventListener('appinstalled', (evt) => {
  console.log('PWA was installed');
});
```

## Automated Testing Integration

### Using PWA Diagnostic Tool

```javascript
// Load the diagnostic tool
<script src="pwa-debugger.js"></script>

// Run comprehensive diagnostic
PWADiagnostic.runPWADiagnostic().then(report => {
  console.log('PWA Diagnostic Report:', report);
});

// Run specific tests
const tests = new PWATestSuite();
tests.runAllTests().then(results => {
  console.log('Test Results:', results);
});
```

### Environment Testing

```javascript
// Test multiple environments
testPWAEnvironments({
  staging: 'https://staging.example.com',
  production: 'https://example.com'
}).then(results => {
  console.log('Environment Results:', results);
});
```

## Performance Considerations

### PWA Performance Metrics

1. **First Contentful Paint (FCP)**: < 2s
2. **Time to Interactive (TTI)**: < 5s
3. **Speed Index**: < 4s
4. **Cumulative Layout Shift (CLS)**: < 0.1

### Service Worker Performance

- Monitor SW registration time
- Check cache hit rates
- Measure offline page load times
- Monitor SW update frequency

## Security Considerations

### HTTPS Requirements

- PWAs require secure context
- Test certificate validity
- Check for mixed content warnings
- Verify CSP headers don't block SW registration

### Permissions and Privacy

- Test notification permissions
- Verify background sync capabilities
- Check storage quota usage
- Monitor privacy-sensitive API usage

## Troubleshooting Checklist

### Before Installation Issues

- [ ] Running on HTTPS or localhost
- [ ] Service Worker registered and active
- [ ] Valid manifest.json file
- [ ] Required manifest fields present
- [ ] Icons accessible and correct format
- [ ] User has interacted with page
- [ ] Not already installed
- [ ] No console errors

### After Installation Issues

- [ ] App launches in standalone mode
- [ ] Correct theme colors applied
- [ ] Icons display properly
- [ ] Offline functionality works
- [ ] Updates install correctly
- [ ] Uninstall process works

### Performance Issues

- [ ] Fast loading times
- [ ] Smooth animations
- [ ] Responsive design
- [ ] Efficient caching strategy
- [ ] Minimal bundle size
- [ ] Optimized images

## Environment-Specific Notes

### Development Environment
- Use localhost or HTTPS proxy
- Test with HTTP/2 for realistic performance
- Mock service worker features as needed

### Staging Environment
- Test with production-like data
- Verify all external dependencies
- Test across different devices/browsers

### Production Environment
- Monitor real user metrics
- Test installation flow end-to-end
- Verify CDN and caching behavior