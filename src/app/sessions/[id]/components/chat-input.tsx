"use client"

import { Send, Mic, MicOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { useSpeechRecognition } from "@/hooks/use-speech-recognition"

interface ChatInputProps {
  value: string
  onChange: (val: string) => void
  onSend: () => void
  isPending?: boolean
  disabled?: boolean
  mode?: "default" | "feedback"
}

export function ChatInput({ value, onChange, onSend, isPending, disabled, mode = "default" }: ChatInputProps) {
  const { isListening, isSupported, toggleListening } = useSpeechRecognition({
    onResult: (transcript) => onChange(value ? `${value} ${transcript}` : transcript),
  })

  const micLabel = isListening ? "Stop voice input" : "Start voice input"

  return (
    <div className="shrink-0 border-t border-border/70 bg-background px-3 py-3 md:px-4 lg:px-6">
      <div className="mx-auto flex max-w-5xl gap-3 rounded-2xl border border-border/70 bg-muted/40 p-2 shadow-token-sm backdrop-blur-sm">
        <Input
          id="session-chat-composer"
          placeholder={mode === "feedback" ? "Send feedback to continue this session..." : "Ask Jules for changes or provide feedback..."}
          aria-label="Chat message"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && onSend()}
          className="h-12 flex-1 border-none bg-transparent px-4 text-base shadow-none focus-visible:ring-0"
          disabled={disabled || isPending}
        />

        {isSupported && (
          <Button
            onClick={toggleListening}
            variant="ghost"
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-all ${
              isListening
                ? "animate-pulse bg-destructive/10 text-destructive ring-2 ring-red-500/50"
                : "text-muted-foreground hover:bg-muted/50"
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
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl shadow-token-sm transition-transform hover:scale-[1.02] active:scale-[0.98]"
          aria-label={mode === "feedback" ? "Send feedback to continue" : "Send message"}
        >
          {isPending ? (
            <Spinner className="h-4 w-4" label="Sending..." />
          ) : (
            <Send className="h-5 w-5" />
          )}
        </Button>
      </div>
      <p className="mt-2 text-center text-[10px] font-medium uppercase tracking-widest text-muted-foreground/70">
        Connected to Jules Orchestrator v1-alpha
      </p>
    </div>
  )
}
