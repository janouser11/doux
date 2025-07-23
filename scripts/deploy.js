#!/usr/bin/env node

const { execSync } = require('child_process');

// Simple ANSI color codes as a fallback
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  yellow: '\x1b[33m',
  bold: '\x1b[1m'
};

function log(message, type = 'info') {
  const timestamp = new Date().toLocaleTimeString();
  switch (type) {
    case 'success':
      console.log(`${colors.green}✅ [${timestamp}] ${message}${colors.reset}`);
      break;
    case 'error':
      console.log(`${colors.red}❌ [${timestamp}] ${message}${colors.reset}`);
      break;
    case 'info':
      console.log(`${colors.blue}ℹ️  [${timestamp}] ${message}${colors.reset}`);
      break;
    case 'warning':
      console.log(`${colors.yellow}⚠️  [${timestamp}] ${message}${colors.reset}`);
      break;
  }
}

function exec(command, description) {
  log(description, 'info');
  try {
    const result = execSync(command, { encoding: 'utf8', stdio: 'pipe' });
    return result.trim();
  } catch (error) {
    log(`Failed: ${error.message}`, 'error');
    process.exit(1);
  }
}

function waitForPipeline(branch) {
  log(`Waiting for ${branch} pipeline to complete...`, 'info');
  
  let attempts = 0;
  const maxAttempts = 60; // 10 minutes max
  
  while (attempts < maxAttempts) {
    try {
      const result = execSync(`gh run list --limit 1 --branch ${branch} --json status,conclusion`, { encoding: 'utf8' });
      const runs = JSON.parse(result);
      
      if (runs.length === 0) {
        log('No pipeline runs found, waiting...', 'warning');
        sleep(10);
        attempts++;
        continue;
      }
      
      const run = runs[0];
      
      if (run.status === 'completed') {
        if (run.conclusion === 'success') {
          log(`${branch} pipeline completed successfully!`, 'success');
          return true;
        } else {
          log(`${branch} pipeline failed with conclusion: ${run.conclusion}`, 'error');
          return false;
        }
      }
      
      if (attempts % 6 === 0) { // Log every minute
        log(`${branch} pipeline still running... (${Math.floor(attempts/6)} minutes)`, 'info');
      }
      
      sleep(10);
      attempts++;
    } catch (error) {
      log(`Error checking pipeline status: ${error.message}`, 'error');
      sleep(10);
      attempts++;
    }
  }
  
  log('Pipeline check timed out after 10 minutes', 'error');
  return false;
}

function sleep(seconds) {
  execSync(`sleep ${seconds}`);
}

async function deploy() {
  console.log(`${colors.bold}${colors.blue}\n🚀 Starting automated deployment workflow...\n${colors.reset}`);
  
  try {
    // 1. Check current branch
    const currentBranch = exec('git branch --show-current', 'Checking current branch');
    
    if (currentBranch === 'main') {
      log('Cannot deploy from main branch directly. Please use a feature branch.', 'error');
      process.exit(1);
    }
    
    // 2. Pull latest main changes
    exec('git fetch origin main', 'Fetching latest main changes');
    
    // 3. Check if there are any changes to commit
    try {
      const status = exec('git status --porcelain', 'Checking for uncommitted changes');
      
      if (status.length > 0) {
        log('Found uncommitted changes:', 'info');
        console.log(status);
        
        // Stage and commit all changes
        exec('git add -A', 'Staging all changes');
        
        // Get commit message from user or use default
        const defaultMessage = `Deploy: Auto-commit changes at ${new Date().toISOString()}`;
        exec(`git commit -m "${defaultMessage}"`, 'Committing changes');
        log('Changes committed successfully', 'success');
      } else {
        log('No uncommitted changes found', 'info');
      }
    } catch (error) {
      log('No changes to commit', 'info');
    }
    
    // 4. Push current branch
    exec(`git push origin ${currentBranch}`, `Pushing ${currentBranch} branch`);
    
    // 5. Create PR to main
    log('Creating Pull Request to main...', 'info');
    try {
      const prUrl = exec(`gh pr create --base main --head ${currentBranch} --title "Deploy: ${currentBranch}" --body "Automated deployment from ${currentBranch} branch" --web`, 'Creating PR');
      log(`Pull Request created: ${prUrl}`, 'success');
    } catch (error) {
      if (error.message.includes('already exists')) {
        log('Pull Request already exists', 'info');
      } else {
        throw error;
      }
    }
    
    // 6. Open PR in browser
    log('🎉 Pull Request ready for review!', 'success');
    log('Please review and merge the PR to deploy to production', 'info');
    log('The CI/CD pipeline will automatically deploy after merge', 'info');
    
  } catch (error) {
    log(`Deployment failed: ${error.message}`, 'error');
    process.exit(1);
  }
}

// Handle script interruption gracefully
process.on('SIGINT', () => {
  log('\nDeployment interrupted by user', 'warning');
  process.exit(0);
});

// Run the deployment
deploy().catch(error => {
  log(`Unexpected error: ${error.message}`, 'error');
  process.exit(1);
});