import { fireEvent, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { useState } from "react";
import { expect, test } from "vitest";
import { CodeField } from "./code-field.tsx";

function Field() {
  const [value, setValue] = useState("");
  return (
    <CodeField label="Kode" name="code" value={value} onChange={setValue} />
  );
}

function renderField() {
  render(<Field />);
  return screen.getByRole("textbox", { name: "Kode" });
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
