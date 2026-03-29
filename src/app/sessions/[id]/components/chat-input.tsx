"use client";

import { Send, Mic, MicOff } from "lucide-react";
import { Button, Input, Spinner } from "@/components/ui";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";

interface ChatInputProps {
    value: string;
    onChange: (val: string) => void;
    onSend: () => void;
    isPending?: boolean;
    disabled?: boolean;
}

export function ChatInput({ value, onChange, onSend, isPending, disabled }: ChatInputProps) {
    const { isListening, isSupported, toggleListening } = useSpeechRecognition({
        onResult: (transcript) => onChange(value ? `${value} ${transcript}` : transcript),
    });

    const micLabel = isListening ? "Stop voice input" : "Start voice input";

    return (
        <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black via-black/90 to-transparent pointer-events-none">
            <div className="max-w-5xl mx-auto flex gap-3 p-2 bg-muted/50 border border-border/50 rounded-2xl backdrop-blur-2xl shadow-2xl pointer-events-auto">
                <Input
                    placeholder="Ask Jules for changes or provide feedback..."
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && onSend()}
                    className="flex-1 bg-transparent border-none focus:ring-0 shadow-none px-4 h-12 text-base"
                    disabled={disabled || isPending}
                />

                {isSupported && (
                    <Button
                        onClick={toggleListening}
                        variant="ghost"
                        className={`h-12 w-12 rounded-xl flex items-center justify-center transition-all ${isListening ? "bg-destructive/10 text-destructive animate-pulse ring-2 ring-red-500/50" : "hover:bg-muted/50 text-muted-foreground/70"
                            }`}
                        title={micLabel}
                        aria-label={micLabel}
                    >
                        {isListening ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
                    </Button>
                )}

                <Button
                    onClick={onSend}
                    disabled={!value || disabled || isPending}
                    className="h-12 w-12 rounded-xl flex items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-lg"
                    aria-label="Send message"
                >
                    {isPending ? (
                        <Spinner className="h-4 w-4" label="Sending..." />
                    ) : (
                        <Send className="h-5 w-5" />
                    )}
                </Button>
            </div>
            <p className="text-[10px] text-center text-muted-foreground/30 mt-3 uppercase tracking-widest font-medium">
                Connected to Jules Orchestrator v1-alpha
            </p>
        </div>
    );
}
