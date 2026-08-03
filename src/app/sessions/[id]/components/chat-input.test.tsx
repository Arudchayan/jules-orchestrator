import { render, screen } from "@testing-library/react";
import { ChatInput } from "./chat-input";
import { describe, it, expect } from "vitest";

describe("ChatInput", () => {
    it("renders a focused text composer without voice or alpha footer affordances", () => {
        render(
            <ChatInput
                value="Hello"
                onChange={() => {}}
                onSend={() => {}}
            />
        );

        expect(screen.getByLabelText(/send message/i)).toBeInTheDocument();
        expect(screen.queryByLabelText(/voice input/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/v1-alpha/i)).not.toBeInTheDocument();
    });
});
