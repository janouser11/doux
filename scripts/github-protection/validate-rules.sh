#!/bin/bash
# Validate branch protection rules are properly configured

set -e

REPO="janouser11/doux"
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[0;33m'
NC='\033[0m' # No Color

echo "🔍 Validating branch protection for $REPO..."
echo ""

# Function to check protection rule
check_protection() {
    local branch=$1
    local rule=$2
    local expected=$3
    local actual=$4
    
    if [[ "$actual" == *"$expected"* ]]; then
        echo -e "  ${GREEN}✓${NC} $rule: $expected"
    else
        echo -e "  ${RED}✗${NC} $rule: Expected '$expected', got '$actual'"
        return 1
    fi
}

# Check main branch
echo "📋 Main branch protection:"
MAIN_PROTECTION=$(gh api repos/$REPO/branches/main/protection 2>/dev/null || echo "{}")

if [[ "$MAIN_PROTECTION" == "{}" ]]; then
    echo -e "${RED}✗ Main branch is not protected!${NC}"
else
    # Check required status checks
    REQUIRED_CHECKS=$(echo "$MAIN_PROTECTION" | jq -r '.required_status_checks.contexts | join(",")')
    check_protection "main" "Required status checks" "test-suite,build-application" "$REQUIRED_CHECKS"
    
    # Check strict mode
    STRICT_MODE=$(echo "$MAIN_PROTECTION" | jq -r '.required_status_checks.strict')
    check_protection "main" "Strict mode" "true" "$STRICT_MODE"
    
    # Check linear history
    LINEAR_HISTORY=$(echo "$MAIN_PROTECTION" | jq -r '.required_linear_history.enabled')
    check_protection "main" "Linear history" "true" "$LINEAR_HISTORY"
    
    # Check force pushes
    FORCE_PUSHES=$(echo "$MAIN_PROTECTION" | jq -r '.allow_force_pushes.enabled')
    check_protection "main" "Allow force pushes" "false" "$FORCE_PUSHES"
    
    # Check deletions
    DELETIONS=$(echo "$MAIN_PROTECTION" | jq -r '.allow_deletions.enabled')
    check_protection "main" "Allow deletions" "false" "$DELETIONS"
fi

echo ""

# Check dev branch
echo "📋 Dev branch protection:"
DEV_PROTECTION=$(gh api repos/$REPO/branches/dev/protection 2>/dev/null || echo "{}")

if [[ "$DEV_PROTECTION" == "{}" ]]; then
    echo -e "${RED}✗ Dev branch is not protected!${NC}"
else
    # Check required status checks
    REQUIRED_CHECKS=$(echo "$DEV_PROTECTION" | jq -r '.required_status_checks.contexts | join(",")')
    check_protection "dev" "Required status checks" "test-suite" "$REQUIRED_CHECKS"
    
    # Check force pushes
    FORCE_PUSHES=$(echo "$DEV_PROTECTION" | jq -r '.allow_force_pushes.enabled')
    check_protection "dev" "Allow force pushes" "false" "$FORCE_PUSHES"
    
    # Check deletions
    DELETIONS=$(echo "$DEV_PROTECTION" | jq -r '.allow_deletions.enabled')
    check_protection "dev" "Allow deletions" "false" "$DELETIONS"
fi

echo ""
echo "💡 Tip: Run './protection-report.sh' for a detailed protection analysis."