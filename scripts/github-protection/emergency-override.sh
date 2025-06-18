#!/bin/bash
# Emergency override script for temporary protection removal

set -e

REPO="janouser11/doux"
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[0;33m'
NC='\033[0m' # No Color

echo -e "${RED}⚠️  EMERGENCY OVERRIDE - Branch Protection${NC}"
echo "================================================"
echo ""
echo "This script temporarily disables branch protection."
echo "Protection will be automatically restored after 30 minutes."
echo ""
echo -e "${YELLOW}Are you sure you want to continue? (yes/no)${NC}"
read -r CONFIRM

if [[ "$CONFIRM" != "yes" ]]; then
    echo "Operation cancelled."
    exit 0
fi

# Function to disable protection
disable_protection() {
    local branch=$1
    echo "🔓 Disabling $branch branch protection..."
    gh api repos/$REPO/branches/$branch/protection \
        --method DELETE \
        >/dev/null 2>&1 || true
    echo -e "${GREEN}✓ $branch branch protection disabled${NC}"
}

# Function to restore protection
restore_protection() {
    echo ""
    echo "🔄 Restoring branch protection..."
    ./setup-protection.sh
}

# Log the override
echo ""
echo "📝 Logging emergency override..."
LOG_FILE="emergency-overrides.log"
echo "[$(date)] Emergency override initiated by $(git config user.name || echo 'Unknown')" >> "$LOG_FILE"

# Disable protection
disable_protection "main"
disable_protection "dev"

echo ""
echo -e "${YELLOW}⏰ Protection disabled. Setting up auto-restore in 30 minutes...${NC}"

# Create restore script that will run in background
cat > restore-protection-delayed.sh << 'EOF'
#!/bin/bash
sleep 1800  # 30 minutes
cd "$(dirname "$0")"
./setup-protection.sh
echo "[$(date)] Protection automatically restored" >> emergency-overrides.log
rm -f restore-protection-delayed.sh
EOF

chmod +x restore-protection-delayed.sh

# Run restore in background
nohup ./restore-protection-delayed.sh > /dev/null 2>&1 &
RESTORE_PID=$!

echo -e "${GREEN}✓ Auto-restore scheduled (PID: $RESTORE_PID)${NC}"
echo ""
echo "⚡ You can now perform emergency operations."
echo "💡 To restore protection immediately, run: ./setup-protection.sh"
echo ""
echo -e "${RED}Remember: All actions during this period are logged.${NC}"