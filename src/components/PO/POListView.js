import { ArrowLeft } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import React, { useEffect, useState } from "react";
import { Container, Button, Form, Table, Badge, Modal } from "react-bootstrap";
import { toast, ToastContainer } from "react-toastify";
import api from "../../api/api";
import SafeSelect from '../ReusableComponents/SafeSelect';
import SafeDatePicker from '../ReusableComponents/SafeDatePicker';
import { getPurchaseForSources, formatSourceRef, getGrnProgress, orderedQty, formatQty } from "./poDisplay";
import { formatPoCreatedAt } from "./poDateTime";
import "./POListView.css";

/* ========== INLINE API HELPERS ========== */
const qp = (o = {}) => { const u = new URLSearchParams(); Object.entries(o).forEach(([k, v]) => (v || v === 0) && v !== "" && u.set(k, v)); return u.toString(); };
const listPOs = async ({ q, status, projectNumber, grnStatus, page = 0, size = 10, createdAtDirection = "desc" }) =>
    (await api.get(`/pos?${qp({ q, status, projectNumber, grnStatus, page, size, createdAtDirection })}`)).data;
const markSent = async (id, email) => (await api.patch(`/pos/${id}/send?email=${encodeURIComponent(email || "")}`)).data;
const setEta = async (id, etaDate) => (await api.patch(`/pos/${id}/eta`, { etaDate })).data;
const getSupplier = async (id) => (await api.get(`/suppliers/${id}`)).data;

export default function POListView({ onOpenGRN }) {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const pageFromUrl = Math.max(0, Number.parseInt(searchParams.get("page") || "1", 10) - 1 || 0);
    const [q, setQ] = useState(searchParams.get("q") || ""); const [status, setStatus] = useState(searchParams.get("status") || "");
    const [projectNumber, setProjectNumber] = useState(searchParams.get("projectNumber") || "");
    const [grnStatus, setGrnStatus] = useState(searchParams.get("grnStatus") || "");
    const [page, setPage] = useState(pageFromUrl); const [size] = useState(10);
    const [createdAtDirection, setCreatedAtDirection] = useState("desc");
    const [data, setData] = useState({ content: [], totalPages: 0 });

    // ETA State
    const [etaFor, setEtaFor] = useState(null); const [etaDate, setEtaDate] = useState("");

    // Send/Email State
    const [sendFor, setSendFor] = useState(null);
    const [sendEmailAddr, setSendEmailAddr] = useState("");
    const [sending, setSending] = useState(false);

    const load = async () => {
        try { setData(await listPOs({ q, status, projectNumber, grnStatus, page, size, createdAtDirection })); }
        catch { toast.error("Failed to load POs"); }
    };

    useEffect(() => {
        const nextParams = new URLSearchParams();
        if (page > 0) nextParams.set("page", String(page + 1));
        if (q.trim()) nextParams.set("q", q.trim());
        if (status) nextParams.set("status", status);
        if (projectNumber.trim()) nextParams.set("projectNumber", projectNumber.trim());
        if (grnStatus) nextParams.set("grnStatus", grnStatus);
        setSearchParams(nextParams, { replace: true });
    }, [page, q, status, projectNumber, grnStatus, setSearchParams]);

    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { load(); }, [page, status, q, projectNumber, grnStatus, createdAtDirection]);

    const getListReturnPath = () => {
        const params = new URLSearchParams();
        if (page > 0) params.set("page", String(page + 1));
        if (q.trim()) params.set("q", q.trim());
        if (status) params.set("status", status);
        if (projectNumber.trim()) params.set("projectNumber", projectNumber.trim());
        if (grnStatus) params.set("grnStatus", grnStatus);
        const query = params.toString();
        return query ? `/pos?${query}` : "/pos";
    };

    const openSendModal = async (po) => {
        setSendFor(po.id);
        setSendEmailAddr("");
        try {
            if (po.supplierId) {
                const sup = await getSupplier(po.supplierId);
                if (sup && sup.email) setSendEmailAddr(sup.email);
            }
        } catch {
            // ignore if supplier fetch fails
        }
    };

    const confirmSend = async () => {
        if (!sendFor) return;
        setSending(true);
        try {
            await markSent(sendFor, sendEmailAddr);
            toast.success("Marked as sent & email dispatched");
            setSendFor(null);
            load();
        } catch (e) {
            toast.error("Failed to send PO");
        } finally {
            setSending(false);
        }
    };

    const openEta = (id) => { setEtaFor(id); setEtaDate(""); };
    const saveEta = async () => { await setEta(etaFor, etaDate); setEtaFor(null); toast.success("ETA updated"); load(); };

    const approvalBadge = (approvalStatus) => {
        const color = approvalStatus === 'APPROVED' ? 'success'
            : approvalStatus === 'PENDING_APPROVAL' ? 'warning'
            : approvalStatus === 'REJECTED' ? 'danger' : 'secondary';
        return (
            <Badge bg={color} text={color === 'warning' ? 'dark' : 'white'}>
                {approvalStatus || 'DRAFT'}
            </Badge>
        );
    };

    return (
        <Container fluid className="purchase-order-list-page operational-workspace py-4">
            <div className="purchase-order-list-surface operational-workspace-surface bg-white shadow rounded p-4">
                <div className="purchase-order-list-header mb-3">
                    <div className="d-flex align-items-center">
                        <button type="button" className="btn btn-light me-3" onClick={() => navigate(-1)}><ArrowLeft size={18} /></button>
                        <h2 className="mb-0" style={{ fontSize: "1.5rem" }}>Purchase Orders</h2>
                    </div>
                    <div className="purchase-order-list-filters">
                        <SafeSelect aria-label="Filter by PO status" value={status} onChange={e => { setStatus(e.target.value); setPage(0); }}>
                            <option value="">All PO Statuses</option>
                            <option value="CREATED">CREATED</option>
                            <option value="SENT_TO_SUPPLIER">SENT_TO_SUPPLIER</option>
                            <option value="PARTIALLY_RECEIVED">PARTIALLY_RECEIVED</option>
                            <option value="FULLY_RECEIVED">FULLY_RECEIVED</option>
                            <option value="CONFIRMED">CONFIRMED</option>
                            <option value="CANCELLED">CANCELLED</option>
                        </SafeSelect>
                        <SafeSelect aria-label="Filter by GRN status" value={grnStatus} onChange={e => { setGrnStatus(e.target.value); setPage(0); }}>
                            <option value="">All GRN Statuses</option>
                            <option value="NOT_RECEIVED">No GRN</option>
                            <option value="PARTIALLY_RECEIVED">Partial GRN</option>
                            <option value="FULLY_RECEIVED">Full GRN</option>
                        </SafeSelect>
                        <Form.Control
                            placeholder="Project number / MJN"
                            value={projectNumber}
                            onChange={e => { setProjectNumber(e.target.value); setPage(0); }}
                            aria-label="Filter by project number"
                        />
                        <Form.Control aria-label="Search purchase orders" placeholder="Search PO# / Supplier" value={q} onChange={e => { setQ(e.target.value); setPage(0); }} />
                        <Button variant="outline-secondary" onClick={() => { setPage(0); load(); }}>Search</Button>
                    </div>
                </div>

                <div className="purchase-order-table-scroll" role="region" aria-label="Purchase orders table" tabIndex="0">
                <Table hover className="purchase-order-table mb-0">
                    <thead>
                        <tr>
                            <th>PO No</th>
                            <th>Supplier</th>
                            <th>For</th>
                            <th>Items</th>
                            <th>PO Status</th>
                            <th>GRN</th>
                            <th>Approval</th>
                            <th className="text-end">Grand Total</th>
                            <th>ETA</th>
                            <th aria-sort={createdAtDirection === "asc" ? "ascending" : "descending"}>
                                <Button
                                    variant="link"
                                    className="p-0 text-dark text-decoration-none fw-semibold"
                                    onClick={() => { setCreatedAtDirection((direction) => direction === "desc" ? "asc" : "desc"); setPage(0); }}
                                    aria-label={`Sort by Created At ${createdAtDirection === "desc" ? "ascending" : "descending"}`}
                                    title="Sort by creation timestamp"
                                >
                                    Created At <span aria-hidden="true">{createdAtDirection === "asc" ? "▲" : "▼"}</span>
                                    <small className="d-block text-muted fw-normal">Sri Lanka time</small>
                                </Button>
                            </th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {(data.content || []).map(po => {
                            const purchaseForSources = getPurchaseForSources(po);
                            const grnProgress = getGrnProgress(po);
                            return (
                                <tr key={po.id}>
                                    <td>{po.poNumber}</td>
                                    <td>{po.supplierNameSnapshot || po.supplierName}</td>
                                    <td>
                                        {purchaseForSources.length > 0 ? (
                                            <>
                                                {purchaseForSources.map((source, index) => (
                                                    <Badge bg="success" className="me-1 mb-1" key={`${formatSourceRef(source)}-${index}`}>
                                                        {source.jobNumber ? source.jobNumber : formatSourceRef(source)}
                                                    </Badge>
                                                ))}
                                            </>
                                        ) : (
                                            <Badge bg="secondary">Main Store</Badge>
                                        )}
                                    </td>
                                    <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {(po.items || []).map(i => `${i.productNameSnapshot || i.productName} x${formatQty(orderedQty(i))}`).slice(0, 2).join(", ")}{(po.items?.length > 2) ? "…" : ""}
                                    </td>
                                    <td>
                                        <Badge bg={
                                            po.status === "FULLY_RECEIVED" ? "success" :
                                                po.status === "PARTIALLY_RECEIVED" ? "info" :
                                                    po.status === "SENT_TO_SUPPLIER" ? "primary" :
                                                        po.status === "CANCELLED" ? "danger" : "secondary"
                                        }>{po.status}</Badge>
                                    </td>
                                    <td><Badge bg={grnProgress.variant}>{grnProgress.label}</Badge></td>
                                    <td>{approvalBadge(po.approvalStatus)}</td>
                                    <td className="text-end">
                                        {po.grandTotal ? po.grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '-'}
                                    </td>
                                    <td>{po.etaDate || "-"}</td>
                                    <td className="purchase-order-created-at">{formatPoCreatedAt(po.createdAt)}</td>
                                    <td><div className="purchase-order-actions">
                                        <Button
                                            size="sm"
                                            variant="info"
                                            onClick={() => navigate(`/pos/${po.id}`, { state: { from: getListReturnPath() } })}
                                        >
                                            View
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline-primary"
                                            onClick={() => openSendModal(po)}
                                            disabled={po.approvalStatus !== 'APPROVED'}
                                            title={po.approvalStatus !== 'APPROVED' ? "Approve PO first" : ""}
                                        >
                                            Mark Sent
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline-secondary"
                                            onClick={() => openEta(po.id)}
                                            disabled={po.approvalStatus !== 'APPROVED'}
                                            title={po.approvalStatus !== 'APPROVED' ? "Approve PO first" : ""}
                                        >
                                            Set ETA
                                        </Button>
                                        <Button
                                            size="sm"
                                            onClick={() => onOpenGRN?.(po.id)}
                                            disabled={po.approvalStatus !== 'APPROVED' || po.status === 'FULLY_RECEIVED'}
                                            title={po.approvalStatus !== 'APPROVED' ? "Approve PO first" : po.status === 'FULLY_RECEIVED' ? "Already fully received" : ""}
                                        >
                                            Receive (GRN)
                                        </Button>
                                    </div></td>
                                </tr>
                            );
                        })}
                    </tbody>
                </Table>
                </div>

                <div className="purchase-order-pager d-flex justify-content-between align-items-center mt-3">
                    <div>Page {page + 1} / {Math.max(1, data.totalPages || 1)}</div>
                    <div className="d-flex gap-2">
                        <Button disabled={page === 0} onClick={() => setPage(p => p - 1)} variant="outline-secondary">Prev</Button>
                        <Button disabled={page + 1 >= (data.totalPages || 1)} onClick={() => setPage(p => p + 1)} variant="outline-secondary">Next</Button>
                    </div>
                </div>
            </div>

            {/* ETA Modal */}
            <Modal show={!!etaFor} onHide={() => setEtaFor(null)}>
                <Modal.Header closeButton><Modal.Title>Set ETA</Modal.Title></Modal.Header>
                <Modal.Body>
                    <SafeDatePicker name="etaDate" value={etaDate} onChange={e => setEtaDate(e.target.value)} />
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setEtaFor(null)}>Cancel</Button>
                    <Button onClick={saveEta}>Save</Button>
                </Modal.Footer>
            </Modal>

            {/* SEND MODAL */}
            <Modal show={!!sendFor} onHide={() => setSendFor(null)}>
                <Modal.Header closeButton><Modal.Title>Send to Supplier</Modal.Title></Modal.Header>
                <Modal.Body>
                    <Form.Group className="mb-3">
                        <Form.Label>Supplier Email</Form.Label>
                        <Form.Control
                            type="email"
                            value={sendEmailAddr}
                            onChange={e => setSendEmailAddr(e.target.value)}
                            placeholder="Enter email to notify supplier"
                        />
                        <Form.Text className="text-muted">
                            Leave empty to mark as sent without sending email.
                        </Form.Text>
                    </Form.Group>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setSendFor(null)}>Cancel</Button>
                    <Button variant="primary" onClick={confirmSend} disabled={sending}>
                        {sending ? "Sending..." : "Confirm & Send"}
                    </Button>
                </Modal.Footer>
            </Modal>

            <ToastContainer position="top-right" autoClose={2500} hideProgressBar newestOnTop />
        </Container>
    );
}
