"use client";

import { useRef, useState } from "react";
import { Plus, Layers, Trash2, Copy, Download, Upload } from "lucide-react";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    Button,
    Input,
    Textarea,
} from "@/components/ui";
import { useAppStore, type Template } from "@/lib/store";

export default function TemplatesPage() {
    const { templates, addTemplate, removeTemplate, setTemplates } = useAppStore();
    const [isCreating, setIsCreating] = useState(false);
    const [name, setName] = useState("");
    const [prompt, setPrompt] = useState("");
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const handleCreate = () => {
        if (!name || !prompt) return;
        const newTemplate: Template = {
            id: crypto.randomUUID(),
            name,
            prompt,
        };
        addTemplate(newTemplate);
        setName("");
        setPrompt("");
        setIsCreating(false);
    };

    const handleCopy = (template: Template) => {
        navigator.clipboard.writeText(template.prompt);
    };

    const handleExport = () => {
        if (!templates.length) return;
        const blob = new Blob([JSON.stringify(templates, null, 2)], {
            type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "templates.json";
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    };

    const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const text = reader.result;
            if (typeof text !== "string") return;
            try {
                const parsed = JSON.parse(text) as Template[];
                const normalized = Array.isArray(parsed)
                    ? parsed
                          .filter((template) => template && template.name && template.prompt)
                          .map((template) => ({
                              id: template.id ?? crypto.randomUUID(),
                              name: template.name,
                              prompt: template.prompt,
                              sourceId: template.sourceId,
                              branch: template.branch,
                          }))
                    : [];
                setTemplates(normalized);
            } catch (error) {
                console.error("Failed to import templates", error);
                alert("Import failed. Please upload a valid templates JSON file.");
            }
        };
        reader.readAsText(file);
        event.target.value = "";
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold">Templates</h1>
                    <p className="text-white/50 mt-1">Reusable prompts for common tasks</p>
                </div>
                <div className="flex items-center gap-2">
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="application/json"
                        className="hidden"
                        onChange={handleImport}
                    />
                    <Button
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                    >
                        <Upload className="h-5 w-5" />
                        Import
                    </Button>
                    <Button
                        variant="outline"
                        onClick={handleExport}
                        disabled={!templates.length}
                    >
                        <Download className="h-5 w-5" />
                        Export
                    </Button>
                    <Button onClick={() => setIsCreating(true)}>
                        <Plus className="h-5 w-5" />
                        New Template
                    </Button>
                </div>
            </div>

            {/* Create Form */}
            {isCreating && (
                <Card className="border-indigo-500/30">
                    <CardHeader>
                        <CardTitle>Create Template</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <Input
                            placeholder="Template name..."
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                        />
                        <Textarea
                            placeholder="Prompt template..."
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            className="min-h-[150px]"
                        />
                        <div className="flex gap-2 justify-end">
                            <Button variant="outline" onClick={() => setIsCreating(false)}>
                                Cancel
                            </Button>
                            <Button onClick={handleCreate} disabled={!name || !prompt}>
                                Create
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Templates Grid */}
            {templates.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {templates.map((template) => (
                        <Card key={template.id} className="group hover:border-indigo-500/30 transition-all">
                            <CardContent className="p-5">
                                <div className="flex items-start justify-between mb-3">
                                    <div className="flex items-center gap-3">
                                        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
                                            <Layers className="h-5 w-5 text-white" />
                                        </div>
                                        <h3 className="font-medium">{template.name}</h3>
                                    </div>
                                    <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8"
                                            onClick={() => handleCopy(template)}
                                        >
                                            <Copy className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 text-red-400"
                                            onClick={() => removeTemplate(template.id)}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                                <p className="text-sm text-white/60 line-clamp-3">{template.prompt}</p>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            ) : !isCreating ? (
                <Card>
                    <CardContent className="py-16 text-center">
                        <Layers className="h-12 w-12 text-white/20 mx-auto mb-4" />
                        <p className="text-white/50 mb-4">No templates yet</p>
                        <p className="text-sm text-white/30 max-w-md mx-auto mb-6">
                            Save frequently used prompts as templates to quickly start new sessions.
                        </p>
                        <Button onClick={() => setIsCreating(true)}>
                            <Plus className="h-4 w-4" />
                            Create Your First Template
                        </Button>
                    </CardContent>
                </Card>
            ) : null}
        </div>
    );
}
