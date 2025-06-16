#!/usr/bin/env node

/**
 * Time-based automatic versioning
 * Generates version based on current date/time - always unique
 */

const fs = require('fs')
const path = require('path')

// Generate time-based version
const now = new Date()
const year = now.getFullYear()
const month = String(now.getMonth() + 1).padStart(2, '0')
const day = String(now.getDate()).padStart(2, '0')
const hour = String(now.getHours()).padStart(2, '0')
const minute = String(now.getMinutes()).padStart(2, '0')

// Format: 24.12.13.1608 (Year.Month.Day.HourMinute)
const timeVersion = `${year - 2000}.${month}.${day}.${hour}${minute}`

console.log(`Time-based version: ${timeVersion}`)

// Update package.json
const packageJsonPath = path.join(process.cwd(), 'package.json')
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
packageJson.version = `${timeVersion}-beta`
fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n')

// Set environment variable for display
const envPath = path.join(process.cwd(), '.env.production')
const envContent = `NEXT_PUBLIC_APP_VERSION=${timeVersion} Beta\n`

if (fs.existsSync(envPath)) {
  const existingContent = fs.readFileSync(envPath, 'utf8')
  const lines = existingContent.split('\n').filter(line => !line.startsWith('NEXT_PUBLIC_APP_VERSION='))
  lines.push(`NEXT_PUBLIC_APP_VERSION=${timeVersion} Beta`)
  fs.writeFileSync(envPath, lines.join('\n'))
} else {
  fs.writeFileSync(envPath, envContent)
}

console.log(`✅ Time-based version ${timeVersion} Beta set for build`)