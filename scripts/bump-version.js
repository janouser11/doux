#!/usr/bin/env node

/**
 * Version bump script for deployments
 * Usage: npm run version:patch | npm run version:minor | npm run version:major
 */

const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

const bumpType = process.argv[2] || 'patch' // patch, minor, major

// Read current package.json
const packageJsonPath = path.join(process.cwd(), 'package.json')
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))

console.log(`Current version: ${packageJson.version}`)

// Parse current version
const versionMatch = packageJson.version.match(/(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?/)
if (!versionMatch) {
  throw new Error('Invalid version format in package.json')
}

let [, major, minor, patch, beta] = versionMatch.map(n => parseInt(n) || 0)

// Bump version based on type
switch (bumpType) {
  case 'major':
    major++
    minor = 0
    patch = 0
    beta = 1
    break
  case 'minor':
    minor++
    patch = 0
    beta = 1
    break
  case 'patch':
  default:
    if (beta) {
      beta++
    } else {
      patch++
      beta = 1
    }
    break
}

const newVersion = `${major}.${minor}.${patch}-beta.${beta}`
console.log(`New version: ${newVersion}`)

// Update package.json
packageJson.version = newVersion
fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n')

// Commit the version bump (optional)
try {
  execSync(`git add package.json`)
  execSync(`git commit -m "🔖 Bump version to ${newVersion}"`)
  console.log(`✅ Version bumped to ${newVersion} and committed`)
} catch (error) {
  console.log(`✅ Version bumped to ${newVersion} (git commit failed - that's ok)`)
}

console.log(`\n🚀 Ready to deploy! The app will show: "${major}.${minor}.${patch}.${beta} Beta"`)