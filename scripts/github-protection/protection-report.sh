#!/bin/bash
# Generate comprehensive protection report

set -e

REPO="janouser11/doux"
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo "📊 GitHub Protection Report for $REPO"
echo "Generated: $(date)"
echo "================================================"
echo ""

# Function to format boolean values
format_bool() {
    if [[ "$1" == "true" ]]; then
        echo -e "${GREEN}Enabled${NC}"
    else
        echo -e "${YELLOW}Disabled${NC}"
    fi
}

# Function to analyze branch protection
analyze_branch() {
    local branch=$1
    local protection=$(gh api repos/$REPO/branches/$branch/protection 2>/dev/null || echo "{}")
    
    echo -e "${BLUE}$branch Branch Protection${NC}"
    echo "------------------------"
    
    if [[ "$protection" == "{}" ]]; then
        echo -e "${RED}⚠️  No protection rules configured${NC}"
        return
    fi
    
    # Required Status Checks
    echo "📋 Required Status Checks:"
    CHECKS=$(echo "$protection" | jq -r '.required_status_checks.contexts[]' 2>/dev/null || echo "None")
    if [[ "$CHECKS" == "" || "$CHECKS" == "None" ]]; then
        echo "   None required"
    else
        echo "$CHECKS" | while read -r check; do
            echo "   ✓ $check"
        done
    fi
    
    STRICT=$(echo "$protection" | jq -r '.required_status_checks.strict' 2>/dev/null || echo "false")
    echo "   Strict mode: $(format_bool $STRICT)"
    
    # Pull Request Reviews
    echo ""
    echo "👥 Pull Request Reviews:"
    REVIEWS=$(echo "$protection" | jq -r '.required_pull_request_reviews' 2>/dev/null || echo "null")
    if [[ "$REVIEWS" == "null" ]]; then
        echo "   Not required"
    else
        COUNT=$(echo "$REVIEWS" | jq -r '.required_approving_review_count' 2>/dev/null || echo "0")
        DISMISS=$(echo "$REVIEWS" | jq -r '.dismiss_stale_reviews' 2>/dev/null || echo "false")
        echo "   Required approvals: $COUNT"
        echo "   Dismiss stale reviews: $(format_bool $DISMISS)"
    fi
    
    # Enforcement Settings
    echo ""
    echo "🔒 Enforcement Settings:"
    ADMIN=$(echo "$protection" | jq -r '.enforce_admins.enabled' 2>/dev/null || echo "false")
    echo "   Enforce for admins: $(format_bool $ADMIN)"
    
    LINEAR=$(echo "$protection" | jq -r '.required_linear_history.enabled' 2>/dev/null || echo "false")
    echo "   Require linear history: $(format_bool $LINEAR)"
    
    FORCE=$(echo "$protection" | jq -r '.allow_force_pushes.enabled' 2>/dev/null || echo "false")
    echo "   Allow force pushes: $(format_bool $FORCE)"
    
    DELETE=$(echo "$protection" | jq -r '.allow_deletions.enabled' 2>/dev/null || echo "false")
    echo "   Allow deletions: $(format_bool $DELETE)"
    
    AUTO_MERGE=$(echo "$protection" | jq -r '.allow_auto_merge.enabled' 2>/dev/null || echo "false")
    echo "   Allow auto-merge: $(format_bool $AUTO_MERGE)"
    
    echo ""
}

# Analyze main and dev branches
analyze_branch "main"
echo ""
analyze_branch "dev"

# Repository-wide settings
echo -e "${BLUE}Repository Settings${NC}"
echo "------------------------"
REPO_INFO=$(gh api repos/$REPO)
DEFAULT_BRANCH=$(echo "$REPO_INFO" | jq -r '.default_branch')
PRIVATE=$(echo "$REPO_INFO" | jq -r '.private')
echo "Default branch: $DEFAULT_BRANCH"
echo "Repository visibility: $(if [[ "$PRIVATE" == "true" ]]; then echo "Private"; else echo "Public"; fi)"

# Check for other branches
echo ""
echo -e "${BLUE}Other Branches${NC}"
echo "------------------------"
OTHER_BRANCHES=$(gh api repos/$REPO/branches | jq -r '.[].name' | grep -v -E '^(main|dev)$' || true)
if [[ -z "$OTHER_BRANCHES" ]]; then
    echo "No feature branches found"
else
    echo "$OTHER_BRANCHES" | while read -r branch; do
        echo "• $branch"
    done
fi

echo ""
echo "================================================"
echo "💡 Use './update-checks.sh' to modify required status checks"
echo "🚨 Use './emergency-override.sh' for temporary protection removal"