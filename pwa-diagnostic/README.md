# PWA Diagnostic Tool

A comprehensive diagnostic system for identifying PWA installation issues and debugging Progressive Web App functionality across different environments.

## 🚀 Quick Start

### Browser Usage (Recommended)

1. **Load the diagnostic tool in your PWA:**
   ```html
   <script src="pwa-diagnostic/pwa-debugger.js"></script>
   ```

2. **Run diagnostic from browser console:**
   ```javascript
   // Run complete PWA diagnostic
   PWADiagnostic.runPWADiagnostic().then(report => {
     console.log('PWA Diagnostic Report:', report);
   });

   // Run test suite
   runPWATests().then(results => {
     console.log('Test Results:', results);
   });

   // Test current environment quickly
   quickEnvironmentTest().then(result => {
     console.log('Environment Test:', result);
   });
   ```

### Standalone Testing

1. **Clone the diagnostic tool to your project:**
   ```bash
   cp -r pwa-diagnostic/ your-project/
   cd your-project/pwa-diagnostic/
   ```

2. **Run tests:**
   ```bash
   # Run all tests
   npm test

   # Test specific environments
   npm run test:env

   # Debug current setup
   npm run debug
   ```

## 🔍 What It Diagnoses

### Manifest Validation
- ✅ JSON structure and parsing
- ✅ Required fields (name, short_name, start_url, display, icons)
- ✅ Icon specifications and accessibility
- ✅ Color format validation
- ✅ CORS compliance
- ✅ Content-Type headers

### Service Worker Analysis
- ✅ Registration status and scope
- ✅ Activation state and updates
- ✅ Cache API functionality
- ✅ Fetch event handling
- ✅ Script accessibility

### HTTPS/Security Validation
- ✅ Secure context requirements
- ✅ Protocol validation
- ✅ Mixed content detection
- ✅ SSL certificate verification

### Installation Eligibility
- ✅ Browser compatibility
- ✅ A2HS (Add to Home Screen) criteria
- ✅ User engagement requirements
- ✅ BeforeInstallPrompt availability

## 📊 Output Format

The diagnostic tool generates structured JSON reports:

```json
{
  "timestamp": "2025-06-18T10:30:00Z",
  "environment": "staging|production|development",
  "browser": {
    "name": "Chrome",
    "version": "125",
    "engine": "Blink"
  },
  "url": "https://your-app.com",
  "results": {
    "manifest": {
      "status": "pass|fail",
      "errors": [],
      "warnings": [],
      "manifest": {...}
    },
    "serviceWorker": {
      "status": "pass|fail",
      "errors": [],
      "warnings": [],
      "registration": {...}
    },
    "https": {
      "status": "pass|fail",
      "protocol": "https:",
      "isSecureContext": true
    },
    "installation": {
      "eligible": true|false,
      "blockers": [],
      "recommendations": [],
      "browserInfo": {...}
    }
  },
  "recommendations": [
    "CRITICAL: Fix HTTPS/secure context issues",
    "HIGH: Service Worker registration required",
    "MEDIUM: Add recommended icon sizes"
  ]
}
```

## 🧪 Test Suite

### Manifest Tests
- Manifest file accessibility (HTTP 200)
- Correct Content-Type header
- JSON parsing validation
- Required fields verification
- Icon availability and format validation
- CORS compliance

### Service Worker Tests
- Browser support detection
- Registration verification
- Active state validation
- Scope coverage testing
- Cache API functionality
- Script accessibility

### Asset Tests
- All manifest icons return HTTP 200
- Correct Content-Type for images
- Favicon availability
- Resource optimization

### Network Tests
- HTTPS enforcement
- Secure context validation
- Mixed content detection
- Cache storage functionality

### Installation Tests
- Browser PWA support
- Display mode validation
- Start URL accessibility
- Installation prompt eligibility

## 🌍 Environment Testing

Test your PWA across multiple environments:

```javascript
// Test multiple environments
testPWAEnvironments({
  staging: 'https://staging.yourapp.com',
  production: 'https://yourapp.com',
  development: 'http://localhost:3000'
}).then(results => {
  console.log('Cross-environment results:', results);
});
```

### What Environment Testing Covers
- Basic connectivity and response times
- HTTPS configuration and redirects
- Manifest availability and validation
- Service Worker registration
- Icon accessibility across environments
- Performance metrics comparison

## 🛠️ Manual Debugging Guide

See [debug-guide.md](debug-guide.md) for comprehensive browser DevTools debugging instructions including:

- Chrome DevTools Application tab inspection
- Lighthouse PWA audit interpretation
- Firefox Developer Tools PWA debugging
- Safari PWA debugging on iOS
- Common error patterns and solutions
- Browser-specific testing commands

## 🚨 Common Issues and Solutions

### Issue: No Install Prompt Appearing

**Symptoms:**
- BeforeInstallPrompt event not firing
- No install button in browser UI
- PWA not appearing in app installation suggestions

**Diagnostic Commands:**
```javascript
// Check installation eligibility
PWADiagnostic.runPWADiagnostic().then(report => {
  console.log('Installation eligible:', report.results.installation.eligible);
  console.log('Blockers:', report.results.installation.blockers);
});
```

**Common Causes:**
1. **HTTPS Required**: Not running on HTTPS (except localhost)
2. **Service Worker Missing**: No registered service worker
3. **Manifest Issues**: Invalid or missing web app manifest
4. **User Engagement**: User hasn't interacted with the page
5. **Already Installed**: PWA is already installed

**Solutions:**
```javascript
// 1. Check HTTPS
console.log('Protocol:', location.protocol); // Should be 'https:'
console.log('Secure context:', window.isSecureContext); // Should be true

// 2. Verify Service Worker
navigator.serviceWorker.getRegistration().then(reg => {
  console.log('SW registered:', !!reg);
  console.log('SW active:', !!reg?.active);
});

// 3. Validate Manifest
fetch('/manifest.json').then(r => r.json()).then(manifest => {
  console.log('Manifest valid:', manifest);
  // Check for required fields: name, short_name, start_url, display, icons
});
```

### Issue: Service Worker Not Registering

**Symptoms:**
- Console errors about SW registration
- SW not appearing in DevTools Application tab
- Offline functionality not working

**Diagnostic Commands:**
```javascript
// Check SW registration status
PWADiagnostic.ServiceWorkerInspector().inspect().then(result => {
  console.log('SW inspection:', result);
});
```

**Common Causes:**
1. **File Path**: Service worker file not found (404)
2. **MIME Type**: Incorrect Content-Type header
3. **Syntax Errors**: JavaScript errors in SW file
4. **Scope Issues**: SW scope doesn't cover current page

**Solutions:**
```javascript
// Check SW file accessibility
fetch('/sw.js').then(response => {
  console.log('SW file status:', response.status);
  console.log('Content-Type:', response.headers.get('content-type'));
});

// Register with error handling
navigator.serviceWorker.register('/sw.js').then(registration => {
  console.log('SW registered:', registration);
}).catch(error => {
  console.error('SW registration failed:', error);
});
```

### Issue: Manifest Validation Failures

**Symptoms:**
- Lighthouse PWA audit failures
- Console warnings about manifest
- Install prompt not appearing despite SW

**Diagnostic Commands:**
```javascript
// Validate manifest thoroughly
PWADiagnostic.ManifestValidator().validate().then(result => {
  console.log('Manifest validation:', result);
});
```

**Common Causes:**
1. **Missing Fields**: Required fields not present
2. **Invalid JSON**: Syntax errors in manifest.json
3. **Wrong Content-Type**: Should be application/json
4. **Icon Issues**: Missing or inaccessible icon files
5. **Start URL**: Must be same origin as manifest

**Solutions:**
```javascript
// Check manifest accessibility and format
fetch('/manifest.json').then(async response => {
  console.log('Status:', response.status);
  console.log('Content-Type:', response.headers.get('content-type'));
  
  const text = await response.text();
  console.log('Raw manifest:', text);
  
  try {
    const manifest = JSON.parse(text);
    console.log('Parsed manifest:', manifest);
    
    // Check required fields
    const required = ['name', 'short_name', 'start_url', 'display', 'icons'];
    required.forEach(field => {
      console.log(`${field}:`, manifest[field] ? '✅' : '❌');
    });
  } catch (error) {
    console.error('JSON parse error:', error);
  }
});
```

## 📈 Performance Impact

The diagnostic tool is designed to be lightweight and non-invasive:

- **Pure JavaScript**: No framework dependencies
- **Read-only operations**: No modifications to your app
- **Minimal network requests**: Only fetches necessary resources
- **Async operations**: Non-blocking diagnostic checks
- **Memory efficient**: Cleans up after tests

## 🔧 Integration Options

### 1. Development Integration
```javascript
// Add to your dev build only
if (process.env.NODE_ENV === 'development') {
  import('./pwa-diagnostic/pwa-debugger.js').then(() => {
    PWADiagnostic.runPWADiagnostic();
  });
}
```

### 2. Debug Page Integration
```html
<!-- Create a dedicated debug page -->
<script src="pwa-diagnostic/pwa-debugger.js"></script>
<script>
  document.addEventListener('DOMContentLoaded', () => {
    PWADiagnostic.runPWADiagnostic().then(report => {
      document.getElementById('report').textContent = JSON.stringify(report, null, 2);
    });
  });
</script>
```

### 3. CI/CD Integration
```bash
# Add to your testing pipeline
npm install --save-dev puppeteer
node -e "
const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  await page.goto('https://your-app.com');
  await page.addScriptTag({path: './pwa-diagnostic/pwa-debugger.js'});
  const report = await page.evaluate(() => PWADiagnostic.runPWADiagnostic());
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
})();
"
```

## 🌟 Advanced Usage

### Custom Validation Rules
```javascript
// Extend the diagnostic tool
class CustomManifestValidator extends PWADiagnostic.ManifestValidator {
  validateCustomFields(manifest) {
    // Add your custom validation logic
    if (!manifest.categories) {
      this.warnings.push('Missing app categories for store optimization');
    }
  }
}
```

### Automated Monitoring
```javascript
// Set up periodic PWA health checks
setInterval(async () => {
  const report = await PWADiagnostic.runPWADiagnostic();
  if (report.results.installation.eligible === false) {
    console.warn('PWA installation criteria not met:', report.recommendations);
    // Send alert to monitoring system
  }
}, 300000); // Check every 5 minutes
```

### Environment-Specific Configuration
```javascript
// Configure different thresholds per environment
const config = {
  development: { skipHttpsCheck: true },
  staging: { allowWarnings: true },
  production: { strictMode: true }
};

const currentEnv = detectEnvironment();
const report = await PWADiagnostic.runPWADiagnostic();
validateAgainstConfig(report, config[currentEnv]);
```

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Add tests for new functionality
4. Ensure all tests pass (`npm test`)
5. Commit your changes (`git commit -m 'Add amazing feature'`)
6. Push to the branch (`git push origin feature/amazing-feature`)
7. Open a Pull Request

## 📄 License

MIT License - see LICENSE file for details.

## 🔍 Troubleshooting

### Tool Not Loading
- Check browser console for JavaScript errors
- Verify script path is correct
- Ensure no Content Security Policy blocking

### False Positives
- Some tests may fail due to network conditions
- Run tests multiple times to confirm issues
- Check browser-specific requirements

### Performance Issues
- Diagnostic tool should complete in under 10 seconds
- If slower, check network connectivity
- Consider running tests on faster network

## 📞 Support

- Open an issue for bugs or feature requests
- Check existing issues for known problems
- Include diagnostic report output when reporting issues