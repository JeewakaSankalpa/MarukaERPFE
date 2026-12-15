import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import api from '../../api/api';
import CreditNoteView from './CreditNoteView';

jest.mock('../../api/api', () => ({ __esModule: true, default: { get: jest.fn() } }));

const actualCreditNoteResponse = {
    id: 'invoice-ui-credit-note',
    creditNoteNumber: 'MT/CN/001/3',
    invoiceId: 'invoice-ui-issuance-3',
    taxInvoiceNumber: '26DEC_MT_001',
    issuanceSequence: 3,
    subtotal: 1000,
    taxAmount: 0,
    vatAmount: 150,
    totalAmount: 1150,
    reason: 'Synthetic cancellation reason',
    approvedBy: 'invoice.approver',
    approvedAt: '2026-12-14T13:51:38.551Z',
};

describe('CreditNoteView API response rendering', () => {
    beforeEach(() => {
        api.get.mockImplementation((path) => Promise.resolve({
            data: path === '/invoices/invoice-ui-issuance-3/credit-note' ? actualCreditNoteResponse : {},
        }));
    });

    afterEach(() => jest.clearAllMocks());

    test('preserves the exact displayed invoice number from the real API contract', async () => {
        render(<MemoryRouter initialEntries={['/invoices/invoice-ui-issuance-3/credit-note']}>
            <Routes><Route path="/invoices/:id/credit-note" element={<CreditNoteView />} /></Routes>
        </MemoryRouter>);

        expect(await screen.findByText('26DEC_MT_001')).toBeInTheDocument();
        expect(screen.queryByText('MT/INV/001')).not.toBeInTheDocument();
        expect(screen.getByText('MT/CN/001/3')).toBeInTheDocument();
        expect(screen.getByText((content, element) => element?.textContent === 'LKR 1,150.00')).toBeInTheDocument();
        expect(api.get).toHaveBeenCalledWith('/invoices/invoice-ui-issuance-3/credit-note');
    });
});
