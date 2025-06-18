#!/usr/bin/env node

/**
 * Smart version bumping based on commit analysis
 * Analyzes git commits since last version to determine bump type
 */

const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

function getGitCommits() {
  try {
    // Get commits since last tag or all commits if no tags
    let command = 'git log --oneline'
    try {
      const lastTag = execSync('git describe --tags --abbrev=0', { encoding: 'utf8' }).trim()
      command = `git log ${lastTag}..HEAD --oneline`
      console.log(`📊 Analyzing commits since ${lastTag}`)
    } catch {
      console.log('📊 No previous tags found, analyzing recent commits')
      command = 'git log --oneline -10' // Last 10 commits
    }
    
    const commits = execSync(command, { encoding: 'utf8' })
      .trim()
      .split('\n')
      .filter(line => line.length > 0)
    
    return commits
  } catch (error) {
    console.log('⚠️  No git commits found, defaulting to patch bump')
    return []
  }
}

function analyzeCommits(commits) {
  let hasMajor = false
  let hasMinor = false
  let hasPatch = false
  
  // Keywords that indicate different bump types
  const majorKeywords = [
    'BREAKING', 'breaking change', 'major', 'remove', 'delete', 'deprecated',
    'incompatible', 'refactor!', 'feat!', 'breaking:'
  ]
  
  const minorKeywords = [
    'feat', 'feature', 'add', 'new', 'implement', 'enhance', 'improvement',
    'update', 'upgrade', 'minor', 'extend'
  ]
  
  const patchKeywords = [
    'fix', 'bug', 'patch', 'hotfix', 'security', 'typo', 'docs', 'style',
    'test', 'chore', 'perf', 'performance'
  ]
  
  console.log('\n🔍 Commit Analysis:')
  
  commits.forEach(commit => {
    const message = commit.toLowerCase()
    console.log(`  ${commit}`)
    
    if (majorKeywords.some(keyword => message.includes(keyword))) {
      hasMajor = true
      console.log(`    🔴 MAJOR change detected`)
    } else if (minorKeywords.some(keyword => message.includes(keyword))) {
      hasMinor = true
      console.log(`    🟡 MINOR change detected`)
    } else if (patchKeywords.some(keyword => message.includes(keyword))) {
      hasPatch = true
      console.log(`    🟢 PATCH change detected`)
    }
  })
  
  // Determine bump type (major takes precedence)
  if (hasMajor) {
    console.log('\n🎯 Decision: MAJOR version bump (breaking changes detected)')
    return 'major'
  } else if (hasMinor) {
    console.log('\n🎯 Decision: MINOR version bump (new features detected)')
    return 'minor'
  } else if (hasPatch || commits.length > 0) {
    console.log('\n🎯 Decision: PATCH version bump (fixes/improvements detected)')
    return 'patch'
  } else {
    console.log('\n🎯 Decision: PATCH version bump (default)')
    return 'patch'
  }
}

function analyzeFileChanges() {
  try {
    // Get changed files in recent commits
    const changedFiles = execSync('git diff --name-only HEAD~5..HEAD', { encoding: 'utf8' })
      .trim()
      .split('\n')
      .filter(line => line.length > 0)
    
    console.log('\n📁 File Changes Analysis:')
    
    let impactScore = 0
    const criticalFiles = [
      'package.json', 'database.sql', 'middleware.ts', 'auth.ts',
      'types/index.ts', 'lib/db.ts', 'lib/claude.ts'
    ]
    
    const featureFiles = [
      'components/', 'pages/', 'app/', 'hooks/', 'utils/'
    ]
    
    changedFiles.forEach(file => {
      console.log(`  ${file}`)
      
      if (criticalFiles.some(critical => file.includes(critical))) {
        impactScore += 3
        console.log(`    🔴 Critical system file (+3)`)
      } else if (featureFiles.some(feature => file.startsWith(feature))) {
        impactScore += 1
        console.log(`    🟡 Feature file (+1)`)
      }
    })
    
    console.log(`\n📊 Impact Score: ${impactScore}`)
    
    if (impactScore >= 6) {
      console.log('🎯 File impact suggests: MAJOR version bump')
      return 'major'
    } else if (impactScore >= 3) {
      console.log('🎯 File impact suggests: MINOR version bump')
      return 'minor'
    } else {
      console.log('🎯 File impact suggests: PATCH version bump')
      return 'patch'
    }
  } catch (error) {
    console.log('⚠️  Could not analyze file changes')
    return 'patch'
  }
}

function checkTagExists(version) {
  try {
    execSync(`git tag -l v${version}`, { encoding: 'utf8' })
    const result = execSync(`git tag -l v${version}`, { encoding: 'utf8' }).trim()
    return result.length > 0
  } catch {
    return false
  }
}

function bumpVersion(bumpType) {
  // Read current package.json
  const packageJsonPath = path.join(process.cwd(), 'package.json')
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
  
  console.log(`\n📦 Current version: ${packageJson.version}`)
  
  // Parse current version
  const versionMatch = packageJson.version.match(/(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?/)
  if (!versionMatch) {
    throw new Error('Invalid version format in package.json')
  }
  
  let [, major, minor, patch, beta] = versionMatch.map(n => parseInt(n) || 0)
  
  // Apply bump based on analysis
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
  
  let newVersion = `${major}.${minor}.${patch}-beta.${beta}`
  
  // Check if tag already exists and increment if needed
  while (checkTagExists(newVersion)) {
    console.log(`⚠️  Tag v${newVersion} already exists, incrementing...`)
    beta++
    newVersion = `${major}.${minor}.${patch}-beta.${beta}`
  }
  
  console.log(`🚀 New version: ${newVersion}`)
  
  // Update package.json
  packageJson.version = newVersion
  fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n')
  
  // Set display version - clean format for beta
  const displayVersion = `${major}.${minor}.${patch}-beta.${beta}`
  
  // Set environment variable
  const envPath = path.join(process.cwd(), '.env.production')
  const envContent = `NEXT_PUBLIC_APP_VERSION=${displayVersion}\n`
  
  if (fs.existsSync(envPath)) {
    const existingContent = fs.readFileSync(envPath, 'utf8')
    const lines = existingContent.split('\n').filter(line => !line.startsWith('NEXT_PUBLIC_APP_VERSION='))
    lines.push(`NEXT_PUBLIC_APP_VERSION=${displayVersion}`)
    fs.writeFileSync(envPath, lines.join('\n'))
  } else {
    fs.writeFileSync(envPath, envContent)
  }
  
  console.log(`✅ Smart version bump complete: ${displayVersion}`)
  return displayVersion
}

// Main execution
const isDryRun = process.argv.includes('--dry-run')

console.log('🧠 Smart Version Analysis Starting...\n')
if (isDryRun) {
  console.log('🔍 DRY RUN MODE - No changes will be made\n')
}

const commits = getGitCommits()
const commitBumpType = analyzeCommits(commits)
const fileBumpType = analyzeFileChanges()

// Use the higher of the two bump types
const bumpHierarchy = { patch: 1, minor: 2, major: 3 }
const finalBumpType = bumpHierarchy[commitBumpType] >= bumpHierarchy[fileBumpType] 
  ? commitBumpType 
  : fileBumpType

console.log(`\n🏆 Final Decision: ${finalBumpType.toUpperCase()} version bump`)
console.log(`   (Based on commit messages: ${commitBumpType}, file changes: ${fileBumpType})`)

if (isDryRun) {
  console.log(`\n✅ Dry run complete - would perform ${finalBumpType} version bump`)
  process.exit(0)
}

bumpVersion(finalBumpType)