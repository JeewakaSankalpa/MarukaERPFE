import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import api from '../../api/api';
import ProjectFinanceTab from './ProjectFinanceTab';

jest.setTimeout(30000);

jest.mock('../../api/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));
jest.mock('@rc-component/picker/locale/en_US', () => require('@rc-component/picker/lib/locale/en_US'), { virtual: true });
jest.mock('@rc-component/picker/generate/dayjs', () => require('@rc-component/picker/lib/generate/dayjs'), { virtual: true });
jest.mock('../finance/ProjectFinancialReport', () => () => null);
jest.mock('../ReusableComponents/PaymentAccountPicker', () => () => null);

beforeAll(() => {
    global.MessageChannel = global.MessageChannel || class {
        constructor() {
            this.port1 = { onmessage: null };
            this.port2 = { postMessage: () => setTimeout(() => this.port1.onmessage?.(), 0) };
        }
    };
    window.matchMedia = window.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
    global.ResizeObserver = global.ResizeObserver || class { observe() {} unobserve() {} disconnect() {} };
});
beforeEach(() => {
    localStorage.setItem('role', 'ADMIN');
    api.get.mockImplementation(async path => {
        if (path === '/invoices/by-project/p1/allocation-payments') return { data: [{
            id: 'pay-1', model: 'PROJECT_PAYMENT', reference: '498424', amount: 500000,
            availableAmount: 500000, allocationStatus: 'UNALLOCATED', invoiceAllocations: []
        }] };
        if (path === '/invoices/by-project/p1') return { data: [{
            id: 'inv-1', taxInvoiceNumber: '26DEC_MT_008', downloadDocumentType: 'tax',
            status: 'PENDING', totalAmount: 2761778.20, paidAmount: 0
        }] };
        if (path === '/project-accounts/p1') return { data: {} };
        return { data: [] };
    });
    api.post.mockResolvedValue({ data: {} });
});
afterEach(() => { localStorage.clear(); jest.clearAllMocks(); });

test('admin allocates an existing receipt to an immutable invoice ID', async () => {
    render(<MemoryRouter><ProjectFinanceTab projectId="p1" /></MemoryRouter>);
    fireEvent.click(screen.getByRole('tab', { name: /Payments \(Income\)/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Allocate to Invoice' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Available to allocate/)).toBeInTheDocument();
    fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: 'Invoice' }));
    fireEvent.click(await screen.findByText(/26DEC_MT_008 · Outstanding/));
    expect(await within(dialog).findByText('LKR 2,761,778.20')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Amount to allocate' }), { target: { value: '250000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Allocate payment' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/invoices/inv-1/payment-allocations',
        expect.objectContaining({ projectId: 'p1', paymentId: 'pay-1', paymentModel: 'PROJECT_PAYMENT', amount: 250000, requestId: expect.any(String) })));
});

test('non-admin cannot see or request allocation actions', async () => {
    localStorage.setItem('role', 'SALES');
    render(<MemoryRouter><ProjectFinanceTab projectId="p1" /></MemoryRouter>);
    fireEvent.click(screen.getByRole('tab', { name: /Payments \(Income\)/i }));
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/project-accounts/p1/payments'));
    expect(screen.queryByRole('button', { name: 'Allocate to Invoice' })).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalledWith('/invoices/by-project/p1/allocation-payments');
});
