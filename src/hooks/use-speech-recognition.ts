"use client";

import { useState, useEffect, useCallback, useRef, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { logger } from "@/lib/client-logger";

// Type for the SpeechRecognition API
interface SpeechRecognitionEvent {
    resultIndex: number;
    results: {
        length: number;
        [index: number]: {
            isFinal: boolean;
            [index: number]: { transcript: string };
        };
    };
}

interface SpeechRecognitionErrorEvent {
    error: string;
}

interface SpeechRecognitionInstance {
    continuous: boolean;
    interimResults: boolean;
    lang: string;
    onstart: (() => void) | null;
    onend: (() => void) | null;
    onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
    onresult: ((event: SpeechRecognitionEvent) => void) | null;
    start: () => void;
    stop: () => void;
}

interface UseSpeechRecognitionProps {
    onResult?: (transcript: string) => void;
    onEnd?: () => void;
}

// Check for SpeechRecognition support (runs once, not in render)
function getSpeechRecognitionSupport(): boolean {
    if (typeof window === "undefined") return false;
    return !!(
        (window as Window & { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
            .SpeechRecognition ||
        (window as Window & { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
            .webkitSpeechRecognition
    );
}

// Subscribe function for useSyncExternalStore (no-op for static value)
function subscribe() {
    return () => { };
}

export function useSpeechRecognition({ onResult, onEnd }: UseSpeechRecognitionProps = {}) {
    const [isListening, setIsListening] = useState(false);
    const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

    // Use useSyncExternalStore to get support status without setState in effect
    const isSupported = useSyncExternalStore(
        subscribe,
        getSpeechRecognitionSupport,
        () => false // Server snapshot
    );

    useEffect(() => {
        if (typeof window === "undefined" || !isSupported) return;

        const SpeechRecognitionClass = (
            window as Window & { SpeechRecognition?: new () => SpeechRecognitionInstance; webkitSpeechRecognition?: new () => SpeechRecognitionInstance }
        ).SpeechRecognition || (
            window as Window & { SpeechRecognition?: new () => SpeechRecognitionInstance; webkitSpeechRecognition?: new () => SpeechRecognitionInstance }
        ).webkitSpeechRecognition;

        if (SpeechRecognitionClass) {
            const recognition = new SpeechRecognitionClass();
            recognition.continuous = true;
            recognition.interimResults = true;
            recognition.lang = "en-US";

            recognition.onstart = () => setIsListening(true);
            recognition.onend = () => {
                setIsListening(false);
                onEnd?.();
            };
            recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
                logger.error({ error: event.error }, "Speech recognition error");
                setIsListening(false);
            };
            recognition.onresult = (event: SpeechRecognitionEvent) => {
                let finalTranscript = "";
                for (let i = event.resultIndex; i < event.results.length; ++i) {
                    if (event.results[i].isFinal) {
                        finalTranscript += event.results[i][0].transcript;
                    }
                }
                if (finalTranscript && onResult) {
                    onResult(finalTranscript);
                }
            };

            recognitionRef.current = recognition;
        }
    }, [onEnd, onResult, isSupported]);

    const startListening = useCallback(() => {
        if (!isSupported || !recognitionRef.current) {
            toast.error("Voice input not supported in this browser.");
            return;
        }
        try {
            recognitionRef.current.start();
        } catch (e) {
            // Sometimes it throws if already started
            logger.warn({ err: e }, "Speech recognition already started");
        }
    }, [isSupported]);

    const stopListening = useCallback(() => {
        if (recognitionRef.current) {
            recognitionRef.current.stop();
        }
    }, []);

    const toggleListening = useCallback(() => {
        if (isListening) {
            stopListening();
        } else {
            startListening();
        }
    }, [isListening, startListening, stopListening]);

    return {
        isListening,
        isSupported,
        startListening,
        stopListening,
        toggleListening,
    };
}
