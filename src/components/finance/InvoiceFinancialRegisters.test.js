import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import api from '../../api/api';
import InvoiceFinancialRegisters, { normalizeCreditNoteRegisterRow } from './InvoiceFinancialRegisters';

jest.mock('../../api/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ role: 'ADMIN' }) }));

const responseRow = {
    id: 'cn-id-3',
    creditNoteNumber: 'MT/CN/001/3',
    invoiceId: 'invoice-issuance-id-3',
    taxInvoiceNumber: '26DEC_MT_001',
    issuanceSequence: 3,
    projectId: 'project-1',
    customerNameSnapshot: 'Synthetic Customer',
    subtotal: 1000,
    taxAmount: 0,
    vatAmount: 150,
    totalAmount: 1150,
    requestedBy: 'invoice.requester',
    requestedAt: '2026-12-14T13:51:09.480Z',
    approvedBy: 'invoice.approver',
    approvedAt: '2026-12-14T13:51:38.551Z',
    reason: 'Synthetic cancellation reason',
    status: 'ISSUED',
};

describe('Credit Notes Register response contract', () => {
    beforeEach(() => api.get.mockResolvedValue({ data: [responseRow] }));
    afterEach(() => jest.clearAllMocks());

    test('normalizes actual API fields and legacy aliases without losing issuance identity', () => {
        expect(normalizeCreditNoteRegisterRow(responseRow)).toMatchObject({
            id: 'cn-id-3', invoiceId: 'invoice-issuance-id-3', creditNoteNumber: 'MT/CN/001/3',
            taxInvoiceNumber: '26DEC_MT_001', issuanceSequence: 3,
            requestedBy: 'invoice.requester', approvedBy: 'invoice.approver', reason: 'Synthetic cancellation reason',
        });
        expect(normalizeCreditNoteRegisterRow({ _id: 'cn-legacy', originalInvoiceId: 'invoice-old',
            invoiceNumber: '26DEC_MT_001', cancellationRequestedBy: 'requester',
            cancellationApprovedBy: 'approver', cancellationReason: 'legacy reason' })).toMatchObject({
            id: 'cn-legacy', invoiceId: 'invoice-old', taxInvoiceNumber: '26DEC_MT_001',
            requestedBy: 'requester', approvedBy: 'approver', reason: 'legacy reason',
        });
    });

    test('renders note metadata and links each item to its immutable invoice issuance', async () => {
        render(<MemoryRouter initialEntries={['/finance/credit-notes']}>
            <InvoiceFinancialRegisters register="credit-notes" />
        </MemoryRouter>);

        await screen.findByText('MT/CN/001/3');
        expect(screen.getByText('cn-id-3')).toBeInTheDocument();
        expect(screen.getByText('invoice-issuance-id-3')).toBeInTheDocument();
        expect(screen.getByText('3', { selector: 'td' })).toBeInTheDocument();
        expect(screen.getByText('invoice.requester')).toBeInTheDocument();
        expect(screen.getByText('invoice.approver')).toBeInTheDocument();
        expect(screen.getByText('Synthetic cancellation reason')).toBeInTheDocument();
        expect(screen.getByText('1,000.00')).toBeInTheDocument();
        expect(screen.getByText('0.00')).toBeInTheDocument();
        expect(screen.getByText('150.00')).toBeInTheDocument();
        expect(screen.getByText('1,150.00')).toBeInTheDocument();
        expect(screen.getAllByText(/2026/)).toHaveLength(2);
        const noteLink = screen.getByRole('link', { name: 'MT/CN/001/3' });
        const invoiceLink = screen.getByRole('link', { name: '26DEC_MT_001' });
        expect(noteLink).toHaveAttribute('href', '/invoices/invoice-issuance-id-3/credit-note');
        expect(invoiceLink).toHaveAttribute('href', '/invoices/invoice-issuance-id-3');
        await waitFor(() => expect(api.get).toHaveBeenCalledWith('/invoices/credit-notes'));
    });
});
