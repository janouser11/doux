# Setting Up Claude PR Reviews

## Option 1: Claude GitHub App (Easiest)

1. **Install the Claude GitHub App**:
   - Go to: https://github.com/apps/claude-ai
   - Click "Install"
   - Select your repository (janouser11/doux)
   - Grant permissions

2. **Configuration** (already done):
   - The `.github/claude.yml` file configures Claude's behavior
   - Claude will automatically review all PRs

3. **How it works**:
   - Open a PR → Claude reviews automatically
   - Comment `@claude review` → Get another review
   - Comment `@claude explain [code]` → Get explanations

## Option 2: Custom Claude Workflow (Already Created)

If you don't have the GitHub App, use our custom workflow:

1. **Add your Claude API key** to repository secrets:
   - Go to: Settings → Secrets and variables → Actions
   - Click "New repository secret"
   - Name: `CLAUDE_API_KEY`
   - Value: Your Claude API key from https://console.anthropic.com

2. **How it works**:
   - The `.github/workflows/claude-pr-review.yml` workflow runs on every PR
   - Uses Claude API directly to review code
   - Posts review as a comment

## Option 3: Coderabbit AI (Alternative)

If you prefer a ready-made solution:

1. **Install CodeRabbit**:
   - Go to: https://coderabbit.ai
   - Sign up and connect your GitHub
   - Install on your repository

2. **Configure**:
   ```yaml
   # .github/coderabbit.yml
   reviews:
     auto_review: true
     review_draft_prs: false
   ```

## Using Claude Reviews

Once set up, Claude will:
- ✅ Automatically review every PR
- ✅ Check for bugs, security issues, performance
- ✅ Suggest improvements
- ✅ Respond to your questions in comments

### Commands You Can Use:
- `@claude review` - Request a review
- `@claude explain this function` - Get explanations
- `@claude suggest improvements` - Get suggestions
- `@claude check security` - Security analysis
- `@claude write tests` - Get test suggestions

## Best Practices

1. **Don't rely solely on Claude** - Use it as a helper
2. **Claude might miss context** - Provide PR descriptions
3. **Claude is not perfect** - Verify suggestions
4. **Use for learning** - Ask Claude to explain its suggestions