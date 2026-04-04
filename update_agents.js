const fs = require('fs');

let content = fs.readFileSync('src/app/agents/page.tsx', 'utf8');

// Replacements
content = content.replace(/CustomSkill/g, 'AgentGroup');
content = content.replace(/Skill/g, 'Agent Group');
content = content.replace(/skill/g, 'agentGroup');
content = content.replace(/skills/g, 'agentGroups');
content = content.replace(/Skills/g, 'Agent Groups');

fs.writeFileSync('src/app/agents/page.tsx', content);
