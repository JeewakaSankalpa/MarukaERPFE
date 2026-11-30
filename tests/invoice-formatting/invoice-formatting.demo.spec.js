const { test, expect } = require('@playwright/test');

const frontend = process.env.MARUKA_WORKFLOW_BASE_URL;
const api = process.env.MARUKA_WORKFLOW_API_URL;
const username = process.env.MARUKA_DEMO_USERNAME;
const password = process.env.MARUKA_DEMO_PASSWORD;

test.beforeAll(() => {
    for (const value of [frontend, api]) {
        const url = new URL(value);
        expect(['localhost', '127.0.0.1']).toContain(url.hostname);
    }
    expect(process.env.MARUKA_WORKFLOW_ENVIRONMENT).toBe('isolated');
    expect(process.env.MARUKA_WORKFLOW_CONFIRM_ISOLATED_DATA).toBe('YES_I_VERIFIED_THE_DATABASE_IS_ISOLATED');
    expect(username).toBeTruthy();
    expect(password).toBeTruthy();
});

test('invoice presets, mixed visibility, approval, print and reopen stay consistent', async ({ page }) => {
    await page.goto('/#/login');
    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Password').fill(password);
    const loginResponsePromise = page.waitForResponse((response) => response.url().endsWith('/auth/login'));
    await page.getByRole('button', { name: /login/i }).click();
    const loginResponse = await loginResponsePromise;
    expect(loginResponse.ok()).toBeTruthy();
    const session = await loginResponse.json();
    await expect(page).not.toHaveURL(/\/login/);

    const response = await page.request.get(`${api}/invoices`, {
        headers: { Authorization: `Bearer ${session.token}` },
    });
    expect(response.ok()).toBeTruthy();
    const invoices = await response.json();
    const candidate = invoices.find((invoice) =>
        invoice?.status !== 'CANCELLED'
        && Array.isArray(invoice?.items)
        && invoice.items.length >= 3
        && (invoice.taxInvoiceNumber || invoice.normalInvoiceNumber));
    expect(candidate, 'Demo needs an invoice with at least three rows').toBeTruthy();

    const type = candidate.taxInvoiceNumber ? 'tax' : 'normal';
    console.log(`DEMO_INVOICE id=${candidate.id} type=${type} rows=${candidate.items.length}`);
    await page.goto(`/#/invoices/${candidate.id}?type=${type}`);
    const format = page.getByLabel('Invoice print format');
    await expect(format).toBeVisible();
    const initialTotal = candidate.totalAmount;

    await format.selectOption('all');
    await expect(page.locator('.tax-component-row')).not.toHaveCount(0);
    await expect(page.locator('.tax-subitem')).not.toHaveCount(0);
    await page.getByRole('button', { name: 'Customize print' }).click();
    const optionChecks = page.locator('input[id^="invoice-print-"]');
    expect(await optionChecks.count()).toBeGreaterThan(10);
    for (let index = 0; index < await optionChecks.count(); index += 1) {
        await expect(optionChecks.nth(index)).toBeChecked();
    }
    await page.keyboard.press('Escape');
    await page.screenshot({ path: '../output/playwright/invoice-show-everything.png', fullPage: true });

    const allSubcomponents = await page.locator('.tax-subitem').count();
    await format.selectOption('componentsOnly');
    await expect(page.locator('.tax-subitem')).toHaveCount(0);
    await expect(page.locator('.tax-component-row')).not.toHaveCount(0);

    await format.selectOption('componentsWithItems');
    await expect(page.locator('.tax-subitem')).toHaveCount(allSubcomponents);
    const firstSubcomponent = page.locator('.tax-subitem').first();
    await expect(firstSubcomponent.locator('xpath=following-sibling::*[contains(@class,"unit")]')).toHaveText('');
    await expect(firstSubcomponent.locator('xpath=following-sibling::*[contains(@class,"amount")]')).toHaveText('');

    await format.selectOption('totalsOnly');
    await expect(page.locator('.tax-component-row')).toHaveCount(0);
    await expect(page.locator('.tax-subitem')).toHaveCount(0);
    await expect(page.getByText('Total Value of Supply', { exact: true })).toBeVisible();
    await expect(page.getByText('Total Amount', { exact: true })).toBeVisible();
    await expect(page.getByText('Total Due', { exact: true })).toBeVisible();
    await page.screenshot({ path: '../output/playwright/invoice-totals-only.png', fullPage: true });

    await format.selectOption('custom');
    await page.getByRole('button', { name: 'Customize print' }).click();
    for (let index = 0; index < await optionChecks.count(); index += 1) {
        await expect(optionChecks.nth(index)).toBeChecked();
    }
    await page.keyboard.press('Escape');

    const componentChecks = page.locator('.tax-component-row .visibility-checkbox input');
    const subcomponentChecks = page.locator('.tax-subitem .visibility-checkbox input');
    await expect(componentChecks).not.toHaveCount(0);
    await expect(subcomponentChecks).not.toHaveCount(0);
    expect(await componentChecks.count()).toBeGreaterThan(1);
    expect(await subcomponentChecks.count()).toBeGreaterThan(2);
    await componentChecks.nth(0).uncheck();
    await subcomponentChecks.nth(1).uncheck();
    await expect(componentChecks.nth(1)).toBeChecked();
    await expect(subcomponentChecks.nth(0)).toBeChecked();

    await page.getByRole('button', { name: 'Apply Format' }).click();
    await expect(page.getByRole('button', { name: 'Reopen format' })).toBeVisible();
    await expect(componentChecks.nth(0)).not.toBeChecked();
    await expect(subcomponentChecks.nth(1)).not.toBeChecked();
    await page.screenshot({ path: '../output/playwright/invoice-mixed-applied.png', fullPage: true });

    const savedResponse = await page.request.get(`${api}/invoices/${candidate.id}`, {
        headers: { Authorization: `Bearer ${session.token}` },
    });
    expect(savedResponse.ok()).toBeTruthy();
    const savedInvoice = await savedResponse.json();
    expect(savedInvoice.totalAmount).toBe(initialTotal);
    const savedVisibility = savedInvoice.printLayouts[type].visibility;
    expect(Object.values(savedVisibility).filter((value) => value === false)).toHaveLength(2);

    await page.reload();
    await expect(format).toHaveValue('custom');
    await expect(componentChecks.nth(0)).not.toBeChecked();
    await expect(subcomponentChecks.nth(1)).not.toBeChecked();
    await page.getByRole('button', { name: 'Approve Print' }).click();
    await expect(page.getByRole('button', { name: 'Print Approved' })).toBeDisabled();

    await page.evaluate(() => { window.print = () => { window.__invoicePrintCalled = true; }; });
    await page.getByRole('button', { name: 'Print / Save PDF' }).click();
    await expect.poll(() => page.evaluate(() => window.__invoicePrintCalled === true)).toBeTruthy();
    await page.emulateMedia({ media: 'print' });
    expect(await page.locator('.visibility-editor-hidden').count()).toBeGreaterThanOrEqual(2);
    for (let index = 0; index < await page.locator('.visibility-editor-hidden').count(); index += 1) {
        await expect(page.locator('.visibility-editor-hidden').nth(index)).toHaveCSS('display', 'none');
    }
    await expect(page.locator('.visibility-checkbox').first()).toHaveCSS('display', 'none');
    await page.screenshot({ path: '../output/playwright/invoice-print-media.png', fullPage: true });
    await page.pdf({ path: '../output/playwright/invoice-mixed-output.pdf', format: 'A4', printBackground: true });
    await page.emulateMedia({ media: 'screen' });

    await page.getByRole('button', { name: 'Reopen format' }).click();
    await page.getByRole('button', { name: 'Reopen for revision' }).click();
    await expect(format).toBeEnabled();
    await expect(componentChecks.nth(0)).not.toBeChecked();
    await expect(subcomponentChecks.nth(1)).not.toBeChecked();

    const finalResponse = await page.request.get(`${api}/invoices/${candidate.id}`, {
        headers: { Authorization: `Bearer ${session.token}` },
    });
    const finalInvoice = await finalResponse.json();
    expect(finalInvoice.totalAmount).toBe(initialTotal);
    expect(finalInvoice.printLayouts[type].visibility).toEqual(savedVisibility);
});

test('Custom lines remains available and quotation presets still switch correctly', async ({ page }) => {
    await page.goto('/#/login');
    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Password').fill(password);
    const loginResponsePromise = page.waitForResponse((response) => response.url().endsWith('/auth/login'));
    await page.getByRole('button', { name: /login/i }).click();
    const loginResponse = await loginResponsePromise;
    const session = await loginResponse.json();
    await expect(page).not.toHaveURL(/\/login/);

    const response = await page.request.get(`${api}/invoices`, {
        headers: { Authorization: `Bearer ${session.token}` },
    });
    const invoices = await response.json();
    const candidate = invoices.find((invoice) =>
        invoice?.status !== 'CANCELLED'
        && invoice?.projectId
        && Array.isArray(invoice?.items)
        && invoice.items.length >= 3
        && (invoice.taxInvoiceNumber || invoice.normalInvoiceNumber));
    expect(candidate).toBeTruthy();
    const type = candidate.taxInvoiceNumber ? 'tax' : 'normal';

    await page.goto(`/#/invoices/${candidate.id}?type=${type}`);
    const invoiceFormat = page.getByLabel('Invoice print format');
    if (await invoiceFormat.isEnabled()) {
        await invoiceFormat.selectOption('customLines');
        await expect(page.getByText('Custom invoice lines', { exact: true })).toBeVisible();
    }

    await page.goto(`/#/projects/${candidate.projectId}/quotation`);
    const quotationFormat = page.getByLabel('Quotation print format');
    await expect(quotationFormat).toBeVisible();
    await quotationFormat.selectOption('all');
    const quotationRows = page.locator('table tbody tr .visibility-checkbox input');
    await expect(quotationRows).not.toHaveCount(0);
    const allRowCount = await quotationRows.count();
    await quotationFormat.selectOption('totalsOnly');
    await expect(page.locator('table tbody tr .visibility-checkbox input')).toHaveCount(0);
    await quotationFormat.selectOption('all');
    await expect(page.locator('table tbody tr .visibility-checkbox input')).toHaveCount(allRowCount);
    await page.screenshot({ path: '../output/playwright/quotation-show-everything-regression.png', fullPage: true });
});
