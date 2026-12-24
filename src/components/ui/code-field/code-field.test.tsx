import { fireEvent, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { useState } from "react";
import { expect, test } from "vitest";
import { CodeField } from "./code-field.tsx";

type FieldProps = { isInvalid?: boolean; error?: string };

function Field(props: FieldProps) {
  const [value, setValue] = useState("");
  return (
    <CodeField
      label="Kode"
      name="code"
      value={value}
      onChange={setValue}
      {...props}
    />
  );
}

function renderField() {
  render(<Field />);
  return screen.getByRole("textbox", { name: "Kode" });
}

/** The page answers after the code was typed. */
async function typeAndMark(code: string, mark: FieldProps) {
  const { rerender } = render(<Field />);
  const field = screen.getByRole("textbox", { name: "Kode" });
  await userEvent.type(field, code);
  rerender(<Field {...mark} />);
  return field;
}

test("keeps the digits of what is typed, and the first six", async () => {
  const field = renderField();

  await userEvent.type(field, "4a8 2-1907");

  expect(field).toHaveValue("482190");
});

test("a code pasted with a space replaces what is there", async () => {
  const field = renderField();
  await userEvent.type(field, "12");

  await userEvent.paste("482 190");

  expect(field).toHaveValue("482190");
});

test("takes the code that a password manager fills in without the focus", () => {
  const field = renderField();

  fireEvent.input(field, { target: { value: "482190" } });

  expect(field).toHaveValue("482190");
});

test("one wrong digit of a full code is replaced where the keys lead", async () => {
  const field = renderField();

  await userEvent.type(field, "482190{ArrowLeft}{ArrowLeft}7");
  expect(field).toHaveValue("482790");
  await userEvent.keyboard("{Home}5");
  expect(field).toHaveValue("582790");
});

test("a refused code is marked, and the next digit starts a new one", async () => {
  const field = await typeAndMark("482190", { isInvalid: true });
  expect(field).toBeInvalid();

  await userEvent.keyboard("7");

  expect(field).toHaveValue("7");
});

test("an incomplete code says what is missing and keeps its digits", async () => {
  const field = await typeAndMark("482", { error: "Tulis 6 angka." });
  expect(field).toBeInvalid();
  expect(field).toHaveAccessibleDescription("Tulis 6 angka.");

  await userEvent.keyboard("1");

  expect(field).toHaveValue("4821");
});
