import { invoicePaymentDisplay } from './invoicePaymentDisplay';

test('uses authoritative allocation amounts for the advance-payment scenario', () => {
    expect(invoicePaymentDisplay({ totalAmount: 2761778.20, paidAmount: 0 }, { paidAmount: 1380889.10 }))
        .toEqual({ invoiceTotal: 2761778.20, paidAmount: 1380889.10, balanceDue: 1380889.10 });
});

test('preserves cancelled issuance snapshots and supports split and zero allocations', () => {
    expect(invoicePaymentDisplay({ status: 'CANCELLED', totalAmount: 100, paidAmount: 25 }, { paidAmount: 90 }))
        .toEqual({ invoiceTotal: 100, paidAmount: 25, balanceDue: 75 });
    expect(invoicePaymentDisplay({ splitInvoice: true, totalAmount: 100.10, paidAmount: 80 }, { paidAmount: 0 }))
        .toEqual({ invoiceTotal: 100.10, paidAmount: 0, balanceDue: 100.10 });
    expect(invoicePaymentDisplay({ totalAmount: 100.10 }, { paidAmount: 30.09 }).balanceDue).toBe(70.01);
});
