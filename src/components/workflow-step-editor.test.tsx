import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { WorkflowStepEditor } from "./workflow-step-editor";
import { WorkflowStep } from "@/lib/store";
import userEvent from "@testing-library/user-event";

describe("WorkflowStepEditor", () => {
  const mockStep: Partial<WorkflowStep> = {
    id: "step-1",
    type: "session",
    config: {
      prompt: "Initial prompt",
    },
  };

  const mockOnChange = vi.fn();
  const mockOnSave = vi.fn();
  const mockOnCancel = vi.fn();

  it("renders with initial values", () => {
    render(
      <WorkflowStepEditor
        step={mockStep}
        onChange={mockOnChange}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText("Step Type")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Initial prompt")).toBeInTheDocument();
  });

  it("calls onChange when fields are updated", async () => {
    render(
      <WorkflowStepEditor
        step={mockStep}
        onChange={mockOnChange}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
      />
    );

    const promptInput = screen.getByDisplayValue("Initial prompt");
    fireEvent.change(promptInput, { target: { value: "New prompt" } });

    expect(mockOnChange).toHaveBeenCalledWith(expect.objectContaining({
      config: expect.objectContaining({ prompt: "New prompt" })
    }));
  });

  it("calls onSave when save button is clicked", () => {
    render(
      <WorkflowStepEditor
        step={mockStep}
        onChange={mockOnChange}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
      />
    );

    fireEvent.click(screen.getByText("Save Step"));
    expect(mockOnSave).toHaveBeenCalled();
  });

  it("calls onCancel when cancel button is clicked", () => {
    render(
      <WorkflowStepEditor
        step={mockStep}
        onChange={mockOnChange}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
      />
    );

    fireEvent.click(screen.getByText("Cancel"));
    expect(mockOnCancel).toHaveBeenCalled();
  });

  it("renders validation error", () => {
    render(
      <WorkflowStepEditor
        step={mockStep}
        onChange={mockOnChange}
        onSave={mockOnSave}
        onCancel={mockOnCancel}
        validationError="Test Error"
      />
    );

    expect(screen.getByText("Test Error")).toBeInTheDocument();
  });
});
