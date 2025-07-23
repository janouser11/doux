#!/bin/bash

# Simple Dependabot Auto-Merger using GitHub CLI
# Enables auto-merge on all open Dependabot PRs - GitHub will merge them when CI passes

echo "🤖 Setting up auto-merge for Dependabot PRs..."

# Get all open Dependabot PRs
dependabot_prs=$(gh pr list --author "dependabot[bot]" --state open --json number --jq '.[].number')

if [ -z "$dependabot_prs" ]; then
    echo "✅ No open Dependabot PRs found."
    exit 0
fi

echo "📋 Found Dependabot PRs: $(echo $dependabot_prs | tr '\n' ' ')"

# Enable auto-merge for each Dependabot PR
for pr in $dependabot_prs; do
    echo "🔄 Enabling auto-merge for PR #$pr..."
    
    # Enable auto-merge with squash method
    gh pr merge $pr --auto --squash
    
    if [ $? -eq 0 ]; then
        echo "✅ Auto-merge enabled for PR #$pr"
    else
        echo "❌ Failed to enable auto-merge for PR #$pr"
    fi
done

echo ""
echo "🎉 Auto-merge enabled for all Dependabot PRs!"
echo "📝 GitHub will automatically merge them when CI passes."
echo "🔍 You can monitor progress with: gh pr list --author 'dependabot[bot]'"