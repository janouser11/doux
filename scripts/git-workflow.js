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
      // Ensure we're on main
      this.execGit(`git checkout ${this.mainBranch}`);
      
      // Pull latest main
      this.execGit(`git pull origin ${this.mainBranch}`);
      
      // Create and switch to feature branch
      this.execGit(`git checkout -b ${branchName}`);
      
      console.log(`✅ Feature branch '${branchName}' created and checked out`);
      console.log(`💡 Make your changes and use 'npm run git:create-pr' when done`);
    } catch (error) {
      console.error('❌ Failed to create feature branch:', error.message);
      process.exit(1);
    }
  }

  async finishFeature() {
    console.log('⚠️  The finish-feature command is deprecated.');
    console.log('💡 With progressive deployment, create a PR directly from your feature branch to main.');
    console.log('   Use: npm run git:create-pr');
  }

  async createPR() {
    console.log('📝 Creating Pull Request...');
    
    const currentBranch = this.getCurrentBranch();
    
    try {
      // Ensure we're on a feature branch
      if (currentBranch === this.mainBranch) {
        console.error('❌ Cannot create PR from main branch. Create a feature branch first.');
        process.exit(1);
      }
      
      // Push current branch to ensure it's up to date
      this.execGit(`git push origin ${currentBranch}`);
      
      // Check if gh CLI is available
      try {
        this.execGit('gh --version', true);
      } catch {
        console.log('📋 GitHub CLI not available. Manual PR creation:');
        console.log(`   1. Go to: https://github.com/janouser11/doux/compare/main...${currentBranch}`);
        console.log(`   2. Create pull request`);
        console.log(`   3. Title: Summarize your changes`);
        console.log(`   4. Description: List what was changed and why`);
        return;
      }

      // Create PR using GitHub CLI
      const prTitle = await this.promptPRTitle();
      const prBody = this.generatePRBody();
      
      const prCommand = `gh pr create --title "${prTitle}" --body "${prBody}" --base ${this.mainBranch} --head ${currentBranch}`;
      this.execGit(prCommand);
      
      console.log('✅ Pull Request created successfully!');
      console.log('🚀 After PR approval and merge, changes will automatically deploy to staging');
      console.log('✅ Once staging tests pass, deployment to production requires manual approval');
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
    const currentBranch = this.getCurrentBranch();
    
    try {
      // Get commit messages since last main merge
      const commits = this.execGit(`git log ${this.mainBranch}..${currentBranch} --oneline`, true);
      const commitList = commits.trim().split('\n').filter(line => line.trim());
      
      let body = '## Summary\n\n';
      body += 'Changes in this PR:\n\n';
      
      commitList.forEach(commit => {
        body += `- ${commit}\n`;
      });
      
      body += '\n## Deployment Process\n\n';
      body += 'Upon merge, this PR will:\n';
      body += '1. Automatically deploy to staging environment\n';
      body += '2. Run integration and E2E tests on staging\n';
      body += '3. Require manual approval for production deployment\n\n';
      
      body += '## Test Plan\n\n';
      body += '- [ ] Code builds successfully\n';
      body += '- [ ] Unit tests pass\n';
      body += '- [ ] Manual testing completed\n';
      body += '- [ ] OAuth functionality verified (if applicable)\n\n';
      
      body += 'Ready for review and progressive deployment.';
      
      return body;
    } catch {
      return 'Changes ready for review and progressive deployment.';
    }
  }

  syncWithMain() {
    console.log('🔄 Syncing current branch with main...');
    
    const currentBranch = this.getCurrentBranch();
    
    if (currentBranch === this.mainBranch) {
      console.log('✅ Already on main branch');
      return;
    }
    
    try {
      // Fetch latest main
      this.execGit('git fetch origin main');
      
      // Merge main into current branch
      this.execGit(`git merge origin/${this.mainBranch}`);
      
      console.log(`✅ ${currentBranch} synced with main`);
    } catch (error) {
      console.error('❌ Failed to sync with main:', error.message);
      process.exit(1);
    }
  }

  status() {
    console.log('📊 Git Workflow Status (Progressive Deployment)\n');
    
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
      if (currentBranch !== this.mainBranch) {
        try {
          const behind = this.execGit(`git rev-list --count HEAD..origin/${this.mainBranch}`, true).trim();
          const ahead = this.execGit(`git rev-list --count origin/${this.mainBranch}..HEAD`, true).trim();
          
          console.log(`${currentBranch} vs Main: ${ahead} ahead, ${behind} behind`);
        } catch {
          console.log('Could not compare with main branch');
        }
      }
      
      console.log('\n🚀 Progressive Deployment Workflow:');
      console.log('  1. npm run git:start-feature    - Create feature branch from main');
      console.log('  2. Make your changes and commit');
      console.log('  3. npm run git:create-pr        - Create PR to main');
      console.log('  4. After merge: Auto-deploy to staging → Manual approval → Production');
      
      console.log('\n📌 Available commands:');
      console.log('  npm run git:start-feature   - Start new feature branch from main');
      console.log('  npm run git:create-pr       - Create PR to main (triggers progressive deployment)');
      console.log('  npm run git:sync            - Sync current branch with main');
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
      console.log('Progressive Deployment Git Workflow Commands:');
      console.log('  start-feature [name]  - Start new feature branch from main');
      console.log('  create-pr            - Create PR to main (triggers deployment pipeline)');
      console.log('  sync                 - Sync current branch with main');
      console.log('  status               - Show workflow status');
  }
}

module.exports = GitWorkflow;