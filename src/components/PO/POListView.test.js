import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import api from "../../api/api";
import POListView from "./POListView";

jest.mock("../../api/api", () => ({ get: jest.fn(), patch: jest.fn() }));
jest.mock("../ReusableComponents/SafeDatePicker", () => () => null);

const poFixture = (overrides) => ({
    id: overrides.id,
    poNumber: overrides.poNumber,
    supplierNameSnapshot: "Fixture Supplier",
    items: [],
    status: "CREATED",
    approvalStatus: "DRAFT",
    grandTotal: 0,
    etaDate: null,
    ...overrides,
});

describe("POListView creation timestamp", () => {
    beforeEach(() => {
        api.get.mockResolvedValue({
            data: {
                content: [
                    poFixture({ id: "existing-po", poNumber: "PO-EXISTING", createdAt: "2024-01-02T03:04:05.000Z" }),
                    poFixture({ id: "new-po", poNumber: "PO-NEW", createdAt: "2026-12-13T06:07:08.000Z" }),
                    poFixture({ id: "legacy-po", poNumber: "PO-LEGACY", createdAt: null }),
                ],
                totalPages: 1,
            },
        });
    });

    afterEach(() => jest.clearAllMocks());

    it("shows existing, new, and missing timestamps and requests both sort directions", async () => {
        render(<MemoryRouter><POListView /></MemoryRouter>);

        expect(await screen.findByText("02/01/2024, 08:34:05 AM")).toBeInTheDocument();
        expect(screen.getByText("13/12/2026, 11:37:08 AM")).toBeInTheDocument();
        expect(screen.getByText("Not recorded")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Sort by Created At ascending" }));
        await waitFor(() => expect(api.get).toHaveBeenLastCalledWith(expect.stringContaining("createdAtDirection=asc")));

        fireEvent.click(screen.getByRole("button", { name: "Sort by Created At descending" }));
        await waitFor(() => expect(api.get).toHaveBeenLastCalledWith(expect.stringContaining("createdAtDirection=desc")));
    });
});
