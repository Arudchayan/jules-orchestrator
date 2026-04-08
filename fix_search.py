import re

with open("src/app/search/page.tsx", "r") as f:
    content = f.read()

# 1. Update FILTERS
filters_match = re.search(r'const FILTERS = \[(.*?)\] as const', content, re.DOTALL)
if filters_match:
    filters_content = filters_match.group(1)
    if "agentGroups" not in filters_content:
        new_filter = """
  {
    key: "agentGroups",
    label: "Agent Groups",
    description: "Multi-agent configurations",
  },"""
        new_filters_content = filters_content + new_filter
        content = content.replace(filters_content, new_filters_content)

# 2. Update SearchResult type (if it exists here, else wait)
content = content.replace('type: "session" | "workflow" | "integration" | "template" | "runbook" | "skill" | "alertRule" | "model" | "scheduledJob" | "incident"',
                          'type: "session" | "workflow" | "integration" | "template" | "runbook" | "skill" | "alertRule" | "model" | "scheduledJob" | "incident" | "agentGroup"')

# 3. Update TYPE_LABELS
content = content.replace('scheduledJob: "Scheduled Job",', 'scheduledJob: "Scheduled Job",\n  agentGroup: "Agent Group",')

# 4. Update TYPE_ICONS
content = content.replace('scheduledJob: Clock,', 'scheduledJob: Clock,\n  agentGroup: Bot,')

# 5. Update TYPE_KEYS
content = content.replace('scheduledJobs: "scheduledJob",', 'scheduledJobs: "scheduledJob",\n  agentGroups: "agentGroup",')

# 6. Update useAppStore call
content = content.replace('const { templates, runbooks, skills, models, alertRules, scheduledJobs, workflows } = useAppStore()',
                          'const { templates, runbooks, skills, models, alertRules, scheduledJobs, workflows, agentGroups } = useAppStore()')

# 7. Add map logic in localResults
mapping_code = """
    // Map Agent Groups
    agentGroups.forEach((group) => {
      results.push({
        id: group.id,
        type: "agentGroup",
        title: group.name,
        description: group.description || "Agent Group",
        url: `/agents?id=${group.id}`,
        metadata: { framework: group.framework, capabilities: group.capabilities.join(', ') },
        createdAt: group.createdAt,
        updatedAt: group.updatedAt,
        _updatedAtMs: new Date(group.updatedAt).getTime(),
        _searchIndex: (group.name + " " + (group.description || "") + " " + group.framework + " " + group.capabilities.join(', ')).toLowerCase()
      });
    });
"""

if "// Map Templates" in content:
    content = content.replace("// Map Templates", mapping_code + "\n    // Map Templates")

with open("src/app/search/page.tsx", "w") as f:
    f.write(content)
