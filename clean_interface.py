path = 'src/lib/autopilot.ts'
with open(path, 'r') as f:
    content = f.read()

dup_interface = """  executionMode: "batch" | "continuous";
  ideasPerBatch: number;

  // Execution Config
  executionMode: "batch" | "continuous";
  ideasPerBatch: number;"""

single_interface = """  // Execution Config
  executionMode: "batch" | "continuous";
  ideasPerBatch: number;"""

# Using replace might fail if whitespace differs slightly.
# But looking at previous grep, it seems identical.

content = content.replace(dup_interface, single_interface)

with open(path, 'w') as f:
    f.write(content)
