import { ArrowLeft, Paperclip, RotateCcw, Upload } from 'lucide-react';
import React, { useEffect, useState, useMemo, useRef } from "react";
import { Container, Row, Col, Button, Table, Badge, Modal, Form } from "react-bootstrap";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { toast, ToastContainer } from "react-toastify";
import { useAuth } from "../../context/AuthContext";
import api from "../../api/api";
import "react-toastify/dist/ReactToastify.css";
import SafeSelect from '../ReusableComponents/SafeSelect';
import { getPurchaseForSources, formatSourceRef, orderedQty, receivedQty, allocationQty, formatQty, getDisplayPOItems } from "./poDisplay";
import { formatPoCreatedAt } from "./poDateTime";
import "./PurchaseOrderDetails.css";

/* ========== API HELPERS ========== */
const getPO = async (id) => (await api.get(`/pos/${id}`)).data;
const listGRNsForPO = async (po) => {
    if (!po?.id && !po?.poNumber) return [];
    const q = po.poNumber || po.id;
    const page = (await api.get(`/grns`, {
        params: { q, page: 0, size: 1000, sort: "createdAt,desc" }
    })).data;
    return (page?.content || []).filter(grn =>
        (po.id && grn.poId === po.id) || (po.poNumber && grn.poNumber === po.poNumber)
    );
};
const listEmployeesAPI = async () => (await api.get(`/employee/all`)).data ?? [];
const submitApprovalAPI = async (id, payload) => (await api.post(`/pos/${id}/submit-approval`, payload)).data;
const approveAPI = async (id, payload) => (await api.post(`/pos/${id}/approve`, payload)).data;
const rejectAPI = async (id, payload) => (await api.post(`/pos/${id}/reject`, payload)).data;
const revertToDraftAPI = async (id, payload) => {
    try {
        return (await api.post(`/pos/${id}/revert-to-draft`, payload)).data;
    } catch (e) {
        if (e?.response?.status === 405) {
            return (await api.patch(`/pos/${id}/revert-to-draft`, payload)).data;
        }
        throw e;
    }
};
const listSavedAddressesAPI = async () => (await api.get(`/addresses`)).data;
const createSavedAddressAPI = async (payload) => (await api.post(`/addresses`, payload)).data;
const updatePOAddressAPI = async (id, payload) => (await api.patch(`/pos/${id}/address`, payload)).data;
const updateFinancialsAPI = async (id, payload) => (await api.patch(`/pos/${id}/financials`, payload)).data;
const uploadQuotationAttachmentsAPI = async (id, files) => {
    const formData = new FormData();
    files.forEach(file => formData.append("files", file, file.name));
    return (await api.post(`/pos/${id}/quotation-attachments`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
    })).data;
};
const remainingQty = (item) => Math.max(0, orderedQty(item) - receivedQty(item));
const itemGrnStatus = (item) => {
    const ordered = orderedQty(item);
    const received = receivedQty(item);
    if (ordered > 0 && received >= ordered) return { label: "Full GRN", variant: "success" };
    if (received > 0) return { label: "Partial GRN", variant: "info" };
    return { label: "No GRN", variant: "secondary" };
};
const sameCleanValue = (left, right) => String(left || "").trim() === String(right || "").trim();
const poItemMatchesGrnItem = (poItem, grnItem) => {
    if (!poItem || !grnItem) return false;
    if (poItem.poLineId && grnItem.poLineId) {
        return sameCleanValue(poItem.poLineId, grnItem.poLineId);
    }
    if (poItem.poLineId || grnItem.poLineId) return false;
    if (poItem.pendingLineKey && grnItem.pendingLineKey) {
        return sameCleanValue(poItem.pendingLineKey, grnItem.pendingLineKey);
    }
    if (!sameCleanValue(poItem.productId, grnItem.productId)) return false;
    const traceFields = ["itemRequestId", "projectId", "jobNumber", "inquiryNumber"];
    const compared = traceFields.filter(field => poItem[field] || grnItem[field]);
    return compared.length === 0 || compared.every(field => sameCleanValue(poItem[field], grnItem[field]));
};
const grnReceiptsForItem = (item, grns) => (grns || [])
    .flatMap(grn => (grn.items || [])
        .filter(grnItem => poItemMatchesGrnItem(item, grnItem))
        .map(grnItem => ({
            grnNumber: grn.grnNumber || grn.id,
            receivedQty: receivedQty(grnItem),
            createdAt: grn.createdAt,
            supplierInvoiceNo: grn.supplierInvoiceNo,
            status: grn.status,
            receivedComponentAllocations: grnItem.receivedComponentAllocations || []
        })))
    .filter(receipt => receipt.receivedQty > 0);

export default function PurchaseOrderDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const { employeeId, role } = useAuth();
    const backToListPath = location.state?.from || "/pos";

    const [po, setPo] = useState(null);
    const [poGrns, setPoGrns] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);
    const quotationInputRef = useRef(null);
    const [uploadingQuotations, setUploadingQuotations] = useState(false);

    // Modals
    const [showSubmitModal, setShowSubmitModal] = useState(false);
    const [approvalComment, setApprovalComment] = useState("");
    const [showApproveModal, setShowApproveModal] = useState(false);
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [showRevertModal, setShowRevertModal] = useState(false);
    const [selectedAdminEdit, setSelectedAdminEdit] = useState(null);
    const [revertReason, setRevertReason] = useState("");

    // Loading states for async actions
    const [submitting, setSubmitting] = useState(false);
    const [approving, setApproving] = useState(false);
    const [rejecting, setRejecting] = useState(false);
    const [reverting, setReverting] = useState(false);

    // Address Modal
    const [showAddressModal, setShowAddressModal] = useState(false);
    const [savedAddresses, setSavedAddresses] = useState([]);
    const [addressForm, setAddressForm] = useState({ name: "", line1: "", line2: "", city: "", state: "", postalCode: "", country: "Sri Lanka" });
    const [useSavedAddressId, setUseSavedAddressId] = useState("");

    // Financials Modal
    const [showFinancialsModal, setShowFinancialsModal] = useState(false);
    const [financialsForm, setFinancialsForm] = useState({ discountAmount: '', deliveryCharge: '', vatRate: '', otherTaxRate: '' });

    const loadData = async () => {
        try {
            setLoading(true);
            const [poData, empData, addrData] = await Promise.all([getPO(id), listEmployeesAPI(), listSavedAddressesAPI()]);
            setPo(poData);
            setEmployees(empData);
            setSavedAddresses(addrData || []);
            try {
                setPoGrns(await listGRNsForPO(poData));
            } catch (grnError) {
                setPoGrns([]);
                console.error("Failed to load GRNs for Purchase Order", grnError);
                toast.warn("Purchase Order loaded, but GRN receipt history could not be loaded");
            }
        } catch (e) {
            toast.error("Failed to load Purchase Order details");
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (id) loadData();
        // eslint-disable-next-line
    }, [id]);

    useEffect(() => {
        if (!po) return;
        const labelScrollers = () => document.querySelectorAll('.table-responsive').forEach((scroller) => {
            scroller.tabIndex = 0;
            scroller.setAttribute('aria-label', 'Purchase order detail table');
        });
        labelScrollers();
        const observer = new MutationObserver(labelScrollers);
        observer.observe(document.body, { childList: true, subtree: true });
        return () => observer.disconnect();
    }, [po]);

    const isApprover = useMemo(() => {
        if (!po || !po.approverIds) return false;
        return po.approverIds.includes(employeeId);
    }, [po, employeeId]);

    const myApprovalStatus = useMemo(() => {
        if (!po || !po.approvals) return "PENDING";
        const rec = po.approvals.find(r => r.approverId === employeeId && r.status !== 'PENDING');
        return rec ? rec.status : "PENDING";
    }, [po, employeeId]);

    /* ========== ACTIONS ========== */
    const handleSubmitForApproval = async () => {
        setShowSubmitModal(false);
        setSubmitting(true);
        try {
            const updated = await submitApprovalAPI(id, { manualPolicy: "ANY" });
            setPo(updated);
            toast.success("Submitted for approval");
        } catch (e) {
            toast.error(e.response?.data?.message || "Failed to submit");
        } finally {
            setSubmitting(false);
        }
    };

    const handleApprove = async () => {
        const comment = approvalComment;
        setShowApproveModal(false);
        setApproving(true);
        try {
            const updated = await approveAPI(id, { comment });
            setPo(updated);
            setApprovalComment("");
            toast.success("Approved successfully");
        } catch (e) {
            toast.error(e.response?.data?.message || "Failed to approve");
        } finally {
            setApproving(false);
        }
    };

    const handleReject = async () => {
        const comment = approvalComment;
        setShowRejectModal(false);
        setRejecting(true);
        try {
            const updated = await rejectAPI(id, { comment });
            setPo(updated);
            setApprovalComment("");
            toast.success("Rejected PO");
        } catch (e) {
            toast.error(e.response?.data?.message || "Failed to reject");
        } finally {
            setRejecting(false);
        }
    };

    const handleRevertToDraft = async () => {
        const reason = revertReason.trim();
        if (!reason) {
            toast.warn("Enter a reason before reverting the PO");
            return;
        }

        setShowRevertModal(false);
        setReverting(true);
        try {
            const updated = await revertToDraftAPI(id, { reason });
            setPo(updated);
            setRevertReason("");
            toast.success("PO sent back to edit stage");
        } catch (e) {
            if (e?.response?.status === 405) {
                toast.error("Revert endpoint is not loaded on the backend. Restart the backend and try again.");
            } else {
                toast.error(e.response?.data?.message || "Failed to revert PO");
            }
        } finally {
            setReverting(false);
        }
    };

    const handleUpdateFinancials = async () => {
        try {
            const discountAmount = financialsForm.discountAmount !== '' ? parseFloat(financialsForm.discountAmount) : 0;
            const deliveryCharge = financialsForm.deliveryCharge !== '' ? parseFloat(financialsForm.deliveryCharge) : 0;
            if (discountAmount > (po.subTotal || 0)) {
                toast.warn("Seller discount cannot exceed subtotal");
                return;
            }
            const taxableBase = Math.max(0, (po.subTotal || 0) - discountAmount) + deliveryCharge;
            const vatAmount = financialsForm.vatRate !== '' ? taxableBase * (parseFloat(financialsForm.vatRate) / 100) : 0;
            const otherTaxAmount = financialsForm.otherTaxRate !== '' ? taxableBase * (parseFloat(financialsForm.otherTaxRate) / 100) : 0;
            
            const payload = {
                discountAmount: discountAmount > 0 ? discountAmount : null,
                deliveryCharge: deliveryCharge > 0 ? deliveryCharge : null,
                vatAmount: vatAmount > 0 ? vatAmount : null,
                otherTaxAmount: otherTaxAmount > 0 ? otherTaxAmount : null,
            };
            const updated = await updateFinancialsAPI(id, payload);
            setShowFinancialsModal(false);
            setPo(updated);
            toast.success("Totals updated");
        } catch (e) {
            toast.error(e.response?.data?.message || "Failed to update totals");
        }
    };

    const handleQuotationFilesPicked = async (event) => {
        const files = Array.from(event.target.files || []);
        if (files.length === 0) return;

        setUploadingQuotations(true);
        try {
            const updated = await uploadQuotationAttachmentsAPI(id, files);
            setPo(updated);
            toast.success(files.length === 1 ? "Quotation uploaded" : "Quotations uploaded");
        } catch (e) {
            toast.error(e.response?.data?.message || "Failed to upload quotation files");
        } finally {
            setUploadingQuotations(false);
            if (quotationInputRef.current) quotationInputRef.current.value = "";
        }
    };

    const handleUpdateAddress = async () => {
        try {
            let addrToSave = { ...addressForm };
            if (useSavedAddressId) {
                const found = savedAddresses.find(a => a.id === useSavedAddressId);
                if (found) addrToSave = { ...found.address, name: found.name };
            }
            const cleanAddr = {
                line1: addrToSave.line1,
                line2: addrToSave.line2,
                city: addrToSave.city,
                state: addrToSave.state,
                postalCode: addrToSave.postalCode,
                country: addrToSave.country
            };
            const updated = await updatePOAddressAPI(id, cleanAddr);
            if (!useSavedAddressId && addrToSave.saveToBook) {
                await createSavedAddressAPI({ name: addrToSave.name, address: cleanAddr });
                const refreshList = await listSavedAddressesAPI();
                setSavedAddresses(refreshList);
            }
            setPo(updated);
            setShowAddressModal(false);
            toast.success("Shipping address updated");
        } catch (e) {
            console.error(e);
            toast.error("Failed to update address");
        }
    };

    if (loading) return <Container className="pt-4 text-center">Loading...</Container>;
    if (!po) return <Container className="pt-4 text-center">Purchase Order not found</Container>;

    const { approvalStatus, approverIds = [], approvals = [] } = po;
    const quotationAttachments = po.quotationAttachments || [];
    const revisionHistory = po.revisionHistory || [];
    const adminEditHistory = po.adminEditHistory || [];
    const employeeByIdOrUsername = new Map();
    employees.forEach(emp => {
        if (emp?.id) employeeByIdOrUsername.set(emp.id, emp);
        if (emp?.username) employeeByIdOrUsername.set(emp.username, emp);
    });
    const formatEmployee = (idOrName, fallbackName) => {
        const candidate = idOrName ? employeeByIdOrUsername.get(idOrName) : null;
        if (candidate) {
            const fullName = [candidate.firstName, candidate.lastName].filter(Boolean).join(" ").trim();
            return fullName && candidate.username ? `${fullName} (${candidate.username})` : fullName || candidate.username || candidate.id;
        }
        if (fallbackName && fallbackName !== idOrName) return fallbackName;
        return idOrName || "-";
    };
    const finalApprovalRecord = approvals.slice().reverse().find(r => r.status === 'APPROVED');
    const isCreatedPO = po.status === 'CREATED' || po.status === 'DRAFT';
    const isDraft = isCreatedPO && (!approvalStatus || approvalStatus === 'DRAFT' || approvalStatus === 'REJECTED');
    const hasUnreceivedLines = (po.items || []).some(item => receivedQty(item) <= 0);
    const isAdmin = ["ADMIN", "SUPER_ADMIN"].includes(String(role || "").toUpperCase());
    const canAdminEditUnreceivedLines = isAdmin && !isDraft && hasUnreceivedLines;
    const purchaseForSources = getPurchaseForSources(po);
    const canPrintPO = ["APPROVED", "FINALIZED"].includes(String(approvalStatus || "").toUpperCase());
    const currentAcceptedById = po.approvedById || finalApprovalRecord?.approverId;
    const canRevertToDraft = String(approvalStatus || "").toUpperCase() === "APPROVED"
        && currentAcceptedById
        && employeeId
        && currentAcceptedById === employeeId;
    const versionHistoryRows = [
        ...revisionHistory.map(record => ({
            key: `revision-${record.approvalVersion}-${record.revertedAt || record.reason}`,
            version: record.approvalVersion,
            acceptedBy: formatEmployee(record.acceptedById, record.acceptedByName),
            acceptedAt: record.acceptedAt,
            revertedBy: formatEmployee(record.revertedById, record.revertedByName),
            revertedAt: record.revertedAt,
            reason: record.reason || "-"
        })),
        ...(String(approvalStatus || "").toUpperCase() === "APPROVED" ? [{
            key: `current-${po.approvalVersion || 1}`,
            version: po.approvalVersion || 1,
            acceptedBy: formatEmployee(currentAcceptedById, po.approvedByName || finalApprovalRecord?.approverName),
            acceptedAt: po.approvedAt || finalApprovalRecord?.timestamp,
            revertedBy: "-",
            revertedAt: null,
            reason: "Current approved version"
        }] : [])
    ].sort((a, b) => {
        const dateA = new Date(b.revertedAt || b.acceptedAt || 0).getTime();
        const dateB = new Date(a.revertedAt || a.acceptedAt || 0).getTime();
        return dateA - dateB;
    });
    const money = (value) => Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });
    const totalOrderedQty = (po.items || []).reduce((sum, item) => sum + orderedQty(item), 0);
    const totalReceivedQty = (po.items || []).reduce((sum, item) => sum + receivedQty(item), 0);
    const totalBalanceQty = Math.max(0, totalOrderedQty - totalReceivedQty);
    const displayItems = getDisplayPOItems(po.items || []);
    const legacyUnallocatedReceipts = poGrns.flatMap(grn => (grn.items || [])
        .filter(item => receivedQty(item) > 0 && !item.poLineId)
        .map(item => ({
            grnNumber: grn.grnNumber || grn.id,
            productName: item.productNameSnapshot || item.sku || item.productId,
            quantity: receivedQty(item)
        })));
    const snapshotItemByProduct = (snapshot) => new Map((snapshot?.items || []).map(item => [item.productId, item]));
    const adminEditChanged = (edit, productId, field) => {
        const beforeItem = snapshotItemByProduct(edit?.beforeSnapshot).get(productId);
        const afterItem = snapshotItemByProduct(edit?.afterSnapshot).get(productId);
        if (!beforeItem || !afterItem) return true;
        return String(beforeItem[field] ?? "") !== String(afterItem[field] ?? "");
    };
    const renderSnapshotItems = (snapshot, edit, side) => (
        <Table responsive bordered size="sm" className="mb-0">
            <thead className="bg-light">
                <tr>
                    <th>Product</th>
                    <th>SKU</th>
                    <th className="text-end">Qty</th>
                    <th className="text-end">Unit Price</th>
                    <th className="text-end">Received</th>
                    <th>Note</th>
                </tr>
            </thead>
            <tbody>
                {(snapshot?.items || []).map(item => {
                    const changedClass = (field) => adminEditChanged(edit, item.productId, field) ? "table-warning" : "";
                    return (
                        <tr key={`${side}-${item.productId}`}>
                            <td className={changedClass("productNameSnapshot")}>{item.productNameSnapshot || item.productId}</td>
                            <td className={changedClass("sku")}>{item.sku || "-"}</td>
                            <td className={`text-end ${changedClass("orderedQty")}`}>{formatQty(orderedQty(item))}</td>
                            <td className={`text-end ${changedClass("unitPrice")}`}>{item.unitPrice != null ? money(item.unitPrice) : "-"}</td>
                            <td className="text-end">{formatQty(receivedQty(item))}</td>
                            <td className={changedClass("note")}>{item.note || "-"}</td>
                        </tr>
                    );
                })}
                {(snapshot?.items || []).length === 0 && (
                    <tr><td colSpan="6" className="text-center text-muted">No items</td></tr>
                )}
            </tbody>
        </Table>
    );
    const renderSnapshotMeta = (snapshot) => (
        <Table size="sm" borderless responsive className="mb-3">
            <tbody>
                <tr><td className="text-muted">Supplier</td><td>{snapshot?.supplierNameSnapshot || snapshot?.supplierId || "-"}</td></tr>
                <tr><td className="text-muted">Quotation</td><td>{snapshot?.quotationRef || "-"}</td></tr>
                <tr><td className="text-muted">ETA</td><td>{snapshot?.etaDate || "-"}</td></tr>
                <tr><td className="text-muted">PO Note</td><td style={{ whiteSpace: "pre-wrap" }}>{snapshot?.note || "-"}</td></tr>
                <tr><td className="text-muted">Subtotal</td><td>{money(snapshot?.subTotal)}</td></tr>
                <tr><td className="text-muted">Discount</td><td>{money(snapshot?.discountAmount)}</td></tr>
                <tr><td className="text-muted">Delivery</td><td>{money(snapshot?.deliveryCharge)}</td></tr>
                <tr><td className="text-muted">VAT</td><td>{money(snapshot?.vatAmount)}</td></tr>
                <tr><td className="text-muted">Other Tax</td><td>{money(snapshot?.otherTaxAmount)}</td></tr>
                <tr><td className="text-muted">Grand Total</td><td className="fw-semibold">{money(snapshot?.grandTotal)}</td></tr>
            </tbody>
        </Table>
    );

    return (
        <Container fluid className="purchase-order-details-page operational-workspace">
            <section className="purchase-order-details-workspace operational-workspace-surface" aria-labelledby="purchase-order-details-heading">
            <header className="purchase-order-details-header">
                <div className="d-flex gap-2 align-items-center">
                    <button type="button" className="btn btn-light me-1" onClick={() => navigate(-1)} aria-label="Go back"><ArrowLeft size={18} aria-hidden="true" /></button>
                    <Button variant="outline-secondary" onClick={() => navigate(backToListPath)}>&larr; Back to List</Button>
                    <Button
                        variant="info"
                        onClick={() => navigate(`/pos/${id}/print`)}
                        disabled={!canPrintPO}
                        title={!canPrintPO ? "Approve this Purchase Order before printing" : ""}
                    >
                        Print View
                    </Button>
                </div>
                <div className="purchase-order-details-actions">
                    {isDraft && (
                        <>
                            <Button variant="outline-primary" onClick={() => navigate(`/pos/${id}/edit`)}>
                                Edit PO
                            </Button>
                            <Button variant="outline-secondary" onClick={() => {
                                const taxableBase = Math.max(0, (po.subTotal || 0) - (po.discountAmount || 0)) + (po.deliveryCharge || 0);
                                const currentVatRate = taxableBase > 0 && po.vatAmount > 0 ? (po.vatAmount / taxableBase * 100).toFixed(2) : '';
                                const currentOtherTaxRate = taxableBase > 0 && po.otherTaxAmount > 0 ? (po.otherTaxAmount / taxableBase * 100).toFixed(2) : '';
                                setFinancialsForm({
                                    discountAmount: po.discountAmount ?? '',
                                    deliveryCharge: po.deliveryCharge ?? '',
                                    vatRate: currentVatRate,
                                    otherTaxRate: currentOtherTaxRate
                                });
                                setShowFinancialsModal(true);
                            }}>Edit Totals</Button>
                            <Button
                                variant="primary"
                                disabled={submitting}
                                onClick={() => setShowSubmitModal(true)}
                            >
                                {submitting
                                    ? <><span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Submitting&hellip;</>
                                    : 'Submit for Approval'}
                            </Button>
                        </>
                    )}
                    {canAdminEditUnreceivedLines && (
                        <Button
                            variant="outline-primary"
                            onClick={() => navigate(`/pos/${id}/edit`)}
                            title="Only PO lines without GRNs can be changed"
                        >
                            Edit Unreceived Items
                        </Button>
                    )}
                    {approvalStatus === 'PENDING_APPROVAL' && isApprover && myApprovalStatus === 'PENDING' && (
                        <div className="d-flex gap-2">
                            <Button
                                variant="success"
                                disabled={approving || rejecting}
                                onClick={() => setShowApproveModal(true)}
                            >
                                {approving
                                    ? <><span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Approving&hellip;</>
                                    : 'Approve'}
                            </Button>
                            <Button
                                variant="danger"
                                disabled={approving || rejecting}
                                onClick={() => setShowRejectModal(true)}
                            >
                                {rejecting
                                    ? <><span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Rejecting&hellip;</>
                                    : 'Reject'}
                            </Button>
                        </div>
                    )}
                    {canRevertToDraft && (
                        <Button
                            variant="outline-warning"
                            className="d-inline-flex align-items-center gap-1"
                            disabled={reverting}
                            onClick={() => setShowRevertModal(true)}
                        >
                            {reverting
                                ? <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                                : <RotateCcw size={16} />}
                            {reverting ? 'Reverting...' : 'Revert to Edit'}
                        </Button>
                    )}
                </div>
            </header>

            <Row className="purchase-order-details-content g-3">
                <Col md={8}>
                    <div className="purchase-order-details-primary bg-white shadow rounded p-4 mb-4">
                        <div className="d-flex justify-content-between align-items-start mb-4">
                            <div>
                                <h1 id="purchase-order-details-heading" className="mb-1">Purchase Order: {po.poNumber}</h1>
                                <div className="text-muted">Supplier: <strong>{po.supplierNameSnapshot}</strong></div>
                                <div className="text-muted">Quotation No: <strong>{po.quotationRef || "-"}</strong></div>
                                <div className="text-muted" aria-label="Purchase order creation timestamp">Created At: <strong>{formatPoCreatedAt(po.createdAt)}</strong> <span className="small">(Sri Lanka time)</span></div>
                                <div className="mt-2">
                                    {purchaseForSources.length > 0 ? (
                                        <>
                                            {purchaseForSources.map((source, index) => (
                                                <Badge bg="success" className="me-2 mb-1" key={`${formatSourceRef(source)}-${index}`}>
                                                    {source.jobNumber ? `MJN: ${source.jobNumber}` : formatSourceRef(source)}
                                                </Badge>
                                            ))}
                                        </>
                                    ) : (
                                        <Badge bg="secondary">For Main Store</Badge>
                                    )}
                                </div>
                            </div>
                            <div className="text-end">
                                {isDraft && (
                                    <>
                                        <Button size="sm" variant="outline-primary" className="mb-2" onClick={() => setShowAddressModal(true)}>
                                            Edit Shipping Address
                                        </Button>
                                        <br />
                                    </>
                                )}
                                <Badge bg={
                                    po.status === 'FULLY_RECEIVED' ? 'success' :
                                        po.status === 'PARTIALLY_RECEIVED' ? 'info' :
                                            po.status === 'SENT_TO_SUPPLIER' ? 'primary' : 'secondary'
                                } className="fs-6 me-2">{po.status}</Badge>
                                <Badge bg={
                                    approvalStatus === 'APPROVED' ? 'success' :
                                        approvalStatus === 'PENDING_APPROVAL' ? 'warning' :
                                            approvalStatus === 'REJECTED' ? 'danger' : 'secondary'
                                } className="fs-6">
                                    {approvalStatus || 'DRAFT'}
                                </Badge>
                            </div>
                        </div>

                        <div className="d-flex flex-wrap gap-2 mb-3">
                            <Badge bg={totalReceivedQty >= totalOrderedQty && totalOrderedQty > 0 ? "success" : totalReceivedQty > 0 ? "info" : "secondary"}>
                                Received {formatQty(totalReceivedQty)} / {formatQty(totalOrderedQty)}
                            </Badge>
                            <Badge bg={totalBalanceQty > 0 ? "warning" : "success"} text={totalBalanceQty > 0 ? "dark" : "white"}>
                                Balance {formatQty(totalBalanceQty)}
                            </Badge>
                            <Badge bg="light" text="dark">
                                GRNs {poGrns.length}
                            </Badge>
                        </div>

                        {legacyUnallocatedReceipts.length > 0 && (
                            <div className="alert alert-warning py-2" role="alert">
                                <div className="fw-semibold">Legacy GRN receipts need line allocation</div>
                                <div className="small">
                                    These receipts predate exact PO-line tracking and are not guessed against duplicate products: {legacyUnallocatedReceipts.map(receipt => `${receipt.grnNumber} · ${receipt.productName} · ${receipt.quantity}`).join("; ")}.
                                </div>
                            </div>
                        )}

                        <div className="purchase-order-details-table-scroll" tabIndex="0" aria-label="Purchase order line items"><Table hover bordered className="purchase-order-details-table">
                            <thead className="bg-light">
                                <tr>
                                    <th>Product</th>
                                    <th>SKU</th>
                                    <th>Unit</th>
                                    <th className="text-end">Ordered</th>
                                    <th className="text-end">Received</th>
                                    <th className="text-end">Balance</th>
                                    <th>GRN Status</th>
                                    <th className="text-end">Unit Price</th>
                                    <th className="text-end">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {displayItems.map((displayRow) => {
                                    const item = displayRow.item;
                                    const qty = orderedQty(item);
                                    const price = item.unitPrice || 0;
                                    const total = displayRow.amount;
                                    const status = itemGrnStatus(item);
                                    const receipts = displayRow.items.flatMap(sourceItem => grnReceiptsForItem(sourceItem, poGrns));
                                    return (
                                        <React.Fragment key={displayRow.key}>
                                            <tr>
                                                <td>
                                                    <div>{item.productNameSnapshot}</div>
                                                    {item.baseUnitPrice != null && (item.discountPercent != null || item.discountAmount != null) && (
                                                        <div className="small text-success">List {Number(item.baseUnitPrice).toFixed(2)} · {item.discountAmount != null ? `${Number(item.discountAmount).toFixed(2)} fixed line discount` : `${Number(item.discountPercent).toFixed(2)}% line discount`}</div>
                                                    )}
                                                    {(item.projectId || item.jobNumber || item.inquiryNumber) && (
                                                        <div className="small text-muted">
                                                            {item.itemRequestNumber ? `IR: ${item.itemRequestNumber} / ` : ""}MIN: {item.inquiryNumber || item.projectId || "-"}{item.jobNumber ? ` / MJN: ${item.jobNumber}` : ""}
                                                        </div>
                                                    )}
                                                    {(item.componentAllocations || []).map((allocation, allocationIndex) => (
                                                        <div className="small text-primary" key={`${allocation.componentName}-${allocationIndex}`}>
                                                            Component: {allocation.componentName} (total requested {formatQty(allocationQty(allocation))})
                                                        </div>
                                                    ))}
                                                </td>
                                                <td>{item.sku}</td>
                                                <td>{item.unit}</td>
                                                <td className="text-end">{formatQty(qty)}</td>
                                                <td className="text-end fw-semibold">{formatQty(receivedQty(item))}</td>
                                                <td className={`text-end ${remainingQty(item) > 0 ? "text-danger fw-semibold" : "text-success fw-semibold"}`}>
                                                    {formatQty(remainingQty(item))}
                                                </td>
                                                <td>
                                                    <Badge bg={status.variant}>{status.label}</Badge>
                                                </td>
                                                <td className="text-end">{price > 0 ? Number(price).toFixed(2) : "-"}</td>
                                                <td className="text-end">{total > 0 ? total.toFixed(2) : "-"}</td>
                                            </tr>
                                            <tr>
                                                <td colSpan={9} className="bg-light">
                                                    <div className="small d-flex flex-wrap gap-2 align-items-center">
                                                        <span className="text-muted fw-semibold">GRN receipts:</span>
                                                        {receipts.length > 0 ? receipts.map((receipt, receiptIdx) => (
                                                            <Badge
                                                                key={`${receipt.grnNumber}-${receiptIdx}`}
                                                                bg="white"
                                                                text="dark"
                                                                className="border"
                                                                title={[
                                                                    receipt.createdAt ? new Date(receipt.createdAt).toLocaleString() : null,
                                                                    receipt.supplierInvoiceNo ? `Invoice ${receipt.supplierInvoiceNo}` : null,
                                                                    receipt.receivedComponentAllocations.length > 0
                                                                        ? receipt.receivedComponentAllocations.map(allocation => `${allocation.componentName}: ${formatQty(allocationQty(allocation))}`).join(", ")
                                                                        : null,
                                                                    receipt.status
                                                                ].filter(Boolean).join(" | ")}
                                                            >
                                                                {receipt.grnNumber}: {formatQty(receipt.receivedQty)} {item.unit || ""}
                                                                {receipt.receivedComponentAllocations.length > 0 && ` · ${receipt.receivedComponentAllocations.map(allocation => `${allocation.componentName} ${formatQty(allocationQty(allocation))}`).join(", ")}`}
                                                            </Badge>
                                                        )) : (
                                                            <span className="text-muted">No GRN received for this item yet.</span>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        </React.Fragment>
                                    );
                                })}
                            </tbody>
                        </Table></div>

                        {/* Totals Breakdown — always visible */}
                        <div className="d-flex justify-content-end">
                            <div style={{ width: 320, maxWidth: '100%' }}>
                                <Table size="sm" borderless responsive className="mb-0">
                                    <tbody>
                                        {(() => {
                                            const computedSubTotal = (po.subTotal && po.subTotal > 0) ? po.subTotal : (po.items || []).reduce((sum, item) => sum + (orderedQty(item) * (item.unitPrice || 0)), 0);
                                            const discount = po.discountAmount || 0;
                                            const taxableBase = Math.max(0, computedSubTotal - discount) + (po.deliveryCharge || 0);
                                            const computedGrandTotal = po.grandTotal || (taxableBase + (po.vatAmount || 0) + (po.otherTaxAmount || 0) + (po.taxTotal || 0));
                                            
                                            return (
                                                <>
                                                    <tr>
                                                        <td className="text-end"><strong>Subtotal:</strong></td>
                                                        <td className="text-end">{computedSubTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                    </tr>
                                                    {(discount > 0) && (
                                                        <tr>
                                                            <td className="text-end text-muted">Seller Discount:</td>
                                                            <td className="text-end text-muted">-{discount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                        </tr>
                                                    )}
                                                    {(po.deliveryCharge > 0) && (
                                                        <tr>
                                                            <td className="text-end text-muted">Delivery:</td>
                                                            <td className="text-end text-muted">{po.deliveryCharge.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                        </tr>
                                                    )}
                                                    {(po.vatAmount > 0) && (
                                                        <tr>
                                                            <td className="text-end text-muted">
                                                                VAT
                                                                {taxableBase > 0
                                                                    ? ` (${((po.vatAmount / taxableBase) * 100).toFixed(2)}%)`
                                                                    : ''}:
                                                            </td>
                                                            <td className="text-end text-muted">{po.vatAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                        </tr>
                                                    )}
                                                    {(po.otherTaxAmount > 0) && (
                                                        <tr>
                                                            <td className="text-end text-muted">
                                                                Other Tax
                                                                {taxableBase > 0
                                                                    ? ` (${((po.otherTaxAmount / taxableBase) * 100).toFixed(2)}%)`
                                                                    : ''}:
                                                            </td>
                                                            <td className="text-end text-muted">{po.otherTaxAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                        </tr>
                                                    )}
                                                    {(!po.vatAmount && !po.otherTaxAmount && po.taxTotal > 0) && (
                                                        <tr>
                                                            <td className="text-end text-muted">Tax (legacy):</td>
                                                            <td className="text-end text-muted">{po.taxTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                        </tr>
                                                    )}
                                                    <tr className="border-top mt-2">
                                                        <td className="text-end fs-5 pt-2"><strong>Grand Total:</strong></td>
                                                        <td className="text-end fs-5 pt-2"><strong>{computedGrandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></td>
                                                    </tr>
                                                </>
                                            );
                                        })()}
                                    </tbody>
                                </Table>
                            </div>
                        </div>

                        {po.note && (
                            <div className="mt-3 p-3 bg-light rounded">
                                <strong>Note:</strong> <span style={{ whiteSpace: "pre-wrap" }}>{po.note}</span>
                            </div>
                        )}
                    </div>
                </Col>

                <Col md={4}>
                    <div className="bg-white shadow rounded p-3 mb-3">
                        <div className="d-flex justify-content-between align-items-center mb-3 border-bottom pb-2">
                            <h6 className="mb-0">Quotation Attachments</h6>
                            <Button
                                size="sm"
                                variant="outline-primary"
                                className="d-inline-flex align-items-center gap-1"
                                disabled={uploadingQuotations || !isDraft}
                                title={!isDraft ? "Revert this PO before uploading quotations" : ""}
                                onClick={() => quotationInputRef.current?.click()}
                            >
                                {uploadingQuotations
                                    ? <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                                    : <Upload size={14} />}
                                {uploadingQuotations ? "Uploading" : "Upload"}
                            </Button>
                        </div>

                        <input
                            ref={quotationInputRef}
                            type="file"
                            multiple
                            className="d-none"
                            accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                            onChange={handleQuotationFilesPicked}
                        />

                        {quotationAttachments.length > 0 ? (
                            <div className="d-flex flex-column gap-2">
                                {quotationAttachments.map((file, idx) => (
                                    <div key={file.id || idx} className="border rounded p-2 bg-light">
                                        <div className="d-flex justify-content-between align-items-start gap-2">
                                            <div className="min-w-0">
                                                <div className="fw-semibold small text-truncate" title={file.originalName || `Quotation ${idx + 1}`}>
                                                    <Paperclip size={14} className="me-1" />
                                                    {file.originalName || `Quotation ${idx + 1}`}
                                                </div>
                                                <div className="small text-muted">
                                                    {file.uploadedAt ? new Date(file.uploadedAt).toLocaleString() : "Uploaded"}
                                                    {file.uploadedBy ? ` by ${file.uploadedBy}` : ""}
                                                </div>
                                            </div>
                                            {file.url ? (
                                                <Button
                                                    size="sm"
                                                    variant="link"
                                                    className="p-0"
                                                    onClick={() => window.open(file.url, "_blank", "noopener,noreferrer")}
                                                >
                                                    View
                                                </Button>
                                            ) : null}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-muted small">
                                No quotation files uploaded.
                            </div>
                        )}
                    </div>

                    <div className="bg-white shadow rounded p-3 mb-3">
                        <h6 className="mb-3 border-bottom pb-2">Approval Workflow</h6>
                        {(approverIds.length > 0) ? (
                            <ul className="list-unstyled mb-0">
                                {approverIds.map(uid => {
                                    const name = formatEmployee(uid);
                                    const rec = approvals.slice().reverse().find(r => r.approverId === uid);
                                    const status = rec ? rec.status : "PENDING";
                                    const color = status === 'APPROVED' ? 'success' : status === 'REJECTED' ? 'danger' : 'secondary';
                                    return (
                                        <li key={uid} className="mb-2 p-2 border rounded bg-light">
                                            <div className="d-flex justify-content-between align-items-center mb-1">
                                                <span className="fw-semibold small">{name}</span>
                                                <Badge bg={color} text={color === 'warning' ? 'dark' : 'white'}>{status}</Badge>
                                            </div>
                                            {rec && rec.comment && (
                                                <div className="small text-muted fst-italic">"{rec.comment}"</div>
                                            )}
                                            {rec && rec.timestamp && (
                                                <div className="small text-muted" style={{ fontSize: "0.75rem" }}>{new Date(rec.timestamp).toLocaleString()}</div>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <div className="text-muted small">No approvers assigned.</div>
                        )}
                    </div>
                </Col>
            </Row>

            <div className="bg-white shadow rounded p-3 mb-3">
                <div className="d-flex justify-content-between align-items-center mb-3 border-bottom pb-2">
                    <h6 className="mb-0">Version History</h6>
                    <Badge bg="light" text="dark">Approval v{po.approvalVersion || 1}</Badge>
                </div>
                {versionHistoryRows.length > 0 ? (
                    <Table hover responsive bordered size="sm" className="mb-0">
                        <thead className="bg-light">
                            <tr>
                                <th style={{ width: 110 }}>Version</th>
                                <th>Accepted By</th>
                                <th>Accepted At</th>
                                <th>Reverted By</th>
                                <th>Reverted At</th>
                                <th>Reason</th>
                            </tr>
                        </thead>
                        <tbody>
                            {versionHistoryRows.map(row => (
                                <tr key={row.key}>
                                    <td className="fw-semibold">v{row.version}</td>
                                    <td>{row.acceptedBy}</td>
                                    <td>{row.acceptedAt ? new Date(row.acceptedAt).toLocaleString() : "-"}</td>
                                    <td>{row.revertedBy}</td>
                                    <td>{row.revertedAt ? new Date(row.revertedAt).toLocaleString() : "-"}</td>
                                    <td style={{ whiteSpace: "pre-wrap" }}>{row.reason}</td>
                                </tr>
                            ))}
                        </tbody>
                    </Table>
                ) : (
                    <div className="text-muted small">No approved revisions have been recorded yet.</div>
                )}
            </div>

            <div className="bg-white shadow rounded p-3 mb-3">
                <div className="d-flex justify-content-between align-items-center mb-3 border-bottom pb-2">
                    <h6 className="mb-0">Admin Edit History</h6>
                    <Badge bg="light" text="dark">{adminEditHistory.length} version{adminEditHistory.length === 1 ? "" : "s"}</Badge>
                </div>
                {adminEditHistory.length > 0 ? (
                    <Table hover responsive bordered size="sm" className="mb-0">
                        <thead className="bg-light">
                            <tr>
                                <th style={{ width: 110 }}>Version</th>
                                <th>Changed By</th>
                                <th>Changed At</th>
                                <th>Note</th>
                                <th>Summary</th>
                                <th className="text-end" style={{ width: 90 }}></th>
                            </tr>
                        </thead>
                        <tbody>
                            {[...adminEditHistory].sort((a, b) => (b.editVersion || 0) - (a.editVersion || 0)).map(record => (
                                <tr key={`admin-edit-${record.editVersion}-${record.changedAt}`}>
                                    <td className="fw-semibold">v{record.editVersion}</td>
                                    <td>{formatEmployee(record.changedById, record.changedByName)}</td>
                                    <td>{record.changedAt ? new Date(record.changedAt).toLocaleString() : "-"}</td>
                                    <td style={{ whiteSpace: "pre-wrap" }}>{record.reason || "-"}</td>
                                    <td>
                                        {(record.summary || []).slice(0, 3).map((line, idx) => (
                                            <div key={`${record.editVersion}-summary-${idx}`} className="small">{line}</div>
                                        ))}
                                        {(record.summary || []).length > 3 && (
                                            <div className="small text-muted">+{record.summary.length - 3} more</div>
                                        )}
                                    </td>
                                    <td className="text-end">
                                        <Button size="sm" variant="outline-primary" onClick={() => setSelectedAdminEdit(record)}>View</Button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </Table>
                ) : (
                    <div className="text-muted small">No admin edits have been recorded yet.</div>
                )}
            </div>

            {/* Submit Modal */}
            <Modal show={showSubmitModal} onHide={() => setShowSubmitModal(false)}>
                <Modal.Header closeButton><Modal.Title>Submit for Approval</Modal.Title></Modal.Header>
                <Modal.Body>
                    <p>Submit this Purchase Order for approval?</p>
                    <p className="text-muted small">Approvers will be assigned based on the configured workflow roles.</p>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowSubmitModal(false)}>Cancel</Button>
                    <Button variant="primary" onClick={handleSubmitForApproval}>Submit</Button>
                </Modal.Footer>
            </Modal>

            {/* Approve Modal */}
            <Modal show={showApproveModal} onHide={() => setShowApproveModal(false)}>
                <Modal.Header closeButton><Modal.Title>Approve Purchase Order</Modal.Title></Modal.Header>
                <Modal.Body>
                    <Form.Group>
                        <Form.Label>Comment (Optional)</Form.Label>
                        <Form.Control as="textarea" rows={3} value={approvalComment} onChange={e => setApprovalComment(e.target.value)} />
                    </Form.Group>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowApproveModal(false)}>Cancel</Button>
                    <Button variant="success" onClick={handleApprove}>Confirm Approval</Button>
                </Modal.Footer>
            </Modal>

            {/* Reject Modal */}
            <Modal show={showRejectModal} onHide={() => setShowRejectModal(false)}>
                <Modal.Header closeButton><Modal.Title className="text-danger">Reject Purchase Order</Modal.Title></Modal.Header>
                <Modal.Body>
                    <Form.Group>
                        <Form.Label>Reason for Rejection *</Form.Label>
                        <Form.Control as="textarea" rows={3} value={approvalComment} onChange={e => setApprovalComment(e.target.value)} />
                    </Form.Group>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowRejectModal(false)}>Cancel</Button>
                    <Button variant="danger" onClick={handleReject} disabled={!approvalComment.trim()}>Reject PO</Button>
                </Modal.Footer>
            </Modal>

            <Modal show={showRevertModal} onHide={() => setShowRevertModal(false)}>
                <Modal.Header closeButton><Modal.Title>Revert Purchase Order to Edit</Modal.Title></Modal.Header>
                <Modal.Body>
                    <p className="text-muted small">
                        This will create the next approval version and send the PO back to draft/edit stage.
                    </p>
                    <Form.Group>
                        <Form.Label>Reason for Revert *</Form.Label>
                        <Form.Control
                            as="textarea"
                            rows={3}
                            value={revertReason}
                            onChange={e => setRevertReason(e.target.value)}
                            placeholder="Explain why this approved PO needs a revision"
                        />
                    </Form.Group>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowRevertModal(false)}>Cancel</Button>
                    <Button variant="warning" onClick={handleRevertToDraft} disabled={!revertReason.trim() || reverting}>
                        Revert to Edit
                    </Button>
                </Modal.Footer>
            </Modal>

            <Modal show={showFinancialsModal} onHide={() => setShowFinancialsModal(false)}>
                <Modal.Header closeButton><Modal.Title>Edit Totals</Modal.Title></Modal.Header>
                <Modal.Body>
                    {/* Live preview of current subtotal */}
                    <div className="alert alert-info py-2 mb-3 small">
                        <strong>Subtotal (items):</strong> {(po.subTotal || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </div>

                    <Form.Group className="mb-3">
                        <Form.Label>Seller Discount</Form.Label>
                        <Form.Control
                            type="number" min="0" step="0.01"
                            value={financialsForm.discountAmount}
                            onChange={e => setFinancialsForm(f => ({ ...f, discountAmount: e.target.value }))}
                            placeholder="0.00"
                        />
                    </Form.Group>

                    <Form.Group className="mb-3">
                        <Form.Label>Delivery Charge</Form.Label>
                        <Form.Control
                            type="number" min="0" step="0.01"
                            value={financialsForm.deliveryCharge}
                            onChange={e => setFinancialsForm(f => ({ ...f, deliveryCharge: e.target.value }))}
                            placeholder="0.00"
                        />
                    </Form.Group>

                    {/* Taxable base used for % calculations */}
                    {(() => {
                        const discount = Math.min(Math.max(Number(financialsForm.discountAmount) || 0, 0), po.subTotal || 0);
                        const taxableBase = Math.max(0, (po.subTotal || 0) - discount) + (Number(financialsForm.deliveryCharge) || 0);
                        const vatAmt = (taxableBase * ((Number(financialsForm.vatRate) || 0) / 100));
                        const otherTaxAmt = (taxableBase * ((Number(financialsForm.otherTaxRate) || 0) / 100));
                        const grandTotal = taxableBase + vatAmt + otherTaxAmt;
                        return (
                            <>
                                {Number(financialsForm.discountAmount || 0) > (po.subTotal || 0) && (
                                    <div className="alert alert-danger py-1 px-2 mb-3 small">
                                        Seller discount cannot exceed subtotal.
                                    </div>
                                )}
                                {discount > 0 && (
                                    <div className="alert alert-secondary py-1 px-2 mb-3 small">
                                        Taxable base after discount and delivery: <strong>{taxableBase.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                                    </div>
                                )}
                                <Form.Group className="mb-1">
                                    <Form.Label>VAT (%)</Form.Label>
                                    <Form.Control
                                        type="number" min="0" step="0.01"
                                        value={financialsForm.vatRate}
                                        onChange={e => setFinancialsForm(f => ({ ...f, vatRate: e.target.value }))}
                                        placeholder="e.g. 18"
                                    />
                                </Form.Group>
                                {financialsForm.vatRate !== '' && Number(financialsForm.vatRate) > 0 && (
                                    <div className="alert alert-success py-1 px-2 mb-3 small">
                                        {financialsForm.vatRate}% of {taxableBase.toLocaleString(undefined, { minimumFractionDigits: 2 })} = <strong>{vatAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                                    </div>
                                )}

                                <Form.Group className="mb-1">
                                    <Form.Label>Other Tax (%)</Form.Label>
                                    <Form.Control
                                        type="number" min="0" step="0.01"
                                        value={financialsForm.otherTaxRate}
                                        onChange={e => setFinancialsForm(f => ({ ...f, otherTaxRate: e.target.value }))}
                                        placeholder="e.g. 2.5"
                                    />
                                </Form.Group>
                                {financialsForm.otherTaxRate !== '' && Number(financialsForm.otherTaxRate) > 0 && (
                                    <div className="alert alert-success py-1 px-2 mb-3 small">
                                        {financialsForm.otherTaxRate}% of {taxableBase.toLocaleString(undefined, { minimumFractionDigits: 2 })} = <strong>{otherTaxAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                                    </div>
                                )}

                                <div className="border-top pt-2 mt-2">
                                    <div className="d-flex justify-content-between fw-bold">
                                        <span>Grand Total Preview:</span>
                                        <span>{grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                    </div>
                                </div>
                            </>
                        );
                    })()}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowFinancialsModal(false)}>Cancel</Button>
                    <Button variant="primary" onClick={handleUpdateFinancials}>Save Totals</Button>
                </Modal.Footer>
            </Modal>

            {/* Address Modal */}
            <Modal show={showAddressModal} onHide={() => setShowAddressModal(false)} size="lg">
                <Modal.Header closeButton><Modal.Title>Update Shipping Address</Modal.Title></Modal.Header>
                <Modal.Body>
                    <Form.Group className="mb-3">
                        <Form.Label>Select Saved Address (Optional)</Form.Label>
                        <SafeSelect
                            value={useSavedAddressId}
                            onChange={(e) => {
                                const val = e.target.value;
                                setUseSavedAddressId(val);
                                if (val) {
                                    const found = savedAddresses.find(a => a.id === val);
                                    if (found) setAddressForm({ ...found.address, name: found.name, saveToBook: false });
                                } else {
                                    setAddressForm({ name: "", line1: "", line2: "", city: "", state: "", postalCode: "", country: "Sri Lanka", saveToBook: false });
                                }
                            }}
                        >
                            <option value="">-- Create New / Type Manually --</option>
                            {savedAddresses.map(sa => (
                                <option key={sa.id} value={sa.id}>{sa.name} - {sa.address?.line1}</option>
                            ))}
                        </SafeSelect>
                    </Form.Group>
                    <h6 className="mt-4 border-bottom pb-2">Address Details</h6>
                    <Row>
                        <Col md={12}>
                            <Form.Group className="mb-2">
                                <Form.Label>Location Name (for saving)</Form.Label>
                                <Form.Control placeholder="e.g. Main Warehouse" value={addressForm.name || ""} onChange={e => setAddressForm({ ...addressForm, name: e.target.value })} disabled={!!useSavedAddressId} />
                            </Form.Group>
                        </Col>
                        <Col md={12}><Form.Group className="mb-2"><Form.Label>Address Line 1</Form.Label><Form.Control value={addressForm.line1 || ""} onChange={e => setAddressForm({ ...addressForm, line1: e.target.value })} /></Form.Group></Col>
                        <Col md={12}><Form.Group className="mb-2"><Form.Label>Address Line 2</Form.Label><Form.Control value={addressForm.line2 || ""} onChange={e => setAddressForm({ ...addressForm, line2: e.target.value })} /></Form.Group></Col>
                        <Col md={6}><Form.Group className="mb-2"><Form.Label>City</Form.Label><Form.Control value={addressForm.city || ""} onChange={e => setAddressForm({ ...addressForm, city: e.target.value })} /></Form.Group></Col>
                        <Col md={6}><Form.Group className="mb-2"><Form.Label>State / Province</Form.Label><Form.Control value={addressForm.state || ""} onChange={e => setAddressForm({ ...addressForm, state: e.target.value })} /></Form.Group></Col>
                        <Col md={6}><Form.Group className="mb-2"><Form.Label>Postal Code</Form.Label><Form.Control value={addressForm.postalCode || ""} onChange={e => setAddressForm({ ...addressForm, postalCode: e.target.value })} /></Form.Group></Col>
                        <Col md={6}><Form.Group className="mb-2"><Form.Label>Country</Form.Label><Form.Control value={addressForm.country || "Sri Lanka"} onChange={e => setAddressForm({ ...addressForm, country: e.target.value })} /></Form.Group></Col>
                    </Row>
                    {!useSavedAddressId && (
                        <Form.Check
                            type="checkbox"
                            label="Save this address to Address Book"
                            className="mt-3"
                            checked={addressForm.saveToBook || false}
                            onChange={e => setAddressForm({ ...addressForm, saveToBook: e.target.checked })}
                        />
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowAddressModal(false)}>Cancel</Button>
                    <Button variant="primary" onClick={handleUpdateAddress}>Update Address</Button>
                </Modal.Footer>
            </Modal>

            <Modal show={Boolean(selectedAdminEdit)} onHide={() => setSelectedAdminEdit(null)} size="xl" centered scrollable>
                <Modal.Header closeButton>
                    <Modal.Title>Admin Edit v{selectedAdminEdit?.editVersion}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {selectedAdminEdit && (
                        <>
                            <div className="border rounded p-3 bg-light mb-3">
                                <div className="d-flex flex-wrap gap-3 mb-2">
                                    <div><span className="text-muted">Changed By:</span> <strong>{formatEmployee(selectedAdminEdit.changedById, selectedAdminEdit.changedByName)}</strong></div>
                                    <div><span className="text-muted">Changed At:</span> <strong>{selectedAdminEdit.changedAt ? new Date(selectedAdminEdit.changedAt).toLocaleString() : "-"}</strong></div>
                                </div>
                                <div className="mb-2">
                                    <span className="text-muted">Admin Note:</span>
                                    <div style={{ whiteSpace: "pre-wrap" }}>{selectedAdminEdit.reason || "-"}</div>
                                </div>
                                <div>
                                    <span className="text-muted">Summary:</span>
                                    <ul className="mb-0">
                                        {(selectedAdminEdit.summary || []).map((line, idx) => (
                                            <li key={`selected-summary-${idx}`}>{line}</li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                            <Row className="g-3">
                                <Col lg={6}>
                                    <h6 className="border-bottom pb-2">Before</h6>
                                    {renderSnapshotMeta(selectedAdminEdit.beforeSnapshot)}
                                    {renderSnapshotItems(selectedAdminEdit.beforeSnapshot, selectedAdminEdit, "before")}
                                </Col>
                                <Col lg={6}>
                                    <h6 className="border-bottom pb-2">After</h6>
                                    {renderSnapshotMeta(selectedAdminEdit.afterSnapshot)}
                                    {renderSnapshotItems(selectedAdminEdit.afterSnapshot, selectedAdminEdit, "after")}
                                </Col>
                            </Row>
                        </>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setSelectedAdminEdit(null)}>Close</Button>
                </Modal.Footer>
            </Modal>

            <ToastContainer position="top-right" autoClose={2500} hideProgressBar newestOnTop />
            </section>
        </Container>
    );
}
