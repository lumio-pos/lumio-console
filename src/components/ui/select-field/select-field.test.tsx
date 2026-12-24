import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { IntlProvider } from "react-intl";
import { expect, test, vi } from "vitest";
import { SelectField } from "./select-field.tsx";

test("a choice that is being sent keeps the focus and cannot change", async () => {
  const onChange = vi.fn<(value: string) => void>();
  render(
    <IntlProvider locale="id" defaultLocale="id">
      <SelectField
        label="Peran"
        name="roleId"
        value="finance"
        onChange={onChange}
        options={[
          { value: "auditor", name: "Auditor" },
          { value: "finance", name: "Keuangan" },
          { value: "owner", name: "Owner" },
        ]}
        placeholder="Pilih peran"
        isReadOnly
      />
    </IntlProvider>,
  );
  const field = screen.getByRole("button", { name: /Peran/ });

  await userEvent.click(field);
  await userEvent.keyboard("{Enter}{ArrowDown}{ArrowRight}o");

  expect(field).toHaveFocus();
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
});
