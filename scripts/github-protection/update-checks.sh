#!/bin/bash
# Update required status checks for protected branches

set -e

REPO="janouser11/doux"
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[0;33m'
NC='\033[0m' # No Color

# Function to update status checks
update_checks() {
    local branch=$1
    shift
    local checks=("$@")
    
    # Get current protection settings
    CURRENT=$(gh api repos/$REPO/branches/$branch/protection 2>/dev/null || echo "{}")
    
    if [[ "$CURRENT" == "{}" ]]; then
        echo -e "${RED}Error: $branch branch is not protected. Run setup-protection.sh first.${NC}"
        return 1
    fi
    
    # Build contexts array (compact JSON)
    CONTEXTS_JSON=$(printf '%s\n' "${checks[@]}" | jq -R . | jq -s -c .)
    
    # Extract current settings
    STRICT=$(echo "$CURRENT" | jq -r '.required_status_checks.strict // true')
    
    # Update only the status checks
    echo "Updating $branch branch status checks..."
    
    # Create JSON payload
    PAYLOAD=$(jq -n --arg strict "$STRICT" --argjson contexts "$CONTEXTS_JSON" '{strict: ($strict == "true"), contexts: $contexts}')
    
    # Use input flag for proper JSON handling
    echo "$PAYLOAD" | gh api repos/$REPO/branches/$branch/protection/required_status_checks \
        --method PATCH \
        --input - \
        >/dev/null 2>&1
    
    echo -e "${GREEN}✓ Updated $branch branch with checks: ${checks[*]}${NC}"
}

# Parse command line arguments
if [[ $# -lt 2 ]]; then
    echo "Usage: $0 <branch> <check1> [check2] [check3] ..."
    echo ""
    echo "Examples:"
    echo "  $0 main test-suite build-application deploy-preview"
    echo "  $0 dev test-suite"
    echo ""
    echo "Available CI job names:"
    echo "  - test-suite"
    echo "  - build-application"
    echo "  - type-check"
    echo "  - security-scan"
    echo "  - accessibility-test"
    echo "  - performance-test"
    echo "  - deploy-preview"
    exit 1
fi

BRANCH=$1
shift
CHECKS=("$@")

# Validate branch
if [[ "$BRANCH" != "main" && "$BRANCH" != "dev" ]]; then
    echo -e "${RED}Error: Only 'main' and 'dev' branches can be updated${NC}"
    exit 1
fi

echo "🔄 Updating required status checks for $BRANCH branch..."
echo "New checks: ${CHECKS[*]}"
echo ""

update_checks "$BRANCH" "${CHECKS[@]}"

echo ""
echo "Run './validate-rules.sh' to verify the changes."