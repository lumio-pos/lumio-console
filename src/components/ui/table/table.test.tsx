import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { IntlProvider } from "react-intl";
import { expect, test, vi } from "vitest";
import { Table } from "./table.tsx";

function renderShops(page: number, total: number) {
  const onPageChange = vi.fn();
  render(
    <IntlProvider locale="id" defaultLocale="id">
      <Table
        caption="Toko"
        minWidth={800}
        pagination={{ page, total, count: `${total} toko`, onPageChange }}
      >
        <tbody>
          <tr>
            <td>Kopi Senja</td>
          </tr>
        </tbody>
      </Table>
    </IntlProvider>,
  );
  return { onPageChange };
}

test("the last page says which rows it has, and leads back with the focus on them", async () => {
  const { onPageChange } = renderShops(2, 58);

  expect(
    screen.getByText("Menampilkan 51–58 dari 58 toko"),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Halaman berikutnya" }),
  ).toBeDisabled();

  await userEvent.click(
    screen.getByRole("button", { name: "Halaman sebelumnya" }),
  );
  expect(onPageChange.mock.calls).toEqual([[1]]);
  expect(screen.getByRole("region", { name: "Toko" })).toHaveFocus();
});

test("a list that fits on one page has no pages", () => {
  renderShops(1, 50);

  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
});
