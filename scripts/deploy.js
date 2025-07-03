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
    // 1. Check if we're on dev branch, if not switch to it
    const currentBranch = exec('git branch --show-current', 'Checking current branch');
    
    if (currentBranch !== 'dev') {
      exec('git checkout dev', 'Switching to dev branch');
    }
    
    // 2. Pull latest changes
    exec('git pull origin dev', 'Pulling latest dev changes');
    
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
    
    // 4. Push dev branch
    exec('git push origin dev', 'Pushing dev branch');
    
    // 5. Wait for dev pipeline to complete
    if (!waitForPipeline('dev')) {
      log('Dev pipeline failed, aborting deployment', 'error');
      process.exit(1);
    }
    
    // 6. Switch to main and merge
    exec('git checkout main', 'Switching to main branch');
    exec('git pull origin main', 'Pulling latest main changes');
    exec('git merge dev', 'Merging dev into main');
    
    // 7. Push main branch
    exec('git push origin main', 'Pushing main branch');
    
    // 8. Wait for main pipeline to complete
    if (!waitForPipeline('main')) {
      log('Main pipeline failed, deployment incomplete', 'error');
      process.exit(1);
    }
    
    // 9. Success!
    log('🎉 Deployment completed successfully!', 'success');
    log('Production is now updated with latest changes', 'success');
    
    // Switch back to dev for continued development
    exec('git checkout dev', 'Switching back to dev branch for continued development');
    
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