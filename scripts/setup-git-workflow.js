#!/usr/bin/env node

/**
 * Git Workflow Setup Script
 * Configures branch protection and automated git workflow
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

class GitWorkflowSetup {
  constructor() {
    this.projectRoot = process.cwd();
    this.gitDir = path.join(this.projectRoot, '.git');
    this.hooksDir = path.join(this.gitDir, 'hooks');
    this.sourceHooksDir = path.join(this.projectRoot, '.githooks');
  }

  setup() {
    console.log('🚀 Setting up Git Workflow Protection...\n');
    
    try {
      this.checkGitRepo();
      this.setupHooks();
      this.configureGitSettings();
      this.createBranches();
      this.showSuccess();
    } catch (error) {
      console.error('❌ Setup failed:', error.message);
      process.exit(1);
    }
  }

  checkGitRepo() {
    if (!fs.existsSync(this.gitDir)) {
      throw new Error('Not a git repository. Run "git init" first.');
    }
    console.log('✅ Git repository detected');
  }

  setupHooks() {
    console.log('🔧 Installing git hooks...');
    
    // Ensure hooks directory exists
    if (!fs.existsSync(this.hooksDir)) {
      fs.mkdirSync(this.hooksDir, { recursive: true });
    }

    // Copy pre-push hook
    const prePushSource = path.join(this.sourceHooksDir, 'pre-push');
    const prePushTarget = path.join(this.hooksDir, 'pre-push');
    
    if (fs.existsSync(prePushSource)) {
      fs.copyFileSync(prePushSource, prePushTarget);
      fs.chmodSync(prePushTarget, '755');
      console.log('✅ Pre-push hook installed');
    } else {
      console.log('⚠️  Pre-push hook source not found');
    }

    // Copy pre-commit hook
    const preCommitSource = path.join(this.sourceHooksDir, 'pre-commit');
    const preCommitTarget = path.join(this.hooksDir, 'pre-commit');
    
    if (fs.existsSync(preCommitSource)) {
      fs.copyFileSync(preCommitSource, preCommitTarget);
      fs.chmodSync(preCommitTarget, '755');
      console.log('✅ Pre-commit hook installed');
    } else {
      console.log('⚠️  Pre-commit hook source not found');
    }

    // Copy commit-msg hook
    const commitMsgSource = path.join(this.sourceHooksDir, 'commit-msg');
    const commitMsgTarget = path.join(this.hooksDir, 'commit-msg');
    
    if (fs.existsSync(commitMsgSource)) {
      fs.copyFileSync(commitMsgSource, commitMsgTarget);
      fs.chmodSync(commitMsgTarget, '755');
      console.log('✅ Commit-msg hook installed');
    } else {
      console.log('⚠️  Commit-msg hook source not found');
    }

    // Set git hooks path (optional, for custom hooks location)
    try {
      execSync('git config core.hooksPath .githooks', { stdio: 'pipe' });
      console.log('✅ Git hooks path configured');
    } catch (error) {
      console.log('⚠️  Could not set custom hooks path (git version may not support it)');
    }
  }

  configureGitSettings() {
    console.log('⚙️  Configuring git settings...');
    
    try {
      // Configure push behavior
      execSync('git config push.default simple', { stdio: 'pipe' });
      
      // Configure branch tracking
      execSync('git config branch.autosetupmerge always', { stdio: 'pipe' });
      execSync('git config branch.autosetuprebase always', { stdio: 'pipe' });
      
      console.log('✅ Git configuration updated');
    } catch (error) {
      console.log('⚠️  Some git configurations may not have been applied');
    }
  }

  createBranches() {
    console.log('🌿 Ensuring required branches exist...');
    
    try {
      // Check if dev branch exists
      try {
        execSync('git show-ref --verify --quiet refs/heads/dev', { stdio: 'pipe' });
        console.log('✅ Dev branch exists');
      } catch {
        // Create dev branch from main
        execSync('git checkout -b dev main', { stdio: 'pipe' });
        console.log('✅ Dev branch created');
      }

      // Switch back to dev if not already there
      const currentBranch = execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf8' }).trim();
      if (currentBranch !== 'dev') {
        execSync('git checkout dev', { stdio: 'pipe' });
        console.log('✅ Switched to dev branch');
      }
    } catch (error) {
      console.log('⚠️  Branch setup encountered issues:', error.message);
    }
  }

  showSuccess() {
    console.log('\n🎉 Git Workflow Protection Setup Complete!\n');
    console.log('📋 What was configured:');
    console.log('  ✅ Pre-push hook to block direct main pushes');
    console.log('  ✅ Pre-commit hook for quality checks (linting, types)');
    console.log('  ✅ Commit-msg hook to prevent Claude co-authorship');
    console.log('  ✅ Git settings for proper branch behavior');
    console.log('  ✅ Dev branch created/verified');
    console.log('  ✅ Currently on dev branch\n');
    
    console.log('🚀 Next steps:');
    console.log('  • Use npm scripts for git workflow');
    console.log('  • Always work on dev or feature branches');
    console.log('  • Create PRs for main branch merges');
    console.log('  • Use npm run git:create-pr for automatic PR creation\n');
    
    console.log('🛡️  Branch Protection Active:');
    console.log('  • Direct pushes to main are now blocked');
    console.log('  • Use --no-verify only for emergency hotfixes');
    console.log('  • All changes must go through dev → PR → main\n');
  }
}

// CLI Interface
if (require.main === module) {
  const setup = new GitWorkflowSetup();
  setup.setup();
}

module.exports = GitWorkflowSetup;