/**
 * PWA Diagnostic Tool
 * Comprehensive diagnostic system for identifying PWA installation issues
 */

class ManifestValidator {
  constructor() {
    this.requiredFields = ['name', 'short_name', 'start_url', 'display', 'icons'];
    this.errors = [];
    this.warnings = [];
  }

  async validate() {
    try {
      // Check manifest link tag
      const manifestLink = document.querySelector('link[rel="manifest"]');
      if (!manifestLink) {
        this.errors.push('No manifest link tag found in HTML head');
        return { status: 'fail', errors: [...this.errors], warnings: [...this.warnings] };
      }

      const manifestUrl = manifestLink.getAttribute('href');
      if (!manifestUrl) {
        this.errors.push('Manifest link tag has no href attribute');
        return { status: 'fail', errors: [...this.errors], warnings: [...this.warnings] };
      }

      // Fetch and parse manifest
      const response = await fetch(manifestUrl);
      if (!response.ok) {
        this.errors.push(`Manifest fetch failed: ${response.status} ${response.statusText}`);
        return { status: 'fail', errors: [...this.errors], warnings: [...this.warnings] };
      }

      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        this.warnings.push(`Manifest Content-Type is '${contentType}', should be 'application/json'`);
      }

      const manifestText = await response.text();
      let manifest;
      try {
        manifest = JSON.parse(manifestText);
      } catch (parseError) {
        this.errors.push(`Manifest JSON parse error: ${parseError.message}`);
        return { status: 'fail', errors: [...this.errors], warnings: [...this.warnings] };
      }

      // Validate required fields
      this.validateRequiredFields(manifest);
      
      // Validate icons
      this.validateIcons(manifest.icons);
      
      // Validate colors
      this.validateColors(manifest);
      
      // Validate start_url
      this.validateStartUrl(manifest.start_url);

      const status = this.errors.length === 0 ? 'pass' : 'fail';
      return { 
        status, 
        errors: [...this.errors], 
        warnings: [...this.warnings],
        manifest
      };

    } catch (error) {
      this.errors.push(`Manifest validation error: ${error.message}`);
      return { status: 'fail', errors: [...this.errors], warnings: [...this.warnings] };
    }
  }

  validateRequiredFields(manifest) {
    this.requiredFields.forEach(field => {
      if (!manifest[field]) {
        this.errors.push(`Missing required field: ${field}`);
      }
    });

    if (manifest.display && !['fullscreen', 'standalone', 'minimal-ui', 'browser'].includes(manifest.display)) {
      this.warnings.push(`Invalid display mode: ${manifest.display}`);
    }
  }

  validateIcons(icons) {
    if (!icons || !Array.isArray(icons) || icons.length === 0) {
      this.errors.push('No icons defined in manifest');
      return;
    }

    const requiredSizes = ['192x192', '512x512'];
    const foundSizes = new Set();

    icons.forEach((icon, index) => {
      if (!icon.src) {
        this.errors.push(`Icon ${index} missing src attribute`);
      }
      if (!icon.sizes) {
        this.warnings.push(`Icon ${index} missing sizes attribute`);
      } else {
        icon.sizes.split(' ').forEach(size => foundSizes.add(size));
      }
      if (!icon.type) {
        this.warnings.push(`Icon ${index} missing type attribute`);
      }
    });

    requiredSizes.forEach(size => {
      if (!foundSizes.has(size)) {
        this.warnings.push(`Missing recommended icon size: ${size}`);
      }
    });
  }

  validateColors(manifest) {
    if (manifest.theme_color && !this.isValidColor(manifest.theme_color)) {
      this.warnings.push(`Invalid theme_color format: ${manifest.theme_color}`);
    }
    if (manifest.background_color && !this.isValidColor(manifest.background_color)) {
      this.warnings.push(`Invalid background_color format: ${manifest.background_color}`);
    }
  }

  validateStartUrl(startUrl) {
    if (startUrl) {
      try {
        new URL(startUrl, window.location.origin);
      } catch (error) {
        this.errors.push(`Invalid start_url: ${startUrl}`);
      }
    }
  }

  isValidColor(color) {
    return /^#([0-9A-F]{3}){1,2}$/i.test(color) || /^rgb\(/.test(color) || /^rgba\(/.test(color);
  }
}

class ServiceWorkerInspector {
  constructor() {
    this.errors = [];
    this.warnings = [];
  }

  async inspect() {
    try {
      if (!('serviceWorker' in navigator)) {
        this.errors.push('Service Worker not supported in this browser');
        return { status: 'fail', errors: [...this.errors], warnings: [...this.warnings] };
      }

      const registration = await navigator.serviceWorker.getRegistration();
      
      if (!registration) {
        this.errors.push('No Service Worker registered');
        return { status: 'fail', errors: [...this.errors], warnings: [...this.warnings] };
      }

      // Check registration state
      this.checkRegistrationState(registration);
      
      // Check scope coverage
      this.checkScope(registration);
      
      // Test cache functionality
      await this.testCacheAPI();
      
      // Check for fetch event handler
      await this.checkFetchEventHandler(registration);

      const status = this.errors.length === 0 ? 'pass' : 'fail';
      return { 
        status, 
        errors: [...this.errors], 
        warnings: [...this.warnings],
        registration: {
          scope: registration.scope,
          state: registration.active?.state,
          scriptURL: registration.active?.scriptURL
        }
      };

    } catch (error) {
      this.errors.push(`Service Worker inspection error: ${error.message}`);
      return { status: 'fail', errors: [...this.errors], warnings: [...this.warnings] };
    }
  }

  checkRegistrationState(registration) {
    if (!registration.active) {
      this.errors.push('Service Worker not active');
      return;
    }

    if (registration.active.state !== 'activated') {
      this.warnings.push(`Service Worker state is '${registration.active.state}', expected 'activated'`);
    }

    if (registration.waiting) {
      this.warnings.push('Service Worker update waiting to activate');
    }
  }

  checkScope(registration) {
    const currentUrl = window.location.href;
    const scope = registration.scope;
    
    if (!currentUrl.startsWith(scope)) {
      this.warnings.push(`Current page (${currentUrl}) is outside Service Worker scope (${scope})`);
    }
  }

  async testCacheAPI() {
    try {
      if (!('caches' in window)) {
        this.warnings.push('Cache API not available');
        return;
      }

      const cacheNames = await caches.keys();
      if (cacheNames.length === 0) {
        this.warnings.push('No caches found - offline functionality may be limited');
      }
    } catch (error) {
      this.warnings.push(`Cache API test failed: ${error.message}`);
    }
  }

  async checkFetchEventHandler(registration) {
    // This is a basic check - we can't directly test fetch event handling
    // but we can check if the SW script exists and is accessible
    try {
      if (registration.active?.scriptURL) {
        const response = await fetch(registration.active.scriptURL);
        if (!response.ok) {
          this.errors.push('Service Worker script not accessible');
        }
      }
    } catch (error) {
      this.warnings.push(`Could not verify Service Worker script: ${error.message}`);
    }
  }
}

class HttpsValidator {
  constructor() {
    this.errors = [];
    this.warnings = [];
  }

  validate() {
    try {
      // Check secure context
      if (!window.isSecureContext) {
        this.errors.push('Not running in secure context (HTTPS required)');
      }

      // Check protocol
      if (location.protocol !== 'https:' && location.hostname !== 'localhost') {
        this.errors.push(`Running on ${location.protocol}, HTTPS required for PWA`);
      }

      // Check for mixed content
      this.checkMixedContent();

      const status = this.errors.length === 0 ? 'pass' : 'fail';
      return { 
        status, 
        errors: [...this.errors], 
        warnings: [...this.warnings],
        protocol: location.protocol,
        isSecureContext: window.isSecureContext
      };

    } catch (error) {
      this.errors.push(`HTTPS validation error: ${error.message}`);
      return { status: 'fail', errors: [...this.errors], warnings: [...this.warnings] };
    }
  }

  checkMixedContent() {
    // Check for insecure resources
    const insecureElements = document.querySelectorAll('img[src^="http:"], script[src^="http:"], link[href^="http:"]');
    if (insecureElements.length > 0) {
      this.warnings.push(`Found ${insecureElements.length} potentially insecure resources (HTTP on HTTPS page)`);
    }
  }
}

class InstallationChecker {
  constructor() {
    this.errors = [];
    this.warnings = [];
    this.blockers = [];
    this.recommendations = [];
  }

  async check() {
    try {
      const browserInfo = this.getBrowserInfo();
      
      // Check A2HS eligibility
      this.checkA2HSEligibility();
      
      // Check browser-specific criteria
      this.checkBrowserSpecificCriteria(browserInfo);
      
      // Check if already installed
      this.checkIfInstalled();
      
      // Check BeforeInstallPrompt availability
      await this.checkBeforeInstallPrompt();

      const eligible = this.blockers.length === 0;
      
      if (!eligible) {
        this.generateRecommendations();
      }

      return { 
        eligible, 
        blockers: [...this.blockers], 
        recommendations: [...this.recommendations],
        browserInfo,
        installPromptAvailable: window.deferredPrompt !== undefined
      };

    } catch (error) {
      this.blockers.push(`Installation check error: ${error.message}`);
      return { 
        eligible: false, 
        blockers: [...this.blockers], 
        recommendations: [...this.recommendations] 
      };
    }
  }

  getBrowserInfo() {
    const userAgent = navigator.userAgent;
    let browser = 'Unknown';
    let version = 'Unknown';

    if (userAgent.includes('Chrome')) {
      browser = 'Chrome';
      const match = userAgent.match(/Chrome\/(\d+)/);
      version = match ? match[1] : 'Unknown';
    } else if (userAgent.includes('Firefox')) {
      browser = 'Firefox';
      const match = userAgent.match(/Firefox\/(\d+)/);
      version = match ? match[1] : 'Unknown';
    } else if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) {
      browser = 'Safari';
      const match = userAgent.match(/Version\/(\d+)/);
      version = match ? match[1] : 'Unknown';
    } else if (userAgent.includes('Edge')) {
      browser = 'Edge';
      const match = userAgent.match(/Edge\/(\d+)/);
      version = match ? match[1] : 'Unknown';
    }

    return { browser, version, userAgent };
  }

  checkA2HSEligibility() {
    // Basic A2HS criteria
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') {
      this.blockers.push('HTTPS required for installation');
    }

    if (!('serviceWorker' in navigator)) {
      this.blockers.push('Service Worker support required');
    }

    const manifestLink = document.querySelector('link[rel="manifest"]');
    if (!manifestLink) {
      this.blockers.push('Web App Manifest required');
    }
  }

  checkBrowserSpecificCriteria(browserInfo) {
    if (browserInfo.browser === 'Chrome') {
      // Chrome requires user engagement
      if (!document.hasStorageAccess && typeof document.hasStorageAccess === 'function') {
        this.warnings.push('User engagement may be required for installation prompt');
      }
    } else if (browserInfo.browser === 'Safari') {
      this.warnings.push('Safari uses different installation method - check for Add to Home Screen in share menu');
    } else if (browserInfo.browser === 'Firefox') {
      this.warnings.push('Firefox PWA installation varies by platform');
    }
  }

  checkIfInstalled() {
    // Check if running in standalone mode
    if (window.matchMedia('(display-mode: standalone)').matches) {
      this.warnings.push('App appears to be already installed (running in standalone mode)');
    }
  }

  async checkBeforeInstallPrompt() {
    // Check if beforeinstallprompt event has been captured
    if (window.deferredPrompt) {
      // Prompt is available
      return;
    }

    // Listen for the event (this is for future reference)
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      window.deferredPrompt = e;
    });
  }

  generateRecommendations() {
    if (this.blockers.includes('HTTPS required for installation')) {
      this.recommendations.push('Deploy app to HTTPS domain or test on localhost');
    }
    if (this.blockers.includes('Service Worker support required')) {
      this.recommendations.push('Implement and register a Service Worker');
    }
    if (this.blockers.includes('Web App Manifest required')) {
      this.recommendations.push('Add web app manifest with required fields');
    }
  }
}

class ReportGenerator {
  constructor() {
    this.timestamp = new Date().toISOString();
    this.environment = this.detectEnvironment();
    this.browser = this.getBrowserInfo();
  }

  detectEnvironment() {
    const hostname = window.location.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'development';
    } else if (hostname.includes('staging') || hostname.includes('preview') || hostname.includes('vercel.app')) {
      return 'staging';
    } else {
      return 'production';
    }
  }

  getBrowserInfo() {
    const userAgent = navigator.userAgent;
    let name = 'Unknown';
    let version = 'Unknown';
    let engine = 'Unknown';

    if (userAgent.includes('Chrome')) {
      name = 'Chrome';
      engine = 'Blink';
      const match = userAgent.match(/Chrome\/(\d+)/);
      version = match ? match[1] : 'Unknown';
    } else if (userAgent.includes('Firefox')) {
      name = 'Firefox';
      engine = 'Gecko';
      const match = userAgent.match(/Firefox\/(\d+)/);
      version = match ? match[1] : 'Unknown';
    } else if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) {
      name = 'Safari';
      engine = 'WebKit';
      const match = userAgent.match(/Version\/(\d+)/);
      version = match ? match[1] : 'Unknown';
    }

    return { name, version, engine };
  }

  async generateReport() {
    const manifestValidator = new ManifestValidator();
    const serviceWorkerInspector = new ServiceWorkerInspector();
    const httpsValidator = new HttpsValidator();
    const installationChecker = new InstallationChecker();

    const results = {
      manifest: await manifestValidator.validate(),
      serviceWorker: await serviceWorkerInspector.inspect(),
      https: httpsValidator.validate(),
      installation: await installationChecker.check()
    };

    const recommendations = this.generatePrioritizedRecommendations(results);

    const report = {
      timestamp: this.timestamp,
      environment: this.environment,
      browser: this.browser,
      url: window.location.href,
      results,
      recommendations
    };

    return report;
  }

  generatePrioritizedRecommendations(results) {
    const recommendations = [];

    // Critical issues first
    if (results.https.status === 'fail') {
      recommendations.push('CRITICAL: Fix HTTPS/secure context issues');
    }
    if (results.manifest.status === 'fail') {
      recommendations.push('CRITICAL: Fix web app manifest issues');
    }
    if (results.serviceWorker.status === 'fail') {
      recommendations.push('CRITICAL: Fix Service Worker registration/activation');
    }

    // Installation blockers
    if (!results.installation.eligible) {
      results.installation.blockers.forEach(blocker => {
        recommendations.push(`HIGH: ${blocker}`);
      });
    }

    // Warnings
    const allWarnings = [
      ...results.manifest.warnings || [],
      ...results.serviceWorker.warnings || [],
      ...results.https.warnings || []
    ];
    
    allWarnings.forEach(warning => {
      recommendations.push(`MEDIUM: ${warning}`);
    });

    return recommendations;
  }
}

// Main diagnostic function
async function runPWADiagnostic() {
  console.log('🔍 Starting PWA Diagnostic...');
  
  const reportGenerator = new ReportGenerator();
  const report = await reportGenerator.generateReport();

  console.log('📊 PWA Diagnostic Report:');
  console.log(JSON.stringify(report, null, 2));

  // Display summary
  console.log('\n📋 Summary:');
  console.log(`Manifest: ${report.results.manifest.status}`);
  console.log(`Service Worker: ${report.results.serviceWorker.status}`);
  console.log(`HTTPS: ${report.results.https.status}`);
  console.log(`Installation Eligible: ${report.results.installation.eligible}`);

  if (report.recommendations.length > 0) {
    console.log('\n🔧 Recommendations:');
    report.recommendations.forEach((rec, index) => {
      console.log(`${index + 1}. ${rec}`);
    });
  }

  return report;
}

// Auto-run if loaded directly
if (typeof window !== 'undefined' && window.location) {
  // Make functions available globally for manual testing
  window.PWADiagnostic = {
    runPWADiagnostic,
    ManifestValidator,
    ServiceWorkerInspector,
    HttpsValidator,
    InstallationChecker,
    ReportGenerator
  };
}

// Export for Node.js environments
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    runPWADiagnostic,
    ManifestValidator,
    ServiceWorkerInspector,
    HttpsValidator,
    InstallationChecker,
    ReportGenerator
  };
}