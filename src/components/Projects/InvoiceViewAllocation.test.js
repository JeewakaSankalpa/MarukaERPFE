import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import api from '../../api/api';
import { confirmAction } from '../../utils/brandedDialogs';
import InvoiceView from './InvoiceView';

jest.mock('../../api/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), patch: jest.fn() } }));
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ role: 'ADMIN', projectRoles: [] }) }));
jest.mock('../../utils/brandedDialogs', () => ({ confirmAction: jest.fn().mockResolvedValue(true) }));

beforeEach(() => confirmAction.mockResolvedValue(true));

test.each([false, true])('explicit refresh updates payment display for split=%s', async splitInvoice => {
    const invoice = {
        id: 'invoice-1', taxInvoiceNumber: '26DEC_MT_008', downloadDocumentType: 'tax',
        status: 'PENDING', totalAmount: 2761778.20, subtotal: 2761778.20,
        paidAmount: 0, splitInvoice, items: [],
    };
    api.get.mockImplementation(async path => {
        if (path === '/invoices/invoice-1') return { data: invoice };
        if (path === '/invoices/invoice-1/payment-summary') return { data: { paidAmount: 0 } };
        return { data: [] };
    });
    api.post.mockResolvedValue({ data: { ...invoice, paidAmount: 1380889.10, status: 'PARTIALLY_PAID' } });
    render(<MemoryRouter initialEntries={['/invoices/invoice-1?type=tax']}>
        <Routes><Route path="/invoices/:id" element={<InvoiceView />} /></Routes>
    </MemoryRouter>);
    const refresh = await screen.findByRole('button', { name: 'Refresh Invoice' });
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.click(refresh);
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/invoices/invoice-1/refresh', {}, expect.objectContaining({ headers: expect.any(Object) })));
    await waitFor(() => expect(screen.getAllByText(/1,380,889\.10/).length).toBeGreaterThan(0));
    expect(api.post).toHaveBeenCalledTimes(1);
});
