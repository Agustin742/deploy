// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Select } from "./select";

function Harness({ onChange = () => {}, onRowClick = () => {} }: { onChange?: (v: string) => void; onRowClick?: () => void }) {
  const [value, setValue] = useState("b");
  return (
    <div onClick={onRowClick}>
      <label>
        Estado
        <Select
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            onChange(e.target.value);
          }}
        >
          <option value="a">Alfa</option>
          <option value="b">Beta</option>
          {["c"].map((v) => (
            <option key={v} value={v}>
              Gamma ({3})
            </option>
          ))}
        </Select>
      </label>
    </div>
  );
}

describe("Select", () => {
  afterEach(cleanup);

  it("is a labelled combobox that shows the current option and no native select", () => {
    render(<Harness />);
    const box = screen.getByRole("combobox", { name: "Estado" });
    expect(box.textContent).toBe("Beta");
    expect(box.getAttribute("aria-expanded")).toBe("false");
    expect(document.querySelector("select")).toBeNull();
  });

  it("opens a styled listbox, marks the selected option and picks with the mouse", () => {
    const onChange = vi.fn();
    const onRowClick = vi.fn();
    render(<Harness onChange={onChange} onRowClick={onRowClick} />);
    const box = screen.getByRole("combobox", { name: "Estado" });
    fireEvent.click(box);
    onRowClick.mockClear();
    expect(box.getAttribute("aria-expanded")).toBe("true");
    const options = screen.getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["Alfa", "Beta", "Gamma (3)"]);
    expect(screen.getByRole("option", { name: "Beta" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("option", { name: "Gamma (3)" }));
    expect(onChange).toHaveBeenCalledWith("c");
    expect(onRowClick).not.toHaveBeenCalled();
    expect(box.textContent).toBe("Gamma (3)");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("works from the keyboard: arrows move, Enter picks, Escape closes without changing", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const box = screen.getByRole("combobox", { name: "Estado" });
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(screen.getByRole("listbox")).toBeTruthy();
    fireEvent.keyDown(box, { key: "ArrowDown" });
    const active = box.getAttribute("aria-activedescendant")!;
    expect(document.getElementById(active)?.textContent).toBe("Gamma (3)");
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.keyDown(box, { key: "ArrowDown" });
    fireEvent.keyDown(box, { key: "Home" });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("a");
    expect(box.textContent).toBe("Alfa");
  });

  it("jumps to an option by typing its first letters", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const box = screen.getByRole("combobox", { name: "Estado" });
    fireEvent.keyDown(box, { key: "g" });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("c");
  });
});
