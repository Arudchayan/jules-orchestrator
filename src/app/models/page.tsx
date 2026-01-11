"use client";

import { useState } from "react";
import {
    Zap,
    Check,
    X,
    Info,
    Cpu,
    Brain,
    Sparkles,
    Bot,
    Settings2
} from "lucide-react";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    Button,
    Badge,
} from "@/components/ui";
import { useAppStore, type AIModel } from "@/lib/store";
import { cn } from "@/lib/utils";

const PROVIDER_ICONS: Record<string, React.ElementType> = {
    OpenAI: Sparkles,
    Anthropic: Brain,
    Google: Zap,
    Meta: Bot,
    Mistral: Cpu,
};

const PROVIDER_COLORS: Record<string, string> = {
    OpenAI: "from-emerald-500 to-teal-600 shadow-emerald-500/25",
    Anthropic: "from-amber-500 to-orange-600 shadow-amber-500/25",
    Google: "from-indigo-500 to-blue-600 shadow-indigo-500/25",
    Meta: "from-blue-500 to-cyan-600 shadow-blue-500/25",
    Mistral: "from-purple-500 to-pink-600 shadow-purple-500/25",
};

export default function ModelsPage() {
    const { models, updateModel, setDefaultModel } = useAppStore();

    return (
        <div className="space-y-8 animate-fade-in">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-bold bg-gradient-to-r from-white to-white/70 bg-clip-text text-transparent">
                    AI Models
                </h1>
                <p className="text-white/50 mt-1">Configure and manage the language models used for orchestration</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {models.map((model) => {
                    const Icon = PROVIDER_ICONS[model.provider] || Bot;
                    const colorClass = PROVIDER_COLORS[model.provider];

                    return (
                        <Card
                            key={model.id}
                            className={cn(
                                "group relative overflow-hidden transition-all duration-300 hover:border-indigo-500/30 hover:shadow-lg hover:shadow-indigo-500/10",
                                !model.isEnabled && "opacity-60 grayscale-[0.5]"
                            )}
                        >
                            <CardContent className="p-6">
                                {/* Header Info */}
                                <div className="flex items-start justify-between mb-4">
                                    <div className={cn(
                                        "h-12 w-12 rounded-xl bg-gradient-to-br flex items-center justify-center shadow-lg transition-transform group-hover:scale-110",
                                        colorClass
                                    )}>
                                        <Icon className="h-6 w-6 text-white" />
                                    </div>
                                    <div className="flex flex-col items-end gap-2">
                                        <Badge variant={model.isEnabled ? "success" : "secondary"}>
                                            {model.isEnabled ? "Active" : "Inactive"}
                                        </Badge>
                                        {model.isDefault && (
                                            <Badge className="bg-indigo-500/20 text-indigo-300 border-indigo-500/30">
                                                Default
                                            </Badge>
                                        )}
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <h3 className="text-lg font-bold text-white group-hover:text-indigo-300 transition-colors">
                                        {model.name}
                                    </h3>
                                    <p className="text-xs text-white/40 uppercase tracking-wider font-semibold">
                                        {model.provider}
                                    </p>
                                    <p className="text-sm text-white/60 line-clamp-2 min-h-[2.5rem]">
                                        {model.description}
                                    </p>
                                </div>

                                {/* Stats */}
                                <div className="mt-6 grid grid-cols-2 gap-4 py-4 border-y border-white/5">
                                    <div>
                                        <p className="text-[10px] text-white/40 uppercase font-bold">Context Window</p>
                                        <p className="text-sm font-medium text-white/80">{model.contextWindow}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-white/40 uppercase font-bold">Latency</p>
                                        <p className="text-sm font-medium text-white/80">
                                            {model.id.includes("gpt-4") ? "Low" : "Med"}
                                        </p>
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="mt-6 flex items-center justify-between gap-3">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="flex-1"
                                        onClick={() => updateModel(model.id, { isEnabled: !model.isEnabled })}
                                    >
                                        {model.isEnabled ? (
                                            <><X className="h-3.5 w-3.5 mr-2" /> Disable</>
                                        ) : (
                                            <><Check className="h-3.5 w-3.5 mr-2" /> Enable</>
                                        )}
                                    </Button>
                                    {!model.isDefault && model.isEnabled && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/10"
                                            onClick={() => setDefaultModel(model.id)}
                                        >
                                            Set Default
                                        </Button>
                                    )}
                                    {model.isDefault && (
                                        <div className="flex items-center text-xs text-emerald-400 font-medium">
                                            <Check className="h-4 w-4 mr-1" /> Primary
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}

                {/* Coming Soon Card */}
                <Card className="border-dashed border-white/10 bg-transparent flex items-center justify-center py-12">
                    <CardContent className="text-center">
                        <div className="h-12 w-12 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4">
                            <Settings2 className="h-6 w-6 text-white/20" />
                        </div>
                        <p className="text-sm text-white/30">Connect more models in settings</p>
                    </CardContent>
                </Card>
            </div>

            {/* Info Section */}
            <div className="rounded-2xl bg-indigo-500/5 border border-indigo-500/20 p-6 flex gap-4">
                <div className="h-10 w-10 rounded-xl bg-indigo-500/20 flex items-center justify-center shrink-0">
                    <Info className="h-5 w-5 text-indigo-400" />
                </div>
                <div className="space-y-1">
                    <h4 className="text-sm font-semibold text-white">About Model Configuration</h4>
                    <p className="text-sm text-white/50 leading-relaxed">
                        The models configured here are used by Jules to perform code analysis, plan generation, and task execution.
                        Selecting a default model will apply it to all new sessions unless overridden in the session configuration.
                    </p>
                </div>
            </div>
        </div>
    );
}
