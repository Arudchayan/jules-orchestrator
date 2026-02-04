import re

file_path = 'src/lib/autopilot.ts'

with open(file_path, 'r') as f:
    content = f.read()

# 1. Update Interface
interface_additions = """  selectedBranch: string;

  // Execution Config
  executionMode: "batch" | "continuous";
  ideasPerBatch: number;"""

content = content.replace('selectedBranch: string;', interface_additions)

actions_additions = """  setSelectedBranch: (branch: string) => void;
  setExecutionMode: (mode: "batch" | "continuous") => void;
  setIdeasPerBatch: (count: number) => void;"""

content = content.replace('setSelectedBranch: (branch: string) => void;', actions_additions)

# 2. Update Initial State
initial_state_additions = """      model: "gemini-2.0-flash",
      selectedBranch: "",
      executionMode: "batch",
      ideasPerBatch: 5,"""

content = content.replace('model: "gemini-2.0-flash",\n      selectedBranch: "",', initial_state_additions)

# 3. Add Setters
setters_additions = """      setModel: (model) => set({ model }),
      setSelectedBranch: (selectedBranch) => set({ selectedBranch }),
      setExecutionMode: (executionMode) => set({ executionMode }),
      setIdeasPerBatch: (ideasPerBatch) => set({ ideasPerBatch }),"""

content = content.replace('setModel: (model) => set({ model }),\n      setSelectedBranch: (selectedBranch) => set({ selectedBranch }),', setters_additions)

# 4. Update Partialize
partialize_additions = """        model: state.model,
        selectedBranch: state.selectedBranch,
        executionMode: state.executionMode,
        ideasPerBatch: state.ideasPerBatch,"""

content = content.replace('model: state.model,\n        selectedBranch: state.selectedBranch,', partialize_additions)

# 5. Update Analysis Prompt
old_prompt = '"Analyze this repository. Explain the architecture, key technologies, and what features are implemented. Be concise but technical."'
new_prompt = '"Perform a DEEP ANALYSIS of this repository. 1. List all files recursively (excluding node_modules). 2. Read README.md, package.json, and AGENTS.md. 3. Summarize Tech Stack, File Structure, and Key Patterns. Output a COMPREHENSIVE report."'

content = content.replace(old_prompt, new_prompt)

# 6. Update Brainstorm Logic
# Replace the if condition
content = content.replace('// 4. Queue Empty & Analysis Done? Brainstorm!\n          if (!state.isThinking) {',
                          '// 4. Queue Empty & Analysis Done? Brainstorm!\n          const activeTasks = state.history.filter(t => t.status === "running");\n          const shouldBrainstorm = state.queue.length === 0 && !state.isThinking && (state.executionMode === "continuous" || activeTasks.length === 0);\n\n          if (shouldBrainstorm) {')

# Replace the log
content = content.replace('state.addLog("Queue empty. Brainstorming new tasks...");',
                          'state.addLog(`Queue empty (Mode: ${state.executionMode}). Brainstorming new tasks...`);')

# Replace the generateTasks call
old_call = """               const newTasks = await gemini.generateTasks(
                 state.goal,
                 completedTasks,
                 failedTasks,
                 state.repoSummary || undefined
               );"""

new_call = """               const newTasks = await gemini.generateTasks(
                 state.goal,
                 completedTasks,
                 failedTasks,
                 state.repoSummary || undefined,
                 state.ideasPerBatch
               );"""

content = content.replace(old_call, new_call)

with open(file_path, 'w') as f:
    f.write(content)
