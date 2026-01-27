"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Button, Input, Spinner, Modal } from "@/components/ui";

// Dynamic import for Monaco Editor to reduce initial bundle size (~2MB)
const Editor = dynamic(() => import("@monaco-editor/react"), {
    loading: () => (
        <div className="flex items-center justify-center h-full bg-black/20">
            <Spinner className="h-8 w-8" />
            <span className="ml-3 text-white/50">Loading editor...</span>
        </div>
    ),
    ssr: false,
});
import { useAppStore } from "@/lib/store";
import { Plus, Trash2, Save, Play, Code as CodeIcon, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { v4 as uuidv4 } from "uuid";

const DEFAULT_SKILL_CODE = `/**
 * @name MyCustomSkill
 * @description A brief description of what this skill does.
 */
export async function execute(args: any) {
  // Your logic here
  console.log("Hello from custom skill!", args);
  return { success: true, message: "Executed successfully" };
}
`;

export default function SkillsPage() {
    const { skills, addSkill, updateSkill, removeSkill } = useAppStore();
    const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null);
    const [isCreating, setIsCreating] = useState(false);
    const [skillToDelete, setSkillToDelete] = useState<string | null>(null);

    // Form State
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [code, setCode] = useState(DEFAULT_SKILL_CODE);

    const _selectedSkill = skills.find(s => s.id === selectedSkillId);

    const handleCreate = () => {
        setIsCreating(true);
        setSelectedSkillId(null);
        setName("New Skill");
        setDescription("Describe your skill...");
        setCode(DEFAULT_SKILL_CODE);
    };

    const handleSelect = (id: string) => {
        setIsCreating(false);
        setSelectedSkillId(id);
        const skill = skills.find(s => s.id === id);
        if (skill) {
            setName(skill.name);
            setDescription(skill.description);
            setCode(skill.code);
        }
    };

    const handleSave = () => {
        if (!name) return toast.error("Skill name is required");

        if (selectedSkillId) {
            updateSkill(selectedSkillId, {
                name,
                description,
                code,
                updatedAt: new Date().toISOString()
            });
            toast.success("Skill updated");
        } else {
            const newId = uuidv4();
            addSkill({
                id: newId,
                name,
                description,
                code,
                isEnabled: true,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            });
            setSelectedSkillId(newId);
            setIsCreating(false);
            toast.success("Skill created");
        }
    };

    const handleDelete = (id: string) => {
        setSkillToDelete(id);
    };

    const confirmDelete = () => {
        if (skillToDelete) {
            removeSkill(skillToDelete);
            if (selectedSkillId === skillToDelete) {
                setSelectedSkillId(null);
                setIsCreating(false);
            }
            toast.success("Skill deleted");
            setSkillToDelete(null);
        }
    };

    return (
        <div className="h-[calc(100vh-4rem)] flex gap-6 p-6">
            {/* Sidebar List */}
            <div className="w-80 flex-shrink-0 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold">Custom Skills</h2>
                    <Button size="sm" onClick={handleCreate}>
                        <Plus className="h-4 w-4 mr-2" />
                        New
                    </Button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                    {skills.length === 0 && !isCreating && (
                        <div className="text-center p-8 border border-dashed border-white/10 rounded-xl text-white/40">
                            <CodeIcon className="h-8 w-8 mx-auto mb-2 opacity-50" />
                            <p className="text-sm">No skills yet.</p>
                            <Button variant="link" size="sm" onClick={handleCreate} className="text-indigo-400">
                                Create your first skill
                            </Button>
                        </div>
                    )}

                    {isCreating && (
                        <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 cursor-pointer">
                            <div className="font-medium text-indigo-300">New Skill (Draft)</div>
                            <div className="text-xs text-white/40 mt-1">Unsaved changes</div>
                        </div>
                    )}

                    {skills.map(skill => (
                        <div
                            key={skill.id}
                            onClick={() => handleSelect(skill.id)}
                            className={`group p-3 rounded-xl border transition-all cursor-pointer relative ${selectedSkillId === skill.id
                                ? "bg-white/10 border-white/20 shadow-md"
                                : "bg-white/5 border-transparent hover:bg-white/10 hover:border-white/10"
                                }`}
                        >
                            <div className="flex justify-between items-start">
                                <div className="font-medium truncate pr-6">{skill.name}</div>
                                {skill.isEnabled && <CheckCircle2 className="h-3 w-3 text-emerald-500 mt-1" />}
                            </div>
                            <div className="text-xs text-white/50 truncate mt-1">{skill.description}</div>

                            <button
                                type="button"
                                aria-label="Delete skill"
                                onClick={(e) => { e.stopPropagation(); handleDelete(skill.id); }}
                                className="absolute right-2 top-2 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-500/20 hover:text-red-400 transition-all"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    ))}
                </div>
            </div>

            <Modal
                isOpen={!!skillToDelete}
                onClose={() => setSkillToDelete(null)}
                title="Delete Skill"
            >
                <div className="space-y-4">
                    <p className="text-sm text-white/70">
                        Are you sure you want to delete this skill? This action cannot be undone.
                    </p>
                    <div className="flex justify-end gap-2">
                        <Button variant="ghost" onClick={() => setSkillToDelete(null)}>
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={confirmDelete}>
                            Delete
                        </Button>
                    </div>
                </div>
            </Modal>

            {/* Editor Area */}
            {(selectedSkillId || isCreating) ? (
                <div className="flex-1 flex flex-col gap-4 bg-black/20 rounded-2xl border border-white/5 overflow-hidden">
                    {/* Toolbar */}
                    <div className="p-4 border-b border-white/5 flex items-center justify-between bg-white/5">
                        <div className="flex items-center gap-4 flex-1">
                            <div className="w-1/3">
                                <label className="text-xs text-white/40 mb-1 block">Skill Name</label>
                                <Input
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className="bg-black/20 border-white/10 h-9"
                                    placeholder="e.g. Jira Ticket Creator"
                                />
                            </div>
                            <div className="flex-1">
                                <label className="text-xs text-white/40 mb-1 block">Description</label>
                                <Input
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    className="bg-black/20 border-white/10 h-9"
                                    placeholder="What does this do?"
                                />
                            </div>
                        </div>
                        <div className="flex items-center gap-2 pl-4 border-l border-white/10 ml-4">
                            <Button size="sm" variant="secondary" onClick={() => toast.info("Test runner coming soon!")}>
                                <Play className="h-4 w-4 mr-2" />
                                Test Run
                            </Button>
                            <Button size="sm" onClick={handleSave}>
                                <Save className="h-4 w-4 mr-2" />
                                Save Skill
                            </Button>
                        </div>
                    </div>

                    {/* Editor */}
                    <div className="flex-1 relative">
                        <Editor
                            height="100%"
                            defaultLanguage="typescript"
                            theme="vs-dark"
                            value={code}
                            onChange={(value) => setCode(value || "")}
                            options={{
                                minimap: { enabled: false },
                                fontSize: 14,
                                padding: { top: 20 },
                                scrollBeyondLastLine: false,
                            }}
                        />
                    </div>
                </div>
            ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-white/30 border border-dashed border-white/10 rounded-2xl bg-black/20">
                    <CodeIcon className="h-16 w-16 mb-4 opacity-20" />
                    <p>Select a skill to edit or create a new one.</p>
                </div>
            )}
        </div>
    );
}
