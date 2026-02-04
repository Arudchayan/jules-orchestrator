import re

path = 'src/lib/autopilot.ts'
with open(path, 'r') as f:
    content = f.read()

# Remove duplicate initial state
dup_state = """      executionMode: "batch",
      ideasPerBatch: 5,
      executionMode: "batch",
      ideasPerBatch: 5,"""

single_state = """      executionMode: "batch",
      ideasPerBatch: 5,"""

content = content.replace(dup_state, single_state)

# Remove duplicate setters
dup_setters = """      setExecutionMode: (executionMode) => set({ executionMode }),
      setIdeasPerBatch: (ideasPerBatch) => set({ ideasPerBatch }),
      setExecutionMode: (executionMode) => set({ executionMode }),
      setIdeasPerBatch: (ideasPerBatch) => set({ ideasPerBatch }),"""

single_setters = """      setExecutionMode: (executionMode) => set({ executionMode }),
      setIdeasPerBatch: (ideasPerBatch) => set({ ideasPerBatch }),"""

content = content.replace(dup_setters, single_setters)

# Remove duplicate partialize
# In partialize it was:
#         executionMode: state.executionMode,
#         ideasPerBatch: state.ideasPerBatch,
#         executionMode: state.executionMode,
#         ideasPerBatch: state.ideasPerBatch,

dup_partial = """        executionMode: state.executionMode,
        ideasPerBatch: state.ideasPerBatch,
        executionMode: state.executionMode,
        ideasPerBatch: state.ideasPerBatch,"""

single_partial = """        executionMode: state.executionMode,
        ideasPerBatch: state.ideasPerBatch,"""

content = content.replace(dup_partial, single_partial)

with open(path, 'w') as f:
    f.write(content)
