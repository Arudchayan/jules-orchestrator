const fs = require('fs');

const date = new Date().toISOString().split('T')[0];
const entry = `
${date} — Agent Groups UI Implementation
Opportunity: The AgentGroup state existed in the Zustand store and Data Management APIs, but there was no UI to create, edit, search, duplicate, or export/import agent groups. This left the user unable to configure Agent-to-Agent (A2A) orchestration.
Learning: Following the established collection page pattern (like Skills and Models) allowed rapid implementation of the Agent Groups page. Connecting it to the Global Search ensures these configurations are easily discoverable.
Prevention: When new domain entities are added to the global store, always build their corresponding collection UI, export/import mechanics, and global search mapping in tandem to maintain application feature parity.
`;

let content = fs.readFileSync('.jules/innovator.md', 'utf8');
content = content.trim() + '\n' + entry;
fs.writeFileSync('.jules/innovator.md', content);
