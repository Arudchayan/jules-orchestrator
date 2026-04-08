const fs = require('fs');
let content = fs.readFileSync('src/app/agents/page.tsx', 'utf8');

content = content.replace(/Agent Group/g, 'AgentGroup');
content = content.replace(/agent Group/g, 'agentGroup');

fs.writeFileSync('src/app/agents/page.tsx', content);
