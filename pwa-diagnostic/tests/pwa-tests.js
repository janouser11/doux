/**
 * PWA Diagnostic Test Suite
 * Comprehensive tests for PWA functionality validation
 */

class PWATestSuite {
  constructor() {
    this.results = [];
    this.totalTests = 0;
    this.passedTests = 0;
    this.failedTests = 0;
  }

  async runAllTests() {
    console.log('🧪 Starting PWA Test Suite...');
    
    await this.testManifest();
    await this.testServiceWorker();
    await this.testAssetAvailability();
    await this.testNetworkBehavior();
    await this.testInstallationCriteria();

    this.generateTestReport();
    return this.results;
  }

  async testManifest() {
    console.log('\n📄 Testing Web App Manifest...');
    
    // Test 1: Manifest file exists and returns 200
    await this.test('Manifest file accessible', async () => {
      const manifestLink = document.querySelector('link[rel="manifest"]');
      if (!manifestLink) throw new Error('No manifest link found');
      
      const response = await fetch(manifestLink.href);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return true;
    });

    // Test 2: Correct Content-Type header
    await this.test('Manifest Content-Type header', async () => {
      const manifestLink = document.querySelector('link[rel="manifest"]');
      const response = await fetch(manifestLink.href);
      const contentType = response.headers.get('content-type');
      
      if (!contentType?.includes('application/json')) {
        throw new Error(`Expected application/json, got ${contentType}`);
      }
      return true;
    });

    // Test 3: Valid JSON parsing
    await this.test('Manifest JSON parsing', async () => {
      const manifestLink = document.querySelector('link[rel="manifest"]');
      const response = await fetch(manifestLink.href);
      const text = await response.text();
      
      try {
        JSON.parse(text);
        return true;
      } catch (error) {
        throw new Error(`JSON parse failed: ${error.message}`);
      }
    });

    // Test 4: Required fields present
    await this.test('Manifest required fields', async () => {
      const manifestLink = document.querySelector('link[rel="manifest"]');
      const response = await fetch(manifestLink.href);
      const manifest = await response.json();
      
      const required = ['name', 'short_name', 'start_url', 'display', 'icons'];
      const missing = required.filter(field => !manifest[field]);
      
      if (missing.length > 0) {
        throw new Error(`Missing fields: ${missing.join(', ')}`);
      }
      return true;
    });

    // Test 5: Icons validation
    await this.test('Manifest icons validation', async () => {
      const manifestLink = document.querySelector('link[rel="manifest"]');
      const response = await fetch(manifestLink.href);
      const manifest = await response.json();
      
      if (!manifest.icons || !Array.isArray(manifest.icons) || manifest.icons.length === 0) {
        throw new Error('No icons defined');
      }

      const requiredSizes = ['192x192', '512x512'];
      const foundSizes = new Set();
      
      manifest.icons.forEach(icon => {
        if (icon.sizes) {
          icon.sizes.split(' ').forEach(size => foundSizes.add(size));
        }
      });

      const missingSizes = requiredSizes.filter(size => !foundSizes.has(size));
      if (missingSizes.length > 0) {
        throw new Error(`Missing recommended sizes: ${missingSizes.join(', ')}`);
      }
      
      return true;
    });

    // Test 6: CORS compliance
    await this.test('Manifest CORS compliance', async () => {
      const manifestLink = document.querySelector('link[rel="manifest"]');
      const response = await fetch(manifestLink.href, {
        mode: 'cors'
      });
      
      if (!response.ok) {
        throw new Error('CORS request failed');
      }
      return true;
    });
  }

  async testServiceWorker() {
    console.log('\n⚙️ Testing Service Worker...');

    // Test 1: Service Worker support
    await this.test('Service Worker support', async () => {
      if (!('serviceWorker' in navigator)) {
        throw new Error('Service Worker not supported');
      }
      return true;
    });

    // Test 2: Service Worker registration
    await this.test('Service Worker registration', async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        throw new Error('No Service Worker registered');
      }
      return true;
    });

    // Test 3: Service Worker active state
    await this.test('Service Worker active state', async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration || !registration.active) {
        throw new Error('Service Worker not active');
      }
      
      if (registration.active.state !== 'activated') {
        throw new Error(`Service Worker state: ${registration.active.state}`);
      }
      return true;
    });

    // Test 4: Scope coverage
    await this.test('Service Worker scope coverage', async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      const currentUrl = window.location.href;
      const scope = registration.scope;
      
      if (!currentUrl.startsWith(scope)) {
        throw new Error(`Current URL outside scope: ${scope}`);
      }
      return true;
    });

    // Test 5: Cache API availability
    await this.test('Cache API availability', async () => {
      if (!('caches' in window)) {
        throw new Error('Cache API not available');
      }
      
      const cacheNames = await caches.keys();
      // Note: We don't require caches to exist, just API availability
      return true;
    });

    // Test 6: Fetch event handling (indirect test)
    await this.test('Service Worker script accessibility', async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration?.active?.scriptURL) {
        throw new Error('No Service Worker script URL');
      }
      
      const response = await fetch(registration.active.scriptURL);
      if (!response.ok) {
        throw new Error(`Script not accessible: ${response.status}`);
      }
      return true;
    });
  }

  async testAssetAvailability() {
    console.log('\n🎨 Testing Asset Availability...');

    // Test 1: All manifest icons return 200
    await this.test('Manifest icons accessibility', async () => {
      const manifestLink = document.querySelector('link[rel="manifest"]');
      const response = await fetch(manifestLink.href);
      const manifest = await response.json();
      
      if (!manifest.icons) {
        throw new Error('No icons in manifest');
      }

      const failedIcons = [];
      
      for (const icon of manifest.icons) {
        try {
          const iconResponse = await fetch(icon.src);
          if (!iconResponse.ok) {
            failedIcons.push(`${icon.src}: HTTP ${iconResponse.status}`);
          }
        } catch (error) {
          failedIcons.push(`${icon.src}: ${error.message}`);
        }
      }

      if (failedIcons.length > 0) {
        throw new Error(`Failed icons: ${failedIcons.join(', ')}`);
      }
      return true;
    });

    // Test 2: Icon Content-Type validation
    await this.test('Icon Content-Type validation', async () => {
      const manifestLink = document.querySelector('link[rel="manifest"]');
      const response = await fetch(manifestLink.href);
      const manifest = await response.json();
      
      const invalidIcons = [];
      
      for (const icon of manifest.icons || []) {
        try {
          const iconResponse = await fetch(icon.src);
          const contentType = iconResponse.headers.get('content-type');
          
          if (!contentType?.startsWith('image/')) {
            invalidIcons.push(`${icon.src}: ${contentType}`);
          }
        } catch (error) {
          // Skip network errors - covered by previous test
        }
      }

      if (invalidIcons.length > 0) {
        throw new Error(`Invalid Content-Type: ${invalidIcons.join(', ')}`);
      }
      return true;
    });

    // Test 3: Favicon availability
    await this.test('Favicon availability', async () => {
      const faviconLink = document.querySelector('link[rel="icon"], link[rel="shortcut icon"]');
      if (faviconLink) {
        const response = await fetch(faviconLink.href);
        if (!response.ok) {
          throw new Error(`Favicon not accessible: HTTP ${response.status}`);
        }
      }
      return true;
    });
  }

  async testNetworkBehavior() {
    console.log('\n🌐 Testing Network Behavior...');

    // Test 1: HTTPS enforcement
    await this.test('HTTPS enforcement', async () => {
      if (location.protocol !== 'https:' && location.hostname !== 'localhost') {
        throw new Error(`Running on ${location.protocol}, HTTPS required`);
      }
      return true;
    });

    // Test 2: Secure context
    await this.test('Secure context availability', async () => {
      if (!window.isSecureContext) {
        throw new Error('Not running in secure context');
      }
      return true;
    });

    // Test 3: Mixed content detection
    await this.test('Mixed content detection', async () => {
      const insecureElements = document.querySelectorAll(
        'img[src^="http:"], script[src^="http:"], link[href^="http:"]'
      );
      
      if (insecureElements.length > 0) {
        const elements = Array.from(insecureElements).map(el => 
          `${el.tagName}[${el.src || el.href}]`
        );
        throw new Error(`Insecure resources: ${elements.join(', ')}`);
      }
      return true;
    });

    // Test 4: Cache storage availability
    await this.test('Cache storage functionality', async () => {
      if (!('caches' in window)) {
        throw new Error('Cache API not available');
      }

      try {
        // Test basic cache operations
        const testCache = await caches.open('pwa-test-cache');
        await testCache.put(new Request('/test'), new Response('test'));
        const cached = await testCache.match('/test');
        await caches.delete('pwa-test-cache');
        
        if (!cached) {
          throw new Error('Cache operations failed');
        }
        return true;
      } catch (error) {
        throw new Error(`Cache test failed: ${error.message}`);
      }
    });
  }

  async testInstallationCriteria() {
    console.log('\n📱 Testing Installation Criteria...');

    // Test 1: Browser PWA support
    await this.test('Browser PWA support', async () => {
      const userAgent = navigator.userAgent;
      const supportsPWA = userAgent.includes('Chrome') || 
                         userAgent.includes('Edge') || 
                         userAgent.includes('Firefox') ||
                         userAgent.includes('Safari');
      
      if (!supportsPWA) {
        throw new Error('Browser may not support PWA installation');
      }
      return true;
    });

    // Test 2: Display mode support
    await this.test('Display mode support', async () => {
      const manifestLink = document.querySelector('link[rel="manifest"]');
      const response = await fetch(manifestLink.href);
      const manifest = await response.json();
      
      const validDisplayModes = ['fullscreen', 'standalone', 'minimal-ui', 'browser'];
      if (manifest.display && !validDisplayModes.includes(manifest.display)) {
        throw new Error(`Invalid display mode: ${manifest.display}`);
      }
      return true;
    });

    // Test 3: Start URL validity
    await this.test('Start URL validity', async () => {
      const manifestLink = document.querySelector('link[rel="manifest"]');
      const response = await fetch(manifestLink.href);
      const manifest = await response.json();
      
      if (manifest.start_url) {
        try {
          const startUrl = new URL(manifest.start_url, window.location.origin);
          const testResponse = await fetch(startUrl.href);
          if (!testResponse.ok) {
            throw new Error(`Start URL not accessible: HTTP ${testResponse.status}`);
          }
        } catch (error) {
          throw new Error(`Invalid start URL: ${error.message}`);
        }
      }
      return true;
    });

    // Test 4: Installation prompt eligibility
    await this.test('Installation prompt eligibility', async () => {
      // This is a heuristic test - actual prompt availability depends on many factors
      const hasManifest = !!document.querySelector('link[rel="manifest"]');
      const hasSW = 'serviceWorker' in navigator;
      const isSecure = window.isSecureContext;
      const notInstalled = !window.matchMedia('(display-mode: standalone)').matches;
      
      if (!hasManifest) throw new Error('No manifest');
      if (!hasSW) throw new Error('No Service Worker support');
      if (!isSecure) throw new Error('Not secure context');
      if (!notInstalled) throw new Error('Already installed');
      
      return true;
    });
  }

  async test(name, testFunction) {
    this.totalTests++;
    
    try {
      const result = await testFunction();
      this.passedTests++;
      this.results.push({
        name,
        status: 'PASS',
        result: result || true
      });
      console.log(`✅ ${name}`);
    } catch (error) {
      this.failedTests++;
      this.results.push({
        name,
        status: 'FAIL',
        error: error.message
      });
      console.log(`❌ ${name}: ${error.message}`);
    }
  }

  generateTestReport() {
    console.log('\n📊 Test Report Summary:');
    console.log(`Total Tests: ${this.totalTests}`);
    console.log(`Passed: ${this.passedTests}`);
    console.log(`Failed: ${this.failedTests}`);
    console.log(`Success Rate: ${((this.passedTests / this.totalTests) * 100).toFixed(1)}%`);

    if (this.failedTests > 0) {
      console.log('\n❌ Failed Tests:');
      this.results
        .filter(result => result.status === 'FAIL')
        .forEach(result => {
          console.log(`  • ${result.name}: ${result.error}`);
        });
    }

    return {
      summary: {
        total: this.totalTests,
        passed: this.passedTests,
        failed: this.failedTests,
        successRate: ((this.passedTests / this.totalTests) * 100).toFixed(1)
      },
      details: this.results
    };
  }
}

// Environment detection for Node.js vs Browser
if (typeof window !== 'undefined') {
  // Browser environment
  window.PWATestSuite = PWATestSuite;
  
  // Auto-run tests if script is loaded directly
  if (window.location.search.includes('auto-test')) {
    document.addEventListener('DOMContentLoaded', async () => {
      const testSuite = new PWATestSuite();
      await testSuite.runAllTests();
    });
  }
} else {
  // Node.js environment
  module.exports = PWATestSuite;
}

// Utility function to run tests from console
if (typeof window !== 'undefined') {
  window.runPWATests = async function() {
    const testSuite = new PWATestSuite();
    return await testSuite.runAllTests();
  };
}