import { render, screen } from "@testing-library/react";
import { ChatInput } from "./chat-input";
import { vi, describe, it, expect } from "vitest";
import * as speechHooks from "@/hooks/use-speech-recognition";

// Mock the hook
vi.mock("@/hooks/use-speech-recognition", () => ({
    useSpeechRecognition: vi.fn(() => ({
        isListening: false,
        isSupported: true,
        toggleListening: vi.fn(),
    })),
}));

describe("ChatInput", () => {
    it("renders with accessible labels", () => {
        render(
            <ChatInput
                value="Hello"
                onChange={() => {}}
                onSend={() => {}}
            />
        );

        // Check for Send button label (this should fail initially)
        expect(screen.getByLabelText(/send message/i)).toBeInTheDocument();

        // Check for Mic button label (this should fail initially)
        expect(screen.getByLabelText(/start voice input/i)).toBeInTheDocument();
    });

    it("displays correct mic label when listening", () => {
         vi.mocked(speechHooks.useSpeechRecognition).mockReturnValue({
            isListening: true,
            isSupported: true,
            toggleListening: vi.fn(),
            startListening: vi.fn(),
            stopListening: vi.fn(),
        });

        render(
            <ChatInput
                value=""
                onChange={() => {}}
                onSend={() => {}}
            />
        );

        expect(screen.getByLabelText(/stop voice input/i)).toBeInTheDocument();
    });
});
