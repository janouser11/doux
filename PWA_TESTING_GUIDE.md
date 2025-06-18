# PWA Testing Guide for Doux

This guide provides step-by-step instructions for testing Progressive Web App (PWA) functionality in the Doux task manager application.

## Table of Contents
1. [Browser Requirements](#browser-requirements)
2. [Local Development Setup](#local-development-setup)
3. [Testing the Install Prompt](#testing-the-install-prompt)
4. [Service Worker Testing](#service-worker-testing)
5. [Offline Functionality Testing](#offline-functionality-testing)
6. [Mobile Device Testing](#mobile-device-testing)
7. [Chrome DevTools PWA Testing](#chrome-devtools-pwa-testing)
8. [Common Issues & Troubleshooting](#common-issues--troubleshooting)

## Browser Requirements

### Supported Browsers
- **Chrome/Edge (Chromium)**: Version 89+ (Full PWA support)
- **Safari iOS**: Version 11.3+ (Limited PWA support)
- **Firefox**: Version 87+ (No install prompt support)
- **Samsung Internet**: Version 6.2+

### Browser Setup
1. Ensure your browser is up to date
2. Enable JavaScript
3. Allow notifications (if testing push notifications)
4. Clear cache and cookies for fresh testing

## Local Development Setup

### 1. Start the Development Server
```bash
npm run dev
```

### 2. Access via HTTPS (Required for PWA)
PWAs require HTTPS. For local testing, use one of these methods:

**Option A: Use localhost (Chrome allows PWA on localhost)**
```
http://localhost:3000
```

**Option B: Use ngrok for HTTPS tunnel**
```bash
# Install ngrok
npm install -g ngrok

# In a new terminal, create tunnel
ngrok http 3000

# Use the HTTPS URL provided by ngrok
```

**Option C: Local HTTPS with mkcert**
```bash
# Install mkcert
brew install mkcert  # macOS
# or see https://github.com/FiloSottile/mkcert for other platforms

# Create local CA
mkcert -install

# Generate certificates
mkcert localhost

# Update next.config.js to use HTTPS in dev
```

## Testing the Install Prompt

### Desktop Chrome/Edge Testing

1. **Open the Application**
   - Navigate to http://localhost:3000
   - Open Chrome DevTools (F12)

2. **Check Install Eligibility**
   - Look for install icon in the address bar (right side)
   - Or check for "Install app" in Chrome menu (three dots)

3. **Trigger Install Prompt**
   - Click the install icon or menu option
   - Verify the install dialog appears with:
     - App name: "Doux"
     - App icon
     - Install/Cancel buttons

4. **Complete Installation**
   - Click "Install"
   - Verify app opens in standalone window
   - Check that app appears in:
     - Windows: Start Menu
     - macOS: Launchpad/Applications
     - Linux: Application menu

### Mobile Testing

1. **Android Chrome**
   - Navigate to the app
   - Look for "Add to Home screen" banner
   - Or tap menu → "Add to Home screen"
   - Verify app icon appears on home screen

2. **iOS Safari**
   - Tap share button
   - Select "Add to Home Screen"
   - Name the app and tap "Add"
   - Verify icon on home screen

## Service Worker Testing

### 1. Verify Registration
```javascript
// In Chrome DevTools Console
navigator.serviceWorker.getRegistrations().then(registrations => {
  console.log('Service Workers:', registrations);
});
```

### 2. Chrome DevTools Method
1. Open DevTools → Application tab
2. Click "Service Workers" in sidebar
3. Verify service worker shows:
   - Status: "activated and is running"
   - Source: sw.js
   - Clients: Your app URL

### 3. Test Service Worker Updates
1. Make a change to `public/sw.js`
2. Refresh the page
3. In DevTools → Application → Service Workers:
   - Click "skipWaiting" if update is waiting
   - Verify new version activates

### 4. Test Service Worker Lifecycle
```javascript
// Force update check
navigator.serviceWorker.getRegistration().then(reg => {
  reg.update();
});
```

## Offline Functionality Testing

### 1. Basic Offline Test
1. Load the application fully
2. In DevTools → Network tab:
   - Check "Offline" checkbox
   - Or set throttling to "Offline"
3. Try to navigate/refresh
4. Verify:
   - Cached pages load
   - Offline message appears for API calls
   - UI remains functional

### 2. Cache Inspection
1. DevTools → Application → Cache Storage
2. Expand "doux-cache-v1"
3. Verify cached assets:
   - HTML pages
   - CSS files
   - JavaScript bundles
   - Images/icons

### 3. Test Offline Scenarios
```bash
# Test offline page load
1. Visit all main pages while online
2. Go offline
3. Refresh each page
4. Verify pages load from cache

# Test offline form submission
1. Go offline
2. Try to create a task
3. Verify appropriate error handling

# Test coming back online
1. Go offline, make changes
2. Go back online
3. Verify sync behavior (if implemented)
```

## Mobile Device Testing

### Android Device Testing

1. **Enable Developer Options**
   - Settings → About Phone → Tap build number 7 times
   - Settings → Developer Options → Enable USB Debugging

2. **Connect Device**
   ```bash
   # Verify device connected
   adb devices
   ```

3. **Chrome Remote Debugging**
   - Open Chrome on desktop
   - Navigate to chrome://inspect
   - Find your device and app
   - Click "inspect" to debug

4. **Test PWA Features**
   - Install prompt
   - Offline functionality
   - Push notifications
   - Background sync

### iOS Device Testing

1. **Connect via Safari**
   - Enable Web Inspector on iOS:
     Settings → Safari → Advanced → Web Inspector
   - Connect device to Mac
   - Open Safari on Mac
   - Develop menu → [Your Device] → [Your App]

2. **Test iOS-Specific Features**
   - Add to Home Screen
   - Standalone mode
   - Status bar appearance
   - Splash screen

## Chrome DevTools PWA Testing

### 1. Application Panel Overview
- **Manifest**: Check manifest.json parsing
- **Service Workers**: Monitor SW lifecycle
- **Cache Storage**: Inspect cached resources
- **Storage**: Check localStorage/sessionStorage

### 2. Lighthouse PWA Audit
1. Open DevTools → Lighthouse tab
2. Select categories:
   - ✓ Progressive Web App
   - ✓ Performance
   - ✓ Best practices
3. Select device: Mobile/Desktop
4. Click "Generate report"
5. Review PWA requirements:
   - Installable
   - PWA optimized
   - Offline works

### 3. Network Panel Testing
```bash
# Test different network conditions
1. Network tab → Throttling dropdown
2. Test with:
   - Slow 3G
   - Offline
   - Custom (create poor connection)
3. Monitor:
   - Resource loading
   - Cache hits
   - Failed requests
```

### 4. Manual PWA Checklist
```javascript
// Run in Console to check PWA criteria
console.log('HTTPS:', location.protocol === 'https:' || location.hostname === 'localhost');
console.log('Service Worker:', 'serviceWorker' in navigator);
console.log('Manifest:', document.querySelector('link[rel="manifest"]'));
console.log('Viewport:', document.querySelector('meta[name="viewport"]'));
```

## Common Issues & Troubleshooting

### Issue: Install Prompt Not Showing

**Causes & Solutions:**
1. **Already Installed**
   - Check chrome://apps
   - Uninstall if needed

2. **Not HTTPS**
   - Use localhost or HTTPS tunnel
   - Check for mixed content warnings

3. **Manifest Issues**
   ```javascript
   // Check manifest in Console
   fetch('/manifest.json')
     .then(r => r.json())
     .then(console.log);
   ```

4. **Engagement Criteria**
   - User must interact with site
   - Site must be visited twice
   - 30 seconds between visits

### Issue: Service Worker Not Registering

**Debug Steps:**
1. Check Console for errors
2. Verify file path is correct
3. Check MIME type is application/javascript
4. Clear browser cache and retry

```javascript
// Force unregister all SWs
navigator.serviceWorker.getRegistrations().then(registrations => {
  registrations.forEach(reg => reg.unregister());
});
```

### Issue: Cache Not Working

**Debug Steps:**
1. Check cache name matches in SW
2. Verify fetch event listener
3. Check network-first vs cache-first strategy
4. Inspect Cache Storage in DevTools

```javascript
// List all caches
caches.keys().then(names => console.log('Caches:', names));

// Clear specific cache
caches.delete('doux-cache-v1');
```

### Issue: iOS-Specific Problems

**Common iOS Issues:**
1. **No Install Prompt**: Use "Add to Home Screen" manually
2. **Status Bar Issues**: Add apple-mobile-web-app-status-bar-style
3. **Icon Issues**: Provide apple-touch-icon
4. **Standalone Issues**: Test window.navigator.standalone

### Issue: Updates Not Applying

**Force Update:**
```javascript
// In service worker
self.skipWaiting();

// In main app
navigator.serviceWorker.controller.postMessage({type: 'SKIP_WAITING'});
```

## Testing Checklist

### Pre-Launch PWA Testing
- [ ] Manifest validates without errors
- [ ] Service worker registers successfully
- [ ] Offline page loads
- [ ] Install prompt appears (desktop)
- [ ] Add to home screen works (mobile)
- [ ] App launches in standalone mode
- [ ] Icons display correctly
- [ ] Splash screen appears (mobile)
- [ ] Theme color applies
- [ ] Lighthouse PWA score > 90

### Performance Testing
- [ ] First load < 3 seconds on 3G
- [ ] Cached load < 1 second
- [ ] Service worker boot < 500ms
- [ ] No console errors
- [ ] Resources properly cached

### Cross-Browser Testing
- [ ] Chrome/Edge: Full PWA features
- [ ] Safari: Add to home screen
- [ ] Firefox: Service worker functionality
- [ ] Samsung Internet: Install and offline

## Debugging Commands Reference

```javascript
// Service Worker Status
navigator.serviceWorker.ready.then(reg => {
  console.log('SW Ready:', reg);
  console.log('Active SW:', reg.active);
  console.log('Waiting SW:', reg.waiting);
  console.log('Installing SW:', reg.installing);
});

// Cache Inspection
caches.open('doux-cache-v1').then(cache => {
  cache.keys().then(requests => {
    requests.forEach(request => {
      console.log('Cached:', request.url);
    });
  });
});

// Test Notification Permission
Notification.requestPermission().then(permission => {
  console.log('Notification permission:', permission);
});

// Check PWA Display Mode
const displayMode = window.matchMedia('(display-mode: standalone)').matches 
  ? 'standalone' 
  : 'browser';
console.log('Display mode:', displayMode);
```

## Next Steps

1. Run through the testing checklist for your current build
2. Use Lighthouse to identify specific PWA improvements needed
3. Test on real devices for the most accurate results
4. Set up automated PWA testing in your CI/CD pipeline
5. Monitor PWA metrics in production using analytics

Remember: PWAs behave differently across browsers and devices. Always test on your target platforms!