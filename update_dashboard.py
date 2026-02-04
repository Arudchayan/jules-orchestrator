file_path = 'src/components/autopilot-dashboard.tsx'

with open(file_path, 'r') as f:
    content = f.read()

# 1. Update Destructuring
# Find `tick` and add new props before it
content = content.replace('    tick\n  } = useAutopilotStore',
                          '    tick,\n    ideasPerBatch,\n    executionMode,\n    setIdeasPerBatch,\n    setExecutionMode\n  } = useAutopilotStore')

# 2. Add UI Controls
# I'll look for the Branch input section and insert after it.
# The branch section ends with the closing `</div>` of `space-y-2`.
# I'll search for the div containing `Label htmlFor="branch-input"` and find its end.

# Finding the insertion point is tricky with regex/replace.
# I will look for the start of the "Gemini API Key" section: `<div className="space-y-2">\n                    <Label htmlFor="gemini-key"`
# And insert BEFORE it.

insertion_point = '<div className="space-y-2">\n                    <Label htmlFor="gemini-key"'

new_controls = """
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="exec-mode" className="text-sm font-medium">Execution Strategy</Label>
                        <Select value={executionMode} onValueChange={(v: "batch" | "continuous") => setExecutionMode(v)} disabled={isActive}>
                            <SelectTrigger id="exec-mode">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="batch">Batch (Wait for all)</SelectItem>
                                <SelectItem value="continuous">Continuous (Queue-based)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="ideas-count" className="text-sm font-medium">Ideas per Batch</Label>
                        <Input
                            id="ideas-count"
                            type="number"
                            min={1}
                            max={20}
                            value={ideasPerBatch}
                            onChange={(e) => setIdeasPerBatch(parseInt(e.target.value) || 5)}
                            disabled={isActive}
                        />
                    </div>
                </div>

                """

content = content.replace(insertion_point, new_controls + insertion_point)

with open(file_path, 'w') as f:
    f.write(content)
