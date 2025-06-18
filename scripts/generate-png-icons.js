/**
 * Generate PNG icons from SVG for PWA compatibility
 * Some browsers require PNG icons for PWA installation
 */

const fs = require('fs').promises;
const path = require('path');
const sharp = require('sharp');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// Icon sizes required for PWA
const ICON_SIZES = [72, 96, 128, 144, 152, 192, 384, 512];

// SVG template for the icon
const createSvg = (size) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
  <defs>
    <linearGradient id="grad-${size}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#2563eb;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#1d4ed8;stop-opacity:1" />
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${size * 0.15}" fill="url(#grad-${size})" />
  <text x="50%" y="50%" text-anchor="middle" dy=".1em" font-family="system-ui, -apple-system, sans-serif" font-size="${size * 0.4}" fill="white">✨</text>
</svg>`;

async function generatePngIcons() {
  console.log('🎨 Generating PNG icons for PWA...');

  try {
    // Check if sharp is installed
    try {
      require.resolve('sharp');
    } catch (error) {
      console.error('❌ Error: sharp is not installed.');
      console.log('📦 Please install sharp by running:');
      console.log('   npm install --save-dev sharp');
      process.exit(1);
    }

    for (const size of ICON_SIZES) {
      const svg = createSvg(size);
      const filename = `icon-${size}x${size}.png`;
      const filepath = path.join(PUBLIC_DIR, filename);

      // Convert SVG to PNG using sharp
      await sharp(Buffer.from(svg))
        .png()
        .toFile(filepath);

      console.log(`✅ Generated ${filename}`);
    }

    // Generate maskable versions
    for (const size of [192, 512]) {
      const svg = createSvg(size);
      const filename = `icon-maskable-${size}x${size}.png`;
      const filepath = path.join(PUBLIC_DIR, filename);

      await sharp(Buffer.from(svg))
        .png()
        .toFile(filepath);

      console.log(`✅ Generated ${filename} (maskable)`);
    }

    console.log('\n✨ All PNG icons generated successfully!');
    console.log('📝 Remember to update manifest.json to reference the PNG icons.');

  } catch (error) {
    console.error('❌ Error generating icons:', error);
    process.exit(1);
  }
}

// Alternative approach if sharp is not available
async function generatePngIconsAlternative() {
  console.log('\n📝 Alternative: Manual PNG icon generation steps:');
  console.log('1. Use an online SVG to PNG converter (e.g., cloudconvert.com)');
  console.log('2. Convert each SVG icon to PNG format');
  console.log('3. Save them with the following names in the public folder:');
  
  ICON_SIZES.forEach(size => {
    console.log(`   - icon-${size}x${size}.png`);
  });
  
  console.log('\n4. Update manifest.json to use PNG icons instead of SVG');
}

// Run the generator
generatePngIcons().catch(() => {
  generatePngIconsAlternative();
});