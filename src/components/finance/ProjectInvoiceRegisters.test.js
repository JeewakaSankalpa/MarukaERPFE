import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import api from '../../api/api';
import ProjectInvoiceRegisterLinks from '../Project/ProjectInvoiceRegisterLinks';
import InvoiceFinancialRegisters from './InvoiceFinancialRegisters';

jest.mock('../../api/api', () => ({ __esModule: true, default: { get: jest.fn() } }));
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ role: 'ADMIN' }) }));

const cancelled = [
    { id: 'old-1', projectId: 'p1', taxInvoiceNumber: 'INV-1' },
    { id: 'old-2', projectId: 'p2', taxInvoiceNumber: 'INV-2' },
];
const notes = [
    { id: 'cn-1', creditNoteNumber: 'CN-1', invoiceId: 'old-1', projectId: 'p1' },
    { id: 'cn-2', creditNoteNumber: 'CN-2', invoiceId: 'old-2', projectId: 'p2' },
    { id: 'cn-3', creditNoteNumber: 'CN-3', invoiceId: 'legacy-1' },
    { id: 'cn-4', creditNoteNumber: 'CN-4', invoiceId: 'unresolved' },
];

beforeEach(() => {
    api.get.mockImplementation(async path => {
        if (path === '/invoices/cancelled') return { data: cancelled };
        if (path === '/invoices/credit-notes') return { data: notes };
        if (path === '/invoices/legacy-1') return { data: { id: 'legacy-1', projectId: 'p1' } };
        throw new Error('Unavailable');
    });
});
afterEach(() => jest.clearAllMocks());

test('project links stay in the router and both registers retain the project filter', async () => {
    render(<MemoryRouter initialEntries={['/projects/manage/p1']}>
        <Routes>
            <Route path="/projects/manage/p1" element={<ProjectInvoiceRegisterLinks projectId="p1" />} />
            <Route path="/finance/cancelled-invoices" element={<InvoiceFinancialRegisters register="cancelled-invoices" />} />
            <Route path="/finance/credit-notes" element={<InvoiceFinancialRegisters register="credit-notes" />} />
        </Routes>
    </MemoryRouter>);
    fireEvent.click(screen.getByRole('link', { name: /cancelled invoices for this project/i }));
    expect(await screen.findByRole('link', { name: 'INV-1' })).toHaveAttribute('href', '/invoices/old-1');
    expect(screen.queryByText('INV-2')).not.toBeInTheDocument();
    const creditTab = screen.getByRole('link', { name: 'Credit notes' });
    expect(creditTab).toHaveAttribute('href', '/finance/credit-notes?projectId=p1');
    fireEvent.click(creditTab);
    expect(await screen.findByRole('link', { name: 'CN-1' })).toHaveAttribute('href', '/invoices/old-1/credit-note');
    expect(await screen.findByRole('link', { name: 'CN-3' })).toHaveAttribute('href', '/invoices/legacy-1/credit-note');
    expect(screen.queryByText('CN-2')).not.toBeInTheDocument();
    expect(screen.queryByText('CN-4')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('could not be matched');
    expect(screen.getByRole('link', { name: 'Cancelled invoices' })).toHaveAttribute('href', '/finance/cancelled-invoices?projectId=p1');
});

test('a late response cannot replace a different register', async () => {
    let finish;
    api.get.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    render(<MemoryRouter initialEntries={['/finance/cancelled-invoices?projectId=p1']}>
        <Routes>
            <Route path="/finance/cancelled-invoices" element={<InvoiceFinancialRegisters register="cancelled-invoices" />} />
            <Route path="/finance/credit-notes" element={<InvoiceFinancialRegisters register="credit-notes" />} />
        </Routes>
    </MemoryRouter>);
    fireEvent.click(screen.getByRole('link', { name: 'Credit notes' }));
    await screen.findByRole('link', { name: 'CN-1' });
    finish({ data: cancelled });
    await waitFor(() => expect(screen.getByRole('link', { name: 'CN-1' })).toBeInTheDocument());
    expect(screen.queryByText('INV-1')).not.toBeInTheDocument();
});
