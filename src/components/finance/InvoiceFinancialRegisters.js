import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Badge, Button, Form, Table } from 'react-bootstrap';
import { Link, useLocation, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../api/api';
import { useAuth } from '../../context/AuthContext';

const money = value => Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateTime = value => value ? new Date(value).toLocaleString() : '—';
const invoiceNumber = invoice => invoice.taxInvoiceNumber || invoice.invoiceNumber || invoice.id;

export const normalizeCreditNoteRegisterRow = note => {
    const invoiceId = note?.invoiceId || note?.originalInvoiceId || note?.invoiceInternalId || null;
    return {
        ...note,
        id: note?.id || note?._id || note?.creditNoteId || null,
        invoiceId,
        projectId: note?.projectId || note?.originalProjectId || null,
        creditNoteNumber: note?.creditNoteNumber || note?.number || null,
        taxInvoiceNumber: note?.taxInvoiceNumber || note?.invoiceNumber || null,
        issuanceSequence: note?.issuanceSequence ?? note?.invoiceIssuanceSequence ?? null,
        requestedBy: note?.requestedBy || note?.cancellationRequestedBy || null,
        requestedAt: note?.requestedAt || note?.cancellationRequestedAt || null,
        approvedBy: note?.approvedBy || note?.cancellationApprovedBy || null,
        approvedAt: note?.approvedAt || note?.cancellationApprovedAt || null,
        reason: note?.reason || note?.cancellationReason || null,
    };
};

export default function InvoiceFinancialRegisters({ register: registerProp }) {
    const params = useParams();
    const location = useLocation();
    const projectFilter = new URLSearchParams(location.search).get('projectId');
    const projectSearch = projectFilter ? `?${new URLSearchParams({ projectId: projectFilter })}` : '';
    const register = registerProp || params.register || 'cancelled-invoices';
    const { role } = useAuth();
    const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(String(role || '').toUpperCase().replace(/^ROLE_/, ''));
    const [rows, setRows] = useState([]);
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(false);
    const [unmatchedNotes, setUnmatchedNotes] = useState(0);
    const [rejectionReasons, setRejectionReasons] = useState({});
    const requestSequence = useRef(0);

    const config = useMemo(() => ({
        'cancelled-invoices': { title: 'Cancelled Invoices Register', endpoint: '/invoices/cancelled' },
        'credit-notes': { title: 'Credit Notes Register', endpoint: '/invoices/credit-notes' },
        'payment-reversal-requests': { title: 'Payment Reversal Requests', endpoint: '/payment-reversal-requests/pending' },
    }[register] || { title: 'Cancelled Invoices Register', endpoint: '/invoices/cancelled' }), [register]);

    const load = useCallback(async () => {
        if (register === 'payment-reversal-requests' && !isAdmin) return;
        const request = ++requestSequence.current;
        setLoading(true);
        setUnmatchedNotes(0);
        try {
            const response = await api.get(config.endpoint);
            let records = Array.isArray(response.data) ? response.data : [];
            if (register === 'credit-notes' && projectFilter) {
                const invoices = new Map();
                records = await Promise.all(records.map(async raw => {
                    const note = normalizeCreditNoteRegisterRow(raw);
                    if (note.projectId || !note.invoiceId) return note;
                    if (!invoices.has(note.invoiceId)) {
                        invoices.set(note.invoiceId, api.get('/invoices/' + encodeURIComponent(note.invoiceId))
                            .then(result => result.data).catch(() => null));
                    }
                    const invoice = await invoices.get(note.invoiceId);
                    return invoice?.id === note.invoiceId && invoice.projectId
                        ? { ...note, projectId: invoice.projectId } : note;
                }));
            }
            if (request !== requestSequence.current) return;
            if (register === 'credit-notes' && projectFilter) {
                setUnmatchedNotes(records.filter(note => !note.projectId).length);
            }
            setRows(records);
        } catch (error) {
            if (request !== requestSequence.current) return;
            setRows([]);
            toast.error(error.response?.data?.message || 'Financial records could not be loaded.');
        } finally {
            if (request === requestSequence.current) setLoading(false);
        }
    }, [config.endpoint, isAdmin, register, projectFilter]);

    useEffect(() => {
        setRows([]);
        load();
        return () => { requestSequence.current += 1; };
    }, [load]);

    const normalizedQuery = query.trim().toLowerCase();
    const displayRows = register === 'credit-notes' ? rows.map(normalizeCreditNoteRegisterRow) : rows;
    const filteredRows = displayRows.filter(row => (!projectFilter || row.projectId === projectFilter)
        && JSON.stringify(row).toLowerCase().includes(normalizedQuery));

    const decide = async (request, decision) => {
        const reason = (rejectionReasons[request.id] || '').trim();
        if (decision === 'reject' && reason.length < 5) {
            toast.warn('Enter a rejection reason of at least 5 characters.');
            return;
        }
        try {
            const path = `/payment-reversal-requests/${request.id}/${decision}`;
            if (decision === 'approve') await api.post(path, {});
            else await api.post(path, { reason });
            toast.success(decision === 'approve' ? 'Payment reversed and journaled.' : 'Payment reversal request rejected.');
            await load();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Payment reversal decision could not be completed.');
        }
    };

    return (
        <main className="container-fluid py-3" aria-labelledby="invoice-register-title" aria-busy={loading}>
            <header className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                <div><div className="small text-muted">Finance · Sales records</div><h1 id="invoice-register-title" className="h3 mb-0">{config.title}</h1></div>
                <div className="d-flex gap-2">
                    <Button variant="outline-secondary" onClick={() => window.print()}>Print register</Button>
                    <Button variant="outline-primary" onClick={load} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</Button>
                </div>
            </header>
            <nav className="d-flex flex-wrap gap-2 mb-3" aria-label="Financial registers">
                <Link className={`btn btn-sm ${register === 'cancelled-invoices' ? 'btn-primary' : 'btn-outline-primary'}`} to={`/finance/cancelled-invoices${projectSearch}`}>Cancelled invoices</Link>
                <Link className={`btn btn-sm ${register === 'credit-notes' ? 'btn-primary' : 'btn-outline-primary'}`} to={`/finance/credit-notes${projectSearch}`}>Credit notes</Link>
                {isAdmin && <Link className={`btn btn-sm ${register === 'payment-reversal-requests' ? 'btn-primary' : 'btn-outline-primary'}`} to={`/finance/payment-reversal-requests${projectSearch}`}>Payment reversal requests</Link>}
            </nav>
            <Form.Group className="mb-3" controlId="invoice-register-search">
                <Form.Label>Search records{projectFilter ? ` · Project ${projectFilter}` : ''}</Form.Label>
                <Form.Control value={query} onChange={event => setQuery(event.target.value)} placeholder="Invoice, credit note, project, customer, requester…" />
            </Form.Group>
            {unmatchedNotes > 0 && <div role="alert" className="alert alert-warning">Some credit notes could not be matched to a project. Open the full register or review their invoice links.</div>}
            {register === 'payment-reversal-requests' && !isAdmin ? <div role="alert" className="alert alert-warning">Only administrators can review payment reversal requests.</div> : (
                <div className="table-responsive border rounded bg-white">
                    <Table hover responsive className="align-middle mb-0">
                        {register === 'credit-notes' ? <>
                            <thead><tr><th>Credit Note</th><th>Credit Note ID</th><th>Tax Invoice</th><th>Invoice ID</th><th>Issuance</th><th>Project</th><th>Customer</th><th>Subtotal (LKR)</th><th>Tax (LKR)</th><th>VAT (LKR)</th><th>Total (LKR)</th><th>Requested by / date</th><th>Approved by / date</th><th>Reason</th></tr></thead>
                            <tbody>{filteredRows.map((note, index) => <tr key={note.id || `${note.invoiceId || 'missing'}-${note.creditNoteNumber || index}`}>
                                <td>{note.invoiceId ? <Link to={`/invoices/${note.invoiceId}/credit-note`}>{note.creditNoteNumber || '—'}</Link> : (note.creditNoteNumber || '—')}</td>
                                <td>{note.id || '—'}</td>
                                <td>{note.invoiceId ? <Link to={`/invoices/${note.invoiceId}`}>{note.taxInvoiceNumber || '—'}</Link> : (note.taxInvoiceNumber || '—')}</td>
                                <td>{note.invoiceId || '—'}</td><td>{note.issuanceSequence ?? '—'}</td>
                                <td>{note.projectId ? <Link to={`/projects/manage/${note.projectId}`}>{note.projectId}</Link> : '—'}</td>
                                <td>{note.customerNameSnapshot || '—'}</td><td>{money(note.subtotal)}</td><td>{money(note.taxAmount)}</td>
                                <td>{money(note.vatAmount)}</td><td>{money(note.totalAmount)}</td>
                                <td>{note.requestedBy || '—'}<div className="small text-muted">{dateTime(note.requestedAt)}</div></td>
                                <td>{note.approvedBy || '—'}<div className="small text-muted">{dateTime(note.approvedAt)}</div></td><td>{note.reason || '—'}</td>
                            </tr>)}</tbody>
                        </> : register === 'payment-reversal-requests' ? <>
                            <thead><tr><th>Payment</th><th>Invoice</th><th>Project</th><th>Amount (LKR)</th><th>Requested by / date</th><th>Reason</th><th>Decision</th></tr></thead>
                            <tbody>{filteredRows.map(request => <tr key={request.id}>
                                <td><Badge bg="secondary">{request.paymentModel}</Badge><div>{request.paymentReference || request.paymentId}</div></td>
                                <td><Link to={`/invoices/${request.invoiceId}`}>{request.invoiceId}</Link></td>
                                <td><Link to={`/projects/manage/${request.projectId}`}>{request.projectId}</Link></td>
                                <td>{money(request.amount)}</td><td>{request.requestedBy}<div className="small text-muted">{dateTime(request.requestedAt)}</div></td><td>{request.requestReason}</td>
                                <td className="d-flex flex-wrap gap-2 align-items-start"><Button size="sm" variant="danger" onClick={() => decide(request, 'approve')}>Approve full reversal</Button><div><Form.Control size="sm" aria-label={`Rejection reason for ${request.paymentId}`} placeholder="Rejection reason" value={rejectionReasons[request.id] || ''} onChange={event => setRejectionReasons(current => ({ ...current, [request.id]: event.target.value }))} /><Button className="mt-1" size="sm" variant="outline-danger" onClick={() => decide(request, 'reject')}>Reject</Button></div></td>
                            </tr>)}</tbody>
                        </> : <>
                            <thead><tr><th>Invoice</th><th>Issuance</th><th>Project</th><th>Customer</th><th>Issued</th><th>Cancellation reason</th><th>Approved by / date</th><th>Credit Note</th><th>History</th></tr></thead>
                            <tbody>{filteredRows.map(invoice => <tr key={invoice.id}>
                                <td><Link to={`/invoices/${invoice.id}`}>{invoiceNumber(invoice)}</Link><div className="small text-muted">ID: {invoice.id}</div></td>
                                <td>{invoice.issuanceSequence || '—'}</td><td><Link to={`/projects/manage/${invoice.projectId}`}>{invoice.projectId || '—'}</Link></td>
                                <td>{invoice.customerNameSnapshot || '—'}</td><td>{invoice.issuedDate || '—'}</td>
                                <td>{invoice.cancellationReason || '—'}{invoice.cancellationAttempts?.length > 1 && <div className="small text-muted">{invoice.cancellationAttempts.length} requests</div>}</td>
                                <td>{invoice.cancellationApprovedBy || '—'}<div className="small text-muted">{dateTime(invoice.cancellationApprovedAt)}</div></td>
                                <td>{invoice.creditNoteId ? <Link to={`/invoices/${invoice.id}/credit-note`}>{invoice.creditNoteNumber || 'View'}</Link> : '—'}</td>
                                <td><Link to={`/invoices/${invoice.id}`}>View issuance history</Link></td>
                            </tr>)}</tbody>
                        </>}
                    </Table>
                    {!loading && filteredRows.length === 0 && <div className="p-4 text-center text-muted">{normalizedQuery ? 'No records match this search.' : 'No records found.'}</div>}
                </div>
            )}
        </main>
    );
}
