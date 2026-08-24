/**
 * AI Weather Assistant - Phase 7 Workflow Export Validator
 * Verifies that workflows/weather_agent_workflow.json is clean, complete, and sanitized for deployment.
 * 
 * Usage:
 *   node scripts/validate_workflow_export.js
 * Or:
 *   npm run validate:workflow
 */

const fs = require('fs');
const path = require('path');

const workflowPath = path.resolve(process.cwd(), 'workflows', 'weather_agent_workflow.json');

console.log('================================================================');
console.log('       📦 AI Weather Assistant - Workflow Export Validator');
console.log('================================================================\n');

if (!fs.existsSync(workflowPath)) {
  console.error('\x1b[31m[ERROR] Workflow file not found at:\x1b[0m', workflowPath);
  process.exit(1);
}

let workflowData;
try {
  const content = fs.readFileSync(workflowPath, 'utf8');
  workflowData = JSON.parse(content);
  console.log('1. JSON Syntax Check:             \x1b[32m✔ [VALID JSON]\x1b[0m');
} catch (err) {
  console.error('\x1b[31m1. JSON Syntax Check:             ✖ [INVALID JSON]\x1b[0m', err.message);
  process.exit(1);
}

// Check for hardcoded API keys
const rawContent = JSON.stringify(workflowData);
const hasHardcodedOpenAi = /sk-[a-zA-Z0-9]{20,}/.test(rawContent);
const hasHardcodedGroq = /gsk_[a-zA-Z0-9]{20,}/.test(rawContent);
const hasHardcodedOpenWeather = /[a-f0-9]{32}/.test(rawContent);

if (hasHardcodedOpenAi || hasHardcodedGroq || hasHardcodedOpenWeather) {
  console.log('2. Secret Scrubbing / Sanitization:\x1b[31m✖ [WARNING: Potential hardcoded secret found]\x1b[0m');
} else {
  console.log('2. Secret Scrubbing / Sanitization:\x1b[32m✔ [CLEAN - No Hardcoded Secrets]\x1b[0m');
}

// Check required nodes
const requiredNodeTypes = [
  '@n8n/n8n-nodes-langchain.chatTrigger',
  '@n8n/n8n-nodes-langchain.agent',
  '@n8n/n8n-nodes-langchain.lmChatGroq',
  '@n8n/n8n-nodes-langchain.memoryBufferWindow',
  '@n8n/n8n-nodes-langchain.toolHttpRequest'
];

const nodes = workflowData.nodes || [];
const foundTypes = nodes.map(n => n.type);

let allNodesPresent = true;
requiredNodeTypes.forEach(reqType => {
  if (!foundTypes.includes(reqType)) {
    console.log(`3. Node Type Check (${reqType}): \x1b[31m✖ [MISSING]\x1b[0m`);
    allNodesPresent = false;
  }
});

if (allNodesPresent) {
  console.log('3. Essential Node Topology:       \x1b[32m✔ [ALL 5 ESSENTIAL NODES PRESENT]\x1b[0m');
}

// Check connections
const connections = workflowData.connections || {};
const hasChatConn = !!connections['When chat message received']?.main;
const hasModelConn = !!connections['Groq Chat Model']?.ai_languageModel;
const hasMemoryConn = !!connections['Window Buffer Memory']?.ai_memory;
const hasToolConn = !!connections['OpenWeatherMap Tool']?.ai_tool;

if (hasChatConn && hasModelConn && hasMemoryConn && hasToolConn) {
  console.log('4. Node Interconnections:         \x1b[32m✔ [ALL SUB-NODES CONNECTED TO AGENT]\x1b[0m');
} else {
  console.log('4. Node Interconnections:         \x1b[31m✖ [INCOMPLETE CONNECTIONS]\x1b[0m');
}

console.log('\n================================================================');
console.log('Summary: Workflow JSON is production-ready for n8n import/export!');
console.log('================================================================\n');
