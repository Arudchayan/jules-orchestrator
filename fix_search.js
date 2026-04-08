const fs = require('fs');
let content = fs.readFileSync('src/app/search/page.tsx', 'utf8');

// Add to the type imports
content = content.replace(
  /type Workflow,/g,
  'type AgentGroup,\n  type Workflow,'
);

// Add to useAppStore
content = content.replace(
  /const scheduledJobs = useAppStore\(\(state\) => state.scheduledJobs\)/g,
  'const scheduledJobs = useAppStore((state) => state.scheduledJobs)\n  const agentGroups = useAppStore((state) => state.agentGroups)'
);

// Add mapping
content = content.replace(
  /const localScheduledJobs:/g,
  `const localAgentGroups: SearchResult[] = agentGroups.map((g) => ({
      id: g.id,
      type: "agentGroup",
      title: g.name,
      description: g.description || "Agent Group",
      url: \`/agents?id=\${g.id}\`,
      metadata: { framework: g.framework, capabilities: g.capabilities.join(', ') },
      createdAt: g.createdAt,
      _searchIndex: (g.name + " " + (g.description || "") + " " + g.framework).toLowerCase(),
    }))

    const localScheduledJobs:`
);

// Add to merged
content = content.replace(
  /\.\.\.localScheduledJobs,/g,
  '...localScheduledJobs,\n      ...localAgentGroups,'
);

// Add to FILTER_CONFIG
content = content.replace(
  /scheduledJob: { label: "Scheduled Jobs", icon: Clock },/g,
  'scheduledJob: { label: "Scheduled Jobs", icon: Clock },\n  agentGroup: { label: "Agent Groups", icon: Bot },'
);

// Add Bot to lucide-react imports
content = content.replace(
  /BrainCircuit,/g,
  'Bot,\n  BrainCircuit,'
);

fs.writeFileSync('src/app/search/page.tsx', content);
