import re

# 1. Fix Autopilot Store Duplicates
autopilot_path = 'src/lib/autopilot.ts'
with open(autopilot_path, 'r') as f:
    lines = f.readlines()

new_lines = []
seen_keys_in_partialize = set()
in_partialize = False
in_initial_state = False
in_setters = False

# We will manually clean up known duplicates based on the file structure I can infer.
# Or better, just remove strict duplicates if they are adjacent.

prev_line = ""
for line in lines:
    stripped = line.strip()

    # Detect context
    if "partialize: (state) => ({" in line:
        in_partialize = True
    if "const state = get();" in line:
        in_partialize = False

    # Check for duplicates in initial state
    if "executionMode: \"batch\"," in stripped and prev_line.strip() == stripped:
        continue
    if "ideasPerBatch: 5," in stripped and prev_line.strip() == stripped:
        continue

    # Check for duplicates in setters
    if "setExecutionMode: (executionMode) => set({ executionMode })," in stripped and prev_line.strip() == stripped:
        continue
    if "setIdeasPerBatch: (ideasPerBatch) => set({ ideasPerBatch })," in stripped and prev_line.strip() == stripped:
        continue

    # Check for duplicates in partialize
    if in_partialize:
        if "executionMode: state.executionMode," in stripped:
             if "executionMode" in seen_keys_in_partialize:
                 continue
             seen_keys_in_partialize.add("executionMode")
        if "ideasPerBatch: state.ideasPerBatch," in stripped:
             if "ideasPerBatch" in seen_keys_in_partialize:
                 continue
             seen_keys_in_partialize.add("ideasPerBatch")

    new_lines.append(line)
    prev_line = line

with open(autopilot_path, 'w') as f:
    f.writelines(new_lines)


# 2. Fix Autopilot Test
test_path = 'src/lib/autopilot.test.ts'
with open(test_path, 'r') as f:
    test_content = f.read()

# Update expectation
# We look for `expect(mockGenerateTasks).toHaveBeenCalledWith(`
# and ensure the arguments match.
# The failing test call:
# expect(mockGenerateTasks).toHaveBeenCalledWith(
#    'Test Goal',
#    expect.any(Array),
#    expect.any(Array),
#    'Summary exists.'
# );

# We need to add `, 5` (or `expect.any(Number)`).

if "expect(mockGenerateTasks).toHaveBeenCalledWith(" in test_content:
    # We'll use regex to find the call block and append the argument.
    # But strictly replacing the specific failure point is easier.

    # Locate the lines
    pattern = r"(expect\(mockGenerateTasks\)\.toHaveBeenCalledWith\(\s*'Test Goal',\s*expect\.any\(Array\),\s*expect\.any\(Array\),\s*'Summary exists\.')"
    replacement = r"\1, 5"

    # If the file formatting is different (newlines), we might need to be more flexible.
    # The error message showed:
    # 124|         expect(mockGenerateTasks).toHaveBeenCalledWith(
    # 125|             'Test Goal',
    # 126|             expect.any(Array),

    # Let's try to match the whole block if possible, or just the last argument.

    old_args = "'Summary exists.'"
    new_args = "'Summary exists.', 5"

    test_content = test_content.replace(old_args, new_args)

with open(test_path, 'w') as f:
    f.write(test_content)
