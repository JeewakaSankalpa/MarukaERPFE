import { formatPoCreatedAt } from "./poDateTime";

describe("formatPoCreatedAt", () => {
    it("formats a saved PO timestamp in Sri Lanka time with seconds and AM/PM", () => {
        expect(formatPoCreatedAt("2026-12-12T18:30:00.000Z")).toBe("13/12/2026, 12:00:00 AM");
    });

    it("handles existing and newly created PO timestamps consistently", () => {
        const existingPo = { createdAt: "2024-01-02T03:04:05.000Z" };
        const newPo = { createdAt: "2026-12-13T06:07:08.000Z" };

        expect(formatPoCreatedAt(existingPo.createdAt)).toBe("02/01/2024, 08:34:05 AM");
        expect(formatPoCreatedAt(newPo.createdAt)).toBe("13/12/2026, 11:37:08 AM");
    });

    it.each([null, undefined, "", "not-a-date"])("does not invent a date for missing or invalid legacy values (%s)", (value) => {
        expect(formatPoCreatedAt(value)).toBe("Not recorded");
    });
});
