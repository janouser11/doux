#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

function execCommand(command, silent = false) {
  try {
    const output = execSync(command, { encoding: 'utf8' });
    if (!silent) console.log(output.trim());
    return output.trim();
  } catch (error) {
    return null;
  }
}

async function checkNgrokInstalled() {
  console.log(`${colors.cyan}🔍 Checking ngrok installation...${colors.reset}`);
  
  const ngrokVersion = execCommand('ngrok version', true);
  if (!ngrokVersion) {
    console.log(`${colors.red}❌ ngrok is not installed${colors.reset}`);
    console.log(`${colors.yellow}Please install ngrok:${colors.reset}`);
    console.log(`  ${colors.blue}brew install ngrok${colors.reset} (macOS)`);
    console.log(`  Or download from: ${colors.blue}https://ngrok.com/download${colors.reset}`);
    return false;
  }
  
  console.log(`${colors.green}✅ ngrok installed: ${ngrokVersion}${colors.reset}`);
  return true;
}

async function checkNgrokAuth() {
  console.log(`\n${colors.cyan}🔐 Checking ngrok authentication...${colors.reset}`);
  
  // Check if authtoken is configured
  const configPath = path.join(process.env.HOME, '.ngrok2', 'ngrok.yml');
  if (!fs.existsSync(configPath)) {
    console.log(`${colors.yellow}⚠️  ngrok not authenticated${colors.reset}`);
    console.log(`${colors.yellow}Get your authtoken from: https://dashboard.ngrok.com/auth/your-authtoken${colors.reset}`);
    
    const authtoken = await question(`${colors.cyan}Enter your ngrok authtoken: ${colors.reset}`);
    if (authtoken) {
      execCommand(`ngrok config add-authtoken ${authtoken}`);
      console.log(`${colors.green}✅ ngrok authenticated${colors.reset}`);
    } else {
      console.log(`${colors.red}❌ Authentication required for ngrok${colors.reset}`);
      return false;
    }
  } else {
    console.log(`${colors.green}✅ ngrok already authenticated${colors.reset}`);
  }
  
  return true;
}

async function generateNgrokConfig() {
  console.log(`\n${colors.cyan}📝 Generating ngrok configuration...${colors.reset}`);
  
  const hasPaidAccount = await question(`${colors.cyan}Do you have a paid ngrok account with custom subdomain? (y/n): ${colors.reset}`);
  
  let ngrokCommand;
  let webhookUrl;
  
  if (hasPaidAccount.toLowerCase() === 'y') {
    const subdomain = await question(`${colors.cyan}Enter your custom subdomain (e.g., 'doux-dev'): ${colors.reset}`);
    ngrokCommand = `ngrok http 3000 --subdomain=${subdomain}`;
    webhookUrl = `https://${subdomain}.ngrok.io/api/webhooks/lemonsqueezy`;
  } else {
    ngrokCommand = 'ngrok http 3000';
    webhookUrl = 'https://[YOUR-NGROK-ID].ngrok.io/api/webhooks/lemonsqueezy';
    console.log(`${colors.yellow}Note: Free ngrok URLs change each time. You'll need to update the webhook URL in Lemon Squeezy.${colors.reset}`);
  }
  
  // Save ngrok config
  const ngrokConfig = {
    command: ngrokCommand,
    webhookUrl: webhookUrl,
    isPaid: hasPaidAccount.toLowerCase() === 'y'
  };
  
  fs.writeFileSync(
    path.join(process.cwd(), '.ngrok-config.json'),
    JSON.stringify(ngrokConfig, null, 2)
  );
  
  console.log(`${colors.green}✅ Configuration saved to .ngrok-config.json${colors.reset}`);
  
  return ngrokConfig;
}

async function createStartScript() {
  console.log(`\n${colors.cyan}🚀 Creating start script...${colors.reset}`);
  
  const scriptContent = `#!/bin/bash
# Auto-generated ngrok start script

echo "🌐 Starting ngrok tunnel..."
echo ""

# Load configuration
CONFIG=$(cat .ngrok-config.json 2>/dev/null)
if [ -z "$CONFIG" ]; then
  echo "❌ No ngrok configuration found. Run: npm run ngrok:setup"
  exit 1
fi

# Extract command
COMMAND=$(echo "$CONFIG" | grep '"command"' | cut -d'"' -f4)

# Start ngrok
echo "Running: $COMMAND"
$COMMAND
`;

  const scriptPath = path.join(process.cwd(), 'start-ngrok.sh');
  fs.writeFileSync(scriptPath, scriptContent);
  execCommand(`chmod +x ${scriptPath}`);
  
  console.log(`${colors.green}✅ Start script created: start-ngrok.sh${colors.reset}`);
}

async function displayInstructions(config) {
  console.log(`\n${colors.bright}${colors.green}✨ ngrok setup complete!${colors.reset}\n`);
  
  console.log(`${colors.bright}${colors.cyan}📋 Next Steps:${colors.reset}`);
  console.log(`${colors.yellow}1. Start ngrok:${colors.reset}`);
  console.log(`   ${colors.blue}./start-ngrok.sh${colors.reset}`);
  console.log(`   or`);
  console.log(`   ${colors.blue}npm run ngrok:start${colors.reset}`);
  
  console.log(`\n${colors.yellow}2. Configure webhook in Lemon Squeezy:${colors.reset}`);
  console.log(`   - Name: ${colors.blue}Development Webhook (Local)${colors.reset}`);
  
  if (config.isPaid) {
    console.log(`   - URL: ${colors.bright}${colors.blue}${config.webhookUrl}${colors.reset}`);
  } else {
    console.log(`   - URL: ${colors.blue}[Check ngrok output for URL]/api/webhooks/lemonsqueezy${colors.reset}`);
    console.log(`   ${colors.yellow}Note: You'll see the URL when ngrok starts${colors.reset}`);
  }
  
  console.log(`   - Secret: ${colors.blue}84fdae2fc2da0e6c5c64a4aaf61e821dee0${colors.reset}`);
  
  console.log(`\n${colors.yellow}3. Test the setup:${colors.reset}`);
  console.log(`   ${colors.blue}npm run test:payments:local${colors.reset}`);
  
  console.log(`\n${colors.cyan}📚 Full documentation: DUAL_WEBHOOK_SETUP.md${colors.reset}`);
}

async function main() {
  console.log(`${colors.bright}${colors.magenta}🔧 ngrok Setup for Local Webhook Testing${colors.reset}\n`);
  
  // Check ngrok installation
  if (!await checkNgrokInstalled()) {
    rl.close();
    process.exit(1);
  }
  
  // Check authentication
  if (!await checkNgrokAuth()) {
    rl.close();
    process.exit(1);
  }
  
  // Generate configuration
  const config = await generateNgrokConfig();
  
  // Create start script
  await createStartScript();
  
  // Update .gitignore
  const gitignorePath = path.join(process.cwd(), '.gitignore');
  const gitignoreContent = fs.readFileSync(gitignorePath, 'utf8');
  if (!gitignoreContent.includes('.ngrok-config.json')) {
    fs.appendFileSync(gitignorePath, '\n# ngrok configuration\n.ngrok-config.json\nstart-ngrok.sh\n');
    console.log(`${colors.green}✅ Updated .gitignore${colors.reset}`);
  }
  
  // Display instructions
  await displayInstructions(config);
  
  rl.close();
}

// Run setup
main().catch(error => {
  console.error(`${colors.red}Error: ${error.message}${colors.reset}`);
  rl.close();
  process.exit(1);
});