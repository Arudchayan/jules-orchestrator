import { fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { ActivityOriginatorFilter } from "./activity-originator-filter";

describe("ActivityOriginatorFilter", () => {
  it("renders the originator options and reflects selection", () => {
    const onChange = vi.fn();
    render(
      <ActivityOriginatorFilter
        selectedOriginators={["user", "system"]}
        onChange={onChange}
      />
    );

    const userCheckbox = screen.getByLabelText("User") as HTMLInputElement;
    const systemCheckbox = screen.getByLabelText("System") as HTMLInputElement;
    const botCheckbox = screen.getByLabelText("Bot") as HTMLInputElement;

    expect(userCheckbox.checked).toBe(true);
    expect(systemCheckbox.checked).toBe(true);
    expect(botCheckbox.checked).toBe(false);

    fireEvent.click(botCheckbox);
    expect(onChange).toHaveBeenLastCalledWith(["user", "system", "bot"]);

    // Since the component is controlled, the prop didn't update.
    // We are still operating on ["user", "system"].
    fireEvent.click(userCheckbox);
    expect(onChange).toHaveBeenLastCalledWith(["system"]);
  });
});
