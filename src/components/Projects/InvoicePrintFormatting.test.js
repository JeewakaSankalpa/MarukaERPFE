import {
    normalizePrintVisibility,
    PRINT_FORMATS,
    resolveTaxPrintOptions,
    TAX_PRINT_PRESETS,
    togglePrintVisibilityValue,
} from "./InvoiceView";

describe("invoice print-format presets", () => {
    test("Show everything deterministically enables every available field", () => {
        const preset = TAX_PRINT_PRESETS[PRINT_FORMATS.ALL];

        expect(Object.values(preset).every(Boolean)).toBe(true);
        expect(preset.showComponents).toBe(true);
        expect(preset.showItems).toBe(true);
        expect(preset.showItemUnitPrices).toBe(true);
        expect(preset.showItemTotals).toBe(true);
    });

    test("Totals only hides detail rows but retains the financial summary", () => {
        const preset = TAX_PRINT_PRESETS[PRINT_FORMATS.TOTALS_ONLY];

        expect(preset.showComponents).toBe(false);
        expect(preset.showItems).toBe(false);
        expect(preset.showDiscount).toBe(true);
        expect(preset.showSubtotal).toBe(true);
        expect(preset.showVat).toBe(true);
        expect(preset.showTotalAmount).toBe(true);
        expect(preset.showTotalDue).toBe(true);
    });

    test.each([
        [PRINT_FORMATS.TOTALS_ONLY, PRINT_FORMATS.ALL],
        [PRINT_FORMATS.COMPONENTS_ONLY, PRINT_FORMATS.ALL],
        [PRINT_FORMATS.COMPONENTS_WITH_ITEMS, PRINT_FORMATS.ALL],
    ])("switching from %s to Show everything is deterministic", (from, to) => {
        const previous = resolveTaxPrintOptions(from);
        expect(Object.values(resolveTaxPrintOptions(to, previous)).every(Boolean)).toBe(true);
    });

    test("Custom defaults to all checked and preserves explicit false values", () => {
        expect(Object.values(resolveTaxPrintOptions(PRINT_FORMATS.CUSTOM)).every(Boolean)).toBe(true);
        expect(resolveTaxPrintOptions(PRINT_FORMATS.CUSTOM, { showItems: false }).showItems).toBe(false);
    });

    test("row toggles are isolated and explicit false survives normalization", () => {
        let visibility = normalizePrintVisibility({ "component:a": false, invalid: "false" });
        expect(visibility).toEqual({ "component:a": false });

        visibility = togglePrintVisibilityValue(visibility, "item:a-1");
        expect(visibility).toEqual({ "component:a": false, "item:a-1": false });

        visibility = togglePrintVisibilityValue(visibility, "component:a");
        expect(visibility).toEqual({ "component:a": true, "item:a-1": false });
    });
});
