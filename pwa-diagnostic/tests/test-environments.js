/**
 * Environment Testing for PWA Diagnostics
 * Tests PWA functionality across different environments
 */

class EnvironmentTester {
  constructor() {
    this.environments = {
      staging: null,
      production: null,
      development: 'http://localhost:3000'
    };
    this.results = {};
  }

  async testAllEnvironments() {
    console.log('🌍 Testing PWA across environments...');
    
    // Auto-detect URLs from common patterns
    await this.detectEnvironmentUrls();
    
    for (const [env, url] of Object.entries(this.environments)) {
      if (url) {
        console.log(`\n🔍 Testing ${env.toUpperCase()} environment: ${url}`);
        this.results[env] = await this.testEnvironment(env, url);
      } else {
        console.log(`⚠️ Skipping ${env.toUpperCase()} - URL not configured`);
        this.results[env] = { skipped: true, reason: 'URL not configured' };
      }
    }

    this.generateEnvironmentReport();
    return this.results;
  }

  async detectEnvironmentUrls() {
    // Try to detect URLs from common sources
    try {
      // Check for Vercel deployment URLs
      if (typeof process !== 'undefined' && process.env) {
        this.environments.staging = process.env.VERCEL_STAGING_URL || process.env.PREVIEW_URL;
        this.environments.production = process.env.VERCEL_PRODUCTION_URL || process.env.PRODUCTION_URL;
      }

      // Check for package.json deployment configs
      if (typeof window === 'undefined') {
        // Node.js environment - try to read package.json
        const fs = require('fs').promises;
        const path = require('path');
        
        try {
          const packagePath = path.join(__dirname, '../../package.json');
          const packageJson = JSON.parse(await fs.readFile(packagePath, 'utf-8'));
          
          if (packageJson.config?.urls) {
            Object.assign(this.environments, packageJson.config.urls);
          }
        } catch (error) {
          // package.json not found or unreadable
        }
      }

      // Default URLs based on common patterns
      if (!this.environments.production) {
        this.environments.production = 'https://doux.today';
      }
      
    } catch (error) {
      console.log('Could not auto-detect environment URLs:', error.message);
    }
  }

  async testEnvironment(envName, baseUrl) {
    const results = {
      environment: envName,
      baseUrl,
      timestamp: new Date().toISOString(),
      tests: {},
      summary: { passed: 0, failed: 0, total: 0 }
    };

    try {
      // Test 1: Basic connectivity
      results.tests.connectivity = await this.testConnectivity(baseUrl);
      
      // Test 2: HTTPS configuration
      results.tests.https = await this.testHttpsConfig(baseUrl);
      
      // Test 3: Manifest availability
      results.tests.manifest = await this.testManifestAvailability(baseUrl);
      
      // Test 4: Service Worker registration
      results.tests.serviceWorker = await this.testServiceWorkerRegistration(baseUrl);
      
      // Test 5: Icon availability
      results.tests.icons = await this.testIconAvailability(baseUrl);
      
      // Test 6: Performance check
      results.tests.performance = await this.testPerformance(baseUrl);

    } catch (error) {
      results.error = error.message;
    }

    // Calculate summary
    Object.values(results.tests).forEach(test => {
      results.summary.total++;
      if (test.status === 'pass') {
        results.summary.passed++;
      } else {
        results.summary.failed++;
      }
    });

    results.summary.successRate = results.summary.total > 0 
      ? ((results.summary.passed / results.summary.total) * 100).toFixed(1)
      : 0;

    return results;
  }

  async testConnectivity(baseUrl) {
    try {
      const startTime = Date.now();
      const response = await this.fetchWithTimeout(baseUrl, 10000);
      const responseTime = Date.now() - startTime;
      
      if (!response.ok) {
        return {
          status: 'fail',
          error: `HTTP ${response.status}: ${response.statusText}`,
          responseTime
        };
      }

      return {
        status: 'pass',
        responseTime,
        statusCode: response.status,
        headers: {
          contentType: response.headers.get('content-type'),
          server: response.headers.get('server'),
          cacheControl: response.headers.get('cache-control')
        }
      };
    } catch (error) {
      return {
        status: 'fail',
        error: error.message
      };
    }
  }

  async testHttpsConfig(baseUrl) {
    try {
      const url = new URL(baseUrl);
      
      if (url.protocol !== 'https:') {
        return {
          status: 'fail',
          error: `Non-HTTPS protocol: ${url.protocol}`
        };
      }

      // Test HTTPS redirect
      const httpUrl = baseUrl.replace('https://', 'http://');
      try {
        const response = await this.fetchWithTimeout(httpUrl, 5000);
        const finalUrl = response.url;
        
        if (!finalUrl.startsWith('https://')) {
          return {
            status: 'fail',
            error: 'HTTP to HTTPS redirect not working'
          };
        }
      } catch (redirectError) {
        // Redirect test failed, but HTTPS might still work
      }

      return {
        status: 'pass',
        protocol: url.protocol,
        host: url.host
      };
    } catch (error) {
      return {
        status: 'fail',
        error: error.message
      };
    }
  }

  async testManifestAvailability(baseUrl) {
    try {
      const manifestUrl = new URL('/manifest.json', baseUrl).href;
      const response = await this.fetchWithTimeout(manifestUrl, 5000);
      
      if (!response.ok) {
        return {
          status: 'fail',
          error: `Manifest not accessible: HTTP ${response.status}`
        };
      }

      const contentType = response.headers.get('content-type');
      if (!contentType?.includes('application/json')) {
        return {
          status: 'fail',
          error: `Wrong Content-Type: ${contentType}`
        };
      }

      try {
        const manifest = await response.json();
        
        // Basic validation
        const requiredFields = ['name', 'short_name', 'start_url', 'display', 'icons'];
        const missingFields = requiredFields.filter(field => !manifest[field]);
        
        if (missingFields.length > 0) {
          return {
            status: 'fail',
            error: `Missing required fields: ${missingFields.join(', ')}`
          };
        }

        return {
          status: 'pass',
          manifest: {
            name: manifest.name,
            shortName: manifest.short_name,
            startUrl: manifest.start_url,
            display: manifest.display,
            iconCount: manifest.icons?.length || 0
          }
        };
      } catch (parseError) {
        return {
          status: 'fail',
          error: `JSON parse error: ${parseError.message}`
        };
      }
    } catch (error) {
      return {
        status: 'fail',
        error: error.message
      };
    }
  }

  async testServiceWorkerRegistration(baseUrl) {
    try {
      // Try common Service Worker locations
      const swPaths = ['/sw.js', '/service-worker.js', '/serviceworker.js'];
      let swFound = false;
      let swDetails = null;

      for (const swPath of swPaths) {
        try {
          const swUrl = new URL(swPath, baseUrl).href;
          const response = await this.fetchWithTimeout(swUrl, 5000);
          
          if (response.ok) {
            swFound = true;
            swDetails = {
              url: swUrl,
              contentType: response.headers.get('content-type'),
              size: response.headers.get('content-length')
            };
            break;
          }
        } catch (error) {
          // Continue to next path
        }
      }

      if (!swFound) {
        return {
          status: 'fail',
          error: 'No Service Worker found at common locations'
        };
      }

      return {
        status: 'pass',
        serviceWorker: swDetails
      };
    } catch (error) {
      return {
        status: 'fail',
        error: error.message
      };
    }
  }

  async testIconAvailability(baseUrl) {
    try {
      // First get the manifest to find icons
      const manifestUrl = new URL('/manifest.json', baseUrl).href;
      const manifestResponse = await this.fetchWithTimeout(manifestUrl, 5000);
      
      if (!manifestResponse.ok) {
        return {
          status: 'fail',
          error: 'Cannot access manifest to check icons'
        };
      }

      const manifest = await manifestResponse.json();
      
      if (!manifest.icons || !Array.isArray(manifest.icons)) {
        return {
          status: 'fail',
          error: 'No icons defined in manifest'
        };
      }

      const iconResults = [];
      let failedIcons = 0;

      for (const icon of manifest.icons) {
        try {
          const iconUrl = new URL(icon.src, baseUrl).href;
          const iconResponse = await this.fetchWithTimeout(iconUrl, 3000);
          
          const result = {
            src: icon.src,
            sizes: icon.sizes,
            status: iconResponse.ok ? 'pass' : 'fail',
            statusCode: iconResponse.status
          };

          if (iconResponse.ok) {
            result.contentType = iconResponse.headers.get('content-type');
            result.size = iconResponse.headers.get('content-length');
          } else {
            result.error = `HTTP ${iconResponse.status}`;
            failedIcons++;
          }

          iconResults.push(result);
        } catch (error) {
          iconResults.push({
            src: icon.src,
            status: 'fail',
            error: error.message
          });
          failedIcons++;
        }
      }

      return {
        status: failedIcons === 0 ? 'pass' : 'fail',
        totalIcons: manifest.icons.length,
        failedIcons,
        icons: iconResults
      };
    } catch (error) {
      return {
        status: 'fail',
        error: error.message
      };
    }
  }

  async testPerformance(baseUrl) {
    try {
      const startTime = Date.now();
      const response = await this.fetchWithTimeout(baseUrl, 10000);
      const responseTime = Date.now() - startTime;
      
      // Basic performance thresholds
      const performance = {
        responseTime,
        status: responseTime < 3000 ? 'pass' : 'fail'
      };

      if (responseTime >= 3000) {
        performance.warning = 'Slow response time may affect PWA installation';
      }

      // Check for performance-related headers
      const headers = {
        cacheControl: response.headers.get('cache-control'),
        etag: response.headers.get('etag'),
        lastModified: response.headers.get('last-modified'),
        compression: response.headers.get('content-encoding')
      };

      return {
        ...performance,
        headers
      };
    } catch (error) {
      return {
        status: 'fail',
        error: error.message
      };
    }
  }

  generateEnvironmentReport() {
    console.log('\n📊 Environment Test Report:');
    
    Object.entries(this.results).forEach(([env, result]) => {
      if (result.skipped) {
        console.log(`\n${env.toUpperCase()}: SKIPPED (${result.reason})`);
        return;
      }

      console.log(`\n${env.toUpperCase()}: ${result.summary.successRate}% success rate`);
      console.log(`  ✅ Passed: ${result.summary.passed}/${result.summary.total}`);
      
      if (result.summary.failed > 0) {
        console.log(`  ❌ Failed: ${result.summary.failed}`);
        
        Object.entries(result.tests).forEach(([testName, testResult]) => {
          if (testResult.status === 'fail') {
            console.log(`    • ${testName}: ${testResult.error}`);
          }
        });
      }
    });

    // Cross-environment comparison
    this.generateCrossEnvironmentComparison();
  }

  generateCrossEnvironmentComparison() {
    console.log('\n🔄 Cross-Environment Comparison:');
    
    const testNames = new Set();
    Object.values(this.results).forEach(result => {
      if (result.tests) {
        Object.keys(result.tests).forEach(test => testNames.add(test));
      }
    });

    testNames.forEach(testName => {
      console.log(`\n${testName}:`);
      Object.entries(this.results).forEach(([env, result]) => {
        if (result.tests && result.tests[testName]) {
          const test = result.tests[testName];
          const status = test.status === 'pass' ? '✅' : '❌';
          console.log(`  ${status} ${env}: ${test.status}`);
          if (test.error) {
            console.log(`    └─ ${test.error}`);
          }
        }
      });
    });
  }

  async fetchWithTimeout(url, timeout = 5000) {
    if (typeof window !== 'undefined') {
      // Browser environment
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);
      
      try {
        const response = await fetch(url, { 
          signal: controller.signal,
          mode: 'cors'
        });
        clearTimeout(timeoutId);
        return response;
      } catch (error) {
        clearTimeout(timeoutId);
        throw error;
      }
    } else {
      // Node.js environment - would need node-fetch or similar
      throw new Error('Node.js fetch not implemented - run in browser environment');
    }
  }
}

// Environment detection and setup
if (typeof window !== 'undefined') {
  // Browser environment
  window.EnvironmentTester = EnvironmentTester;
  
  window.testPWAEnvironments = async function(urls = {}) {
    const tester = new EnvironmentTester();
    if (urls.staging) tester.environments.staging = urls.staging;
    if (urls.production) tester.environments.production = urls.production;
    if (urls.development) tester.environments.development = urls.development;
    
    return await tester.testAllEnvironments();
  };
} else {
  // Node.js environment
  module.exports = EnvironmentTester;
}

// Quick test function for manual use
if (typeof window !== 'undefined') {
  window.quickEnvironmentTest = async function() {
    console.log('🚀 Running quick PWA environment test...');
    
    const tester = new EnvironmentTester();
    // Test current environment only
    const currentEnv = window.location.hostname;
    let envType = 'development';
    
    if (currentEnv.includes('staging') || currentEnv.includes('preview')) {
      envType = 'staging';
    } else if (!currentEnv.includes('localhost')) {
      envType = 'production';
    }
    
    const result = await tester.testEnvironment(envType, window.location.origin);
    console.log('Result:', result);
    return result;
  };
}