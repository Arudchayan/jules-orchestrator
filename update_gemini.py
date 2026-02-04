file_path = 'src/lib/gemini.ts'

with open(file_path, 'r') as f:
    content = f.read()

# 1. Update Signature
old_sig = """  async generateTasks(
    goal: string,
    completedTasks: string[] = [],
    failedTasks: string[] = [],
    repoSummary?: string
  ): Promise<GeneratedTask[]> {"""

new_sig = """  async generateTasks(
    goal: string,
    completedTasks: string[] = [],
    failedTasks: string[] = [],
    repoSummary?: string,
    taskCount: number = 5
  ): Promise<GeneratedTask[]> {"""

content = content.replace(old_sig, new_sig)

# 2. Update Prompt
# I'll replace the systemPrompt definition block
old_prompt_start = "const systemPrompt = `"
# I will use regex to find the whole template literal or just replace specific lines.
# Replacing lines is safer if they match.

# Replace Instructions line 2
content = content.replace('2. Generate 3-5 next logical steps (tasks).',
                          '2. Generate exactly ${taskCount} next logical steps (tasks).')

# Replace Repo Context instruction to be more emphatic
content = content.replace('Repository Context:', 'Repository Context (USE THIS DEEP ANALYSIS):')

with open(file_path, 'w') as f:
    f.write(content)
