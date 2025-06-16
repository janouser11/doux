#!/usr/bin/env node

/**
 * Auto-increment version script
 * Automatically increments version on each build and sets environment variable
 */

const fs = require('fs')
const path = require('path')

// Read package.json
const packageJsonPath = path.join(process.cwd(), 'package.json')
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))

// Parse current version and auto-increment
const versionMatch = packageJson.version.match(/(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?/)
if (!versionMatch) {
  throw new Error('Invalid version format in package.json')
}

let [, major, minor, patch, beta] = versionMatch.map(n => parseInt(n) || 0)

// Auto-increment beta version on every build
beta = beta ? beta + 1 : 1

const newVersion = `${major}.${minor}.${patch}-beta.${beta}`
console.log(`Auto-incrementing: ${packageJson.version} → ${newVersion}`)

// Update package.json with new version
packageJson.version = newVersion
fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n')

// Get clean version for display
const displayVersion = newVersion
  .replace('-beta.', '.') // "0.1.0-beta.1" -> "0.1.0.1"
  .replace('-alpha.', '.') // Support alpha versions too
  .replace('-rc.', '.') // Support release candidates

console.log(`Display version: ${displayVersion}`)

// For Vercel/Netlify: write to .env.production
const envPath = path.join(process.cwd(), '.env.production')
const envContent = `NEXT_PUBLIC_APP_VERSION=${displayVersion}\n`

// Append or create the file
if (fs.existsSync(envPath)) {
  const existingContent = fs.readFileSync(envPath, 'utf8')
  const lines = existingContent.split('\n').filter(line => !line.startsWith('NEXT_PUBLIC_APP_VERSION='))
  lines.push(`NEXT_PUBLIC_APP_VERSION=${displayVersion}`)
  fs.writeFileSync(envPath, lines.join('\n'))
} else {
  fs.writeFileSync(envPath, envContent)
}

console.log(`✅ Version auto-incremented to ${displayVersion} and set for build`)