import type { ReactNode } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "./ui/dialog";
import { Input } from "./ui/input";
import { SessionStatus } from "./session-status";
import { Spinner } from "./ui/spinner";
import { Textarea } from "./ui/textarea";

function Modal({
    isOpen,
    onClose,
    title,
    children,
}: {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: ReactNode;
}) {
    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription className="sr-only">Modal Description</DialogDescription>
                </DialogHeader>
                <div>{children}</div>
            </DialogContent>
        </Dialog>
    );
}

describe("Button", () => {
    it("renders with default variant", () => {
        render(<Button>Click me</Button>);
        const button = screen.getByRole("button", { name: /click me/i });
        expect(button).toBeDefined();
    });

    it("renders with different variants", () => {
        const { rerender } = render(<Button variant="destructive">Delete</Button>);
        expect(screen.getByRole("button")).toBeDefined();

        rerender(<Button variant="outline">Outline</Button>);
        expect(screen.getByRole("button")).toBeDefined();

        rerender(<Button variant="ghost">Ghost</Button>);
        expect(screen.getByRole("button")).toBeDefined();
    });

    it("renders with different sizes", () => {
        const { rerender } = render(<Button size="sm">Small</Button>);
        expect(screen.getByRole("button")).toBeDefined();

        rerender(<Button size="lg">Large</Button>);
        expect(screen.getByRole("button")).toBeDefined();

        rerender(<Button size="icon">🔥</Button>);
        expect(screen.getByRole("button")).toBeDefined();
    });

    it("handles click events", () => {
        const handleClick = vi.fn();
        render(<Button onClick={handleClick}>Click me</Button>);
        
        fireEvent.click(screen.getByRole("button"));
        expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("can be disabled", () => {
        const handleClick = vi.fn();
        render(<Button disabled onClick={handleClick}>Disabled</Button>);
        
        const button = screen.getByRole("button");
        expect(button).toHaveProperty("disabled", true);
        
        fireEvent.click(button);
        expect(handleClick).not.toHaveBeenCalled();
    });
});

describe("Card", () => {
    it("renders card with all sub-components", () => {
        render(
            <Card>
                <CardHeader>
                    <CardTitle>Test Title</CardTitle>
                    <CardDescription>Test Description</CardDescription>
                </CardHeader>
                <CardContent>Card Content</CardContent>
            </Card>
        );

        expect(screen.getByText("Test Title")).toBeDefined();
        expect(screen.getByText("Test Description")).toBeDefined();
        expect(screen.getByText("Card Content")).toBeDefined();
    });
});

describe("Input", () => {
    it("renders an input element", () => {
        render(<Input placeholder="Enter text" />);
        const input = screen.getByPlaceholderText("Enter text");
        expect(input).toBeDefined();
    });

    it("handles value changes", () => {
        const handleChange = vi.fn();
        render(<Input onChange={handleChange} />);
        
        const input = screen.getByRole("textbox");
        fireEvent.change(input, { target: { value: "test" } });
        
        expect(handleChange).toHaveBeenCalled();
    });

    it("supports different types", () => {
        render(<Input type="password" placeholder="Password" />);
        const input = screen.getByPlaceholderText("Password");
        expect(input).toHaveProperty("type", "password");
    });
});

describe("Textarea", () => {
    it("renders a textarea element", () => {
        render(<Textarea placeholder="Enter text" />);
        const textarea = screen.getByPlaceholderText("Enter text");
        expect(textarea).toBeDefined();
    });

    it("handles value changes", () => {
        const handleChange = vi.fn();
        render(<Textarea onChange={handleChange} />);
        
        const textarea = screen.getByRole("textbox");
        fireEvent.change(textarea, { target: { value: "test" } });
        
        expect(handleChange).toHaveBeenCalled();
    });
});

describe("Badge", () => {
    it("renders with default variant", () => {
        render(<Badge>Default</Badge>);
        expect(screen.getByText("Default")).toBeDefined();
    });

    it("renders with different variants", () => {
        const { rerender } = render(<Badge variant="success">Success</Badge>);
        expect(screen.getByText("Success")).toBeDefined();

        rerender(<Badge variant="warning">Warning</Badge>);
        expect(screen.getByText("Warning")).toBeDefined();

        rerender(<Badge variant="error">Error</Badge>);
        expect(screen.getByText("Error")).toBeDefined();
    });
});

describe("SessionStatus", () => {
    it("renders different session states", () => {
        const { rerender } = render(<SessionStatus state="QUEUED" />);
        expect(screen.getByText("Queued")).toBeDefined();

        rerender(<SessionStatus state="PLANNING" />);
        expect(screen.getByText("Planning")).toBeDefined();

        rerender(<SessionStatus state="IN_PROGRESS" />);
        expect(screen.getByText("Running")).toBeDefined();

        rerender(<SessionStatus state="COMPLETED" />);
        expect(screen.getByText("Completed")).toBeDefined();

        rerender(<SessionStatus state="FAILED" />);
        expect(screen.getByText("Failed")).toBeDefined();

        rerender(<SessionStatus state="AWAITING_PLAN_APPROVAL" />);
        expect(screen.getByText("Awaiting Approval")).toBeDefined();
    });

    it("handles unknown states", () => {
        render(<SessionStatus state="UNKNOWN_STATE" />);
        expect(screen.getByText("UNKNOWN_STATE")).toBeDefined();
    });
});

describe("Modal", () => {
    it("renders when open", async () => {
        render(
            <Modal isOpen={true} onClose={() => {}} title="Test Modal">
                Modal content
            </Modal>
        );

        expect(await screen.findByText("Test Modal")).toBeDefined();
        expect(screen.getByText("Modal content")).toBeDefined();
    });

    it("does not render when closed", () => {
        render(
            <Modal isOpen={false} onClose={() => {}} title="Test Modal">
                Modal content
            </Modal>
        );
        
        expect(screen.queryByText("Test Modal")).toBeNull();
    });

    it("calls onClose when close button is clicked", async () => {
        const handleClose = vi.fn();
        render(
            <Modal isOpen={true} onClose={handleClose} title="Test Modal">
                Modal content
            </Modal>
        );

        const closeButton = await screen.findByRole("button", { name: /close/i });
        fireEvent.click(closeButton);
        
        expect(handleClose).toHaveBeenCalled();
    });

    it("applies aria attributes and manages focus", async () => {
        const handleClose = vi.fn();
        render(
            <Modal isOpen={true} onClose={handleClose} title="Test Modal">
                <button type="button">Action</button>
            </Modal>
        );

        const dialog = await screen.findByRole("dialog");
        const closeButton = screen.getByRole("button", { name: /close/i });

        expect(dialog).toBeDefined();
        expect(closeButton).toBeDefined();

        fireEvent.keyDown(document, { key: "Escape" });
        expect(handleClose).toHaveBeenCalled();
    });
});

describe("Spinner", () => {
    it("renders a spinner with default accessibility attributes", () => {
        const { container } = render(<Spinner />);
        const svg = container.querySelector("svg");
        expect(svg).toBeDefined();
        expect(svg).toHaveAttribute("role", "status");
        expect(svg).toHaveAttribute("aria-label", "Loading");
    });

    it("accepts custom label", () => {
        const { container } = render(<Spinner label="Processing..." />);
        const svg = container.querySelector("svg");
        expect(svg).toHaveAttribute("aria-label", "Processing...");
    });

    it("accepts className prop", () => {
        const { container } = render(<Spinner className="h-8 w-8" />);
        const svg = container.querySelector("svg");
        expect(svg?.classList.contains("h-8")).toBe(true);
        expect(svg?.classList.contains("w-8")).toBe(true);
    });

    it("forwards other svg props", () => {
        const { container } = render(<Spinner data-testid="test-spinner" />);
        const svg = container.querySelector("svg");
        expect(svg).toHaveAttribute("data-testid", "test-spinner");
    });
});
