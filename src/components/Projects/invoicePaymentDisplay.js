const finiteAmount = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
const cents = value => Math.round(Number(value) * 100);

// The API supplies the issued total and allocations. Cancelled issuances retain
// their own historical snapshot rather than using a replacement's payments.
export function invoicePaymentDisplay(invoice = {}, summary = null) {
    const cancelled = String(invoice.status || '').toUpperCase() === 'CANCELLED';
    const paid = !cancelled && finiteAmount(summary?.paidAmount)
        ? cents(summary.paidAmount) : finiteAmount(invoice.paidAmount) ? cents(invoice.paidAmount) : 0;
    const total = finiteAmount(invoice.totalAmount) ? cents(invoice.totalAmount)
        : finiteAmount(summary?.invoiceTotal) ? cents(summary.invoiceTotal) : null;
    return {
        paidAmount: paid / 100,
        invoiceTotal: total === null ? null : total / 100,
        balanceDue: total === null ? null : Math.max(total - paid, 0) / 100,
    };
}
