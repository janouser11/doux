#!/usr/bin/env node

/**
 * Git Workflow Management Script
 * Provides commands for proper git workflow management
 */

const { execSync } = require('child_process');
const readline = require('readline');

class GitWorkflow {
  constructor() {
    this.currentBranch = this.getCurrentBranch();
    this.mainBranch = 'main';
    this.devBranch = 'dev';
  }

  getCurrentBranch() {
    try {
      return execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf8' }).trim();
    } catch {
      throw new Error('Not in a git repository');
    }
  }

  execGit(command, silent = false) {
    try {
      const result = execSync(command, { 
        encoding: 'utf8',
        stdio: silent ? 'pipe' : 'inherit'
      });
      return result;
    } catch (error) {
      if (!silent) console.error(`Git command failed: ${command}`);
      throw error;
    }
  }

  async startFeature(featureName) {
    console.log('🚀 Starting new feature branch...');
    
    if (!featureName) {
      featureName = await this.promptFeatureName();
    }

    const branchName = `feature/${featureName}`;
    
    try {
      // Ensure we're on dev
      this.execGit(`git checkout ${this.devBranch}`);
      
      // Pull latest dev
      this.execGit(`git pull origin ${this.devBranch}`);
      
      // Create and switch to feature branch
      this.execGit(`git checkout -b ${branchName}`);
      
      console.log(`✅ Feature branch '${branchName}' created and checked out`);
      console.log(`💡 Make your changes and use 'npm run git:finish-feature' when done`);
    } catch (error) {
      console.error('❌ Failed to create feature branch:', error.message);
      process.exit(1);
    }
  }

  async finishFeature() {
    console.log('🏁 Finishing feature branch...');
    
    const currentBranch = this.getCurrentBranch();
    
    if (!currentBranch.startsWith('feature/')) {
      console.error('❌ Not on a feature branch');
      process.exit(1);
    }

    try {
      // Ensure all changes are committed
      const status = this.execGit('git status --porcelain', true);
      if (status.trim()) {
        console.error('❌ Uncommitted changes detected. Please commit or stash them first.');
        process.exit(1);
      }

      // Switch to dev and pull latest
      this.execGit(`git checkout ${this.devBranch}`);
      this.execGit(`git pull origin ${this.devBranch}`);
      
      // Merge feature branch
      this.execGit(`git merge ${currentBranch}`);
      
      // Push dev
      this.execGit(`git push origin ${this.devBranch}`);
      
      // Delete feature branch
      this.execGit(`git branch -d ${currentBranch}`);
      
      console.log(`✅ Feature '${currentBranch}' merged to dev and deleted`);
      console.log(`💡 Use 'npm run git:create-pr' to create PR to main`);
    } catch (error) {
      console.error('❌ Failed to finish feature:', error.message);
      process.exit(1);
    }
  }

  async createPR() {
    console.log('📝 Creating Pull Request...');
    
    try {
      // Ensure we're on dev
      if (this.getCurrentBranch() !== this.devBranch) {
        this.execGit(`git checkout ${this.devBranch}`);
      }
      
      // Push dev to ensure it's up to date
      this.execGit(`git push origin ${this.devBranch}`);
      
      // Check if gh CLI is available
      try {
        this.execGit('gh --version', true);
      } catch {
        console.log('📋 GitHub CLI not available. Manual PR creation:');
        console.log(`   1. Go to: https://github.com/janouser11/doux/compare/main...dev`);
        console.log(`   2. Create pull request`);
        console.log(`   3. Title: Summarize your changes`);
        console.log(`   4. Description: List what was changed and why`);
        return;
      }

      // Create PR using GitHub CLI
      const prTitle = await this.promptPRTitle();
      const prBody = this.generatePRBody();
      
      const prCommand = `gh pr create --title "${prTitle}" --body "${prBody}" --base ${this.mainBranch} --head ${this.devBranch}`;
      this.execGit(prCommand);
      
      console.log('✅ Pull Request created successfully!');
    } catch (error) {
      console.error('❌ Failed to create PR:', error.message);
      process.exit(1);
    }
  }

  async promptFeatureName() {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    return new Promise((resolve) => {
      rl.question('Enter feature name (e.g., "oauth-fix", "ui-improvements"): ', (answer) => {
        rl.close();
        resolve(answer.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-'));
      });
    });
  }

  async promptPRTitle() {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    return new Promise((resolve) => {
      rl.question('Enter PR title: ', (answer) => {
        rl.close();
        resolve(answer.trim());
      });
    });
  }

  generatePRBody() {
    try {
      // Get commit messages since last main merge
      const commits = this.execGit(`git log ${this.mainBranch}..${this.devBranch} --oneline`, true);
      const commitList = commits.trim().split('\n').filter(line => line.trim());
      
      let body = '## Summary\n\n';
      body += 'Changes since last main branch merge:\n\n';
      
      commitList.forEach(commit => {
        body += `- ${commit}\n`;
      });
      
      body += '\n## Test Plan\n\n';
      body += '- [ ] Code builds successfully\n';
      body += '- [ ] Tests pass\n';
      body += '- [ ] Manual testing completed\n';
      body += '- [ ] OAuth functionality verified (if applicable)\n\n';
      
      // Remove co-author as per requirements
      body += 'Ready for review and deployment to production.';
      
      return body;
    } catch {
      return 'Changes ready for review and deployment to production.';
    }
  }

  syncWithMain() {
    console.log('🔄 Syncing dev with main...');
    
    try {
      // Ensure we're on dev
      this.execGit(`git checkout ${this.devBranch}`);
      
      // Fetch latest main
      this.execGit('git fetch origin main');
      
      // Merge main into dev
      this.execGit(`git merge origin/${this.mainBranch}`);
      
      // Push updated dev
      this.execGit(`git push origin ${this.devBranch}`);
      
      console.log('✅ Dev branch synced with main');
    } catch (error) {
      console.error('❌ Failed to sync with main:', error.message);
      process.exit(1);
    }
  }

  status() {
    console.log('📊 Git Workflow Status\n');
    
    try {
      const currentBranch = this.getCurrentBranch();
      console.log(`Current branch: ${currentBranch}`);
      
      // Check if branch is clean
      const status = this.execGit('git status --porcelain', true);
      if (status.trim()) {
        console.log('⚠️  Uncommitted changes detected');
      } else {
        console.log('✅ Working directory clean');
      }
      
      // Check branch relationships
      if (currentBranch === this.devBranch) {
        try {
          const behind = this.execGit(`git rev-list --count HEAD..origin/${this.mainBranch}`, true).trim();
          const ahead = this.execGit(`git rev-list --count origin/${this.mainBranch}..HEAD`, true).trim();
          
          console.log(`Dev vs Main: ${ahead} ahead, ${behind} behind`);
        } catch {
          console.log('Could not compare with main branch');
        }
      }
      
      console.log('\n🚀 Available commands:');
      console.log('  npm run git:start-feature   - Start new feature branch');
      console.log('  npm run git:finish-feature  - Merge feature to dev');
      console.log('  npm run git:create-pr       - Create PR from dev to main');
      console.log('  npm run git:sync            - Sync dev with main');
      console.log('  npm run git:status          - Show this status');
    } catch (error) {
      console.error('❌ Failed to get status:', error.message);
    }
  }
}

// CLI Interface
if (require.main === module) {
  const command = process.argv[2];
  const arg = process.argv[3];
  
  const workflow = new GitWorkflow();
  
  switch (command) {
    case 'start-feature':
      workflow.startFeature(arg);
      break;
    case 'finish-feature':
      workflow.finishFeature();
      break;
    case 'create-pr':
      workflow.createPR();
      break;
    case 'sync':
      workflow.syncWithMain();
      break;
    case 'status':
      workflow.status();
      break;
    default:
      console.log('Git Workflow Commands:');
      console.log('  start-feature [name]  - Start new feature branch');
      console.log('  finish-feature        - Merge feature to dev');
      console.log('  create-pr            - Create PR from dev to main');
      console.log('  sync                 - Sync dev with main');
      console.log('  status               - Show workflow status');
  }
}

module.exports = GitWorkflow;