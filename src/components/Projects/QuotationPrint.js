import React, { useEffect, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import api from "../../api/api";
import { Button, Spinner, Table, Alert, Modal, Form, Tabs, Tab, Badge, Dropdown } from "react-bootstrap";
import ReportLayout from "../ReusableComponents/ReportLayout";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { confirmAction, promptAction } from "../../utils/brandedDialogs";

const money = (value) => Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

const roundMoney = (value) => {
    const number = Number(value || 0);
    return Number.isFinite(number) ? Math.round(number * 100) / 100 : 0;
};

const decimalTotal = (values = []) =>
    values.reduce((sum, value) => roundMoney(sum + roundMoney(value)), 0);

const formatQuantity = (value) => {
    const number = Number(value || 0);
    return Number.isFinite(number) ? number.toLocaleString("en-US", { maximumFractionDigits: 6 }) : "";
};

const formatDate = (value) => {
    if (!value) return "-";
    return new Date(value).toLocaleDateString();
};

const PRINT_FORMATS = {
    ALL: "all",
    COMPONENTS_ONLY: "componentsOnly",
    COMPONENTS_WITH_ITEMS: "componentsWithItems",
    TOTALS_ONLY: "totalsOnly",
    CUSTOM: "custom",
};

const PRINT_PRESETS = {
    [PRINT_FORMATS.ALL]: {
        showComponents: true,
        showComponentPrices: true,
        showItems: true,
        showItemQuantities: true,
        showItemUnits: true,
        showItemUnitPrices: true,
        showItemTotals: true,
        showSubtotal: true,
        showDiscount: true,
        showVat: true,
        showOtherTax: true,
        showGrandTotal: true,
        showNotes: true,
        showTerms: true,
        showSignatures: true,
    },
    [PRINT_FORMATS.COMPONENTS_ONLY]: {
        showComponents: true,
        showComponentPrices: true,
        showItems: false,
        showItemQuantities: false,
        showItemUnits: false,
        showItemUnitPrices: false,
        showItemTotals: false,
        showSubtotal: true,
        showDiscount: true,
        showVat: true,
        showOtherTax: true,
        showGrandTotal: true,
        showNotes: true,
        showTerms: true,
        showSignatures: true,
    },
    [PRINT_FORMATS.COMPONENTS_WITH_ITEMS]: {
        showComponents: true,
        showComponentPrices: true,
        showItems: true,
        showItemQuantities: true,
        showItemUnits: false,
        showItemUnitPrices: false,
        showItemTotals: false,
        showSubtotal: true,
        showDiscount: true,
        showVat: true,
        showOtherTax: true,
        showGrandTotal: true,
        showNotes: true,
        showTerms: true,
        showSignatures: true,
    },
    [PRINT_FORMATS.TOTALS_ONLY]: {
        showComponents: false,
        showComponentPrices: false,
        showItems: false,
        showItemQuantities: false,
        showItemUnits: false,
        showItemUnitPrices: false,
        showItemTotals: false,
        showSubtotal: true,
        showDiscount: true,
        showVat: true,
        showOtherTax: true,
        showGrandTotal: true,
        showNotes: true,
        showTerms: true,
        showSignatures: true,
    },
};

const PRINT_OPTION_GROUPS = [
    {
        title: "Main components",
        options: [
            ["showComponents", "Names"],
            ["showComponentPrices", "Prices"],
        ],
    },
    {
        title: "Subcomponents",
        options: [
            ["showItems", "Names"],
            ["showItemQuantities", "Quantities"],
            ["showItemUnits", "Units"],
            ["showItemUnitPrices", "Unit prices"],
            ["showItemTotals", "Totals"],
        ],
    },
    {
        title: "Totals and footer",
        options: [
            ["showSubtotal", "Subtotal"],
            ["showDiscount", "Discount"],
            ["showVat", "VAT"],
            ["showOtherTax", "Other tax"],
            ["showGrandTotal", "Grand total"],
            ["showNotes", "Notes"],
            ["showTerms", "Terms"],
            ["showSignatures", "Signatures"],
        ],
    },
];

const INVOICE_TYPES = {
    PROFORMA: "proforma",
    NORMAL: "normal",
    TAX: "tax",
};

const invoiceTypeLabels = {
    [INVOICE_TYPES.PROFORMA]: "Proforma Invoice",
    [INVOICE_TYPES.NORMAL]: "Cash Invoice",
    [INVOICE_TYPES.TAX]: "Tax Invoice",
};

const getInvoiceDocumentType = (invoice) => {
    if (!invoice) return INVOICE_TYPES.PROFORMA;
    if (invoice.downloadDocumentType) return invoice.downloadDocumentType;
    if (invoice.taxInvoiceNumber) return INVOICE_TYPES.TAX;
    if (invoice.normalInvoiceNumber) return INVOICE_TYPES.NORMAL;
    return INVOICE_TYPES.PROFORMA;
};

const getInvoiceDocumentNumber = (invoice) =>
    invoice?.taxInvoiceNumber || invoice?.normalInvoiceNumber || invoice?.proformaInvoiceNumber || invoice?.invoiceNumber;

const formatDateTime = (value) => {
    if (!value) return "-";
    return new Date(value).toLocaleString("en-GB", {
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const invoiceTypeVariant = (invoice) => {
    const type = getInvoiceDocumentType(invoice);
    if (type === INVOICE_TYPES.TAX) return "success";
    if (type === INVOICE_TYPES.NORMAL) return "primary";
    return "info";
};

const statusVariant = (status) => {
    switch (status) {
        case "PAID": return "success";
        case "CANCELLED": return "danger";
        case "PARTIALLY_PAID": return "info";
        default: return "warning";
    }
};

const normalizeRole = (role) => String(role || "").trim().toUpperCase();

const componentQuantity = (component) => Math.max(1, Number(component?.quantity || 1) || 1);
const roundDownToPlace = (value, place) => {
    const amount = Number(value || 0);
    const step = Math.max(1, Number(place || 1));
    if (!Number.isFinite(amount) || amount === 0) return 0;
    return Math.floor(amount / step) * step;
};

const componentAmount = (component, includeDelivery = true, includeFreight = true) => {
    if (component?.lineTotalBeforeTax != null) {
        return roundMoney(component.lineTotalBeforeTax);
    }
    const qty = componentQuantity(component);
    const itemsSubtotal = (component?.items || []).reduce(
        (sum, item) => decimalTotal([sum, Number(item?.estUnitCost || 0) * Number(item?.quantity || 0) * qty]),
        0
    );
    if (component?.items?.length) {
        const overheadAmount = roundMoney(itemsSubtotal * (Number(component?.overheadPercent || 0) / 100));
        const baseForMargin = decimalTotal([itemsSubtotal, overheadAmount]);
        const marginAmount = roundMoney(baseForMargin * (Number(component?.marginPercent || 0) / 100));
        const delivery = includeDelivery ? roundMoney(Number(component?.deliveryCost || 0) * qty) : 0;
        const freight = includeFreight ? roundMoney(Number(component?.freightCost || 0) * qty) : 0;
        return decimalTotal([baseForMargin, marginAmount, delivery, freight]);
    }
    return roundMoney(component?.lineTotalBeforeTax ?? component?.subtotalWithMargin ?? component?.itemsSubtotal ?? 0);
};

const computeQuotationTotals = (estimation) => {
    const components = estimation?.components || [];
    const includeDelivery = estimation?.includeDelivery !== false;
    const includeFreight = estimation?.includeFreight !== false;
    const includeVat = estimation?.includeVat !== false;
    const includeTax = estimation?.includeTax === true;
    const roundSubtotal = estimation?.roundingEnabled === true;
    const roundingPlace = estimation?.roundingPlace || 1;
    let taxableBaseRaw = 0;
    let nonTaxableRaw = 0;

    components.forEach((component) => {
        const qty = componentQuantity(component);
        const itemsSubtotal = (component?.items || []).reduce(
            (sum, item) => decimalTotal([sum, Number(item?.estUnitCost || 0) * Number(item?.quantity || 0) * qty]),
            0
        );
        const overheadAmount = component?.subtotalWithMargin != null
            ? 0
            : roundMoney(itemsSubtotal * (Number(component?.overheadPercent || 0) / 100));
        const baseForMargin = decimalTotal([itemsSubtotal, overheadAmount]);
        const marginAmount = component?.subtotalWithMargin != null
            ? 0
            : roundMoney(baseForMargin * (Number(component?.marginPercent || 0) / 100));
        const afterMargin = component?.subtotalWithMargin != null
            ? roundMoney(component.subtotalWithMargin || 0)
            : decimalTotal([baseForMargin, marginAmount]);
        const delivery = includeDelivery ? roundMoney(Number(component?.deliveryCost || 0) * qty) : 0;
        const deliveryTaxable = includeDelivery && component?.deliveryTaxable === true;
        const freight = includeFreight ? roundMoney(Number(component?.freightCost || 0) * qty) : 0;
        const freightTaxable = includeFreight && component?.freightTaxable === true;
        const taxableRaw = decimalTotal([afterMargin, deliveryTaxable ? delivery : 0, freightTaxable ? freight : 0]);
        const nonTaxableRawPart = decimalTotal([deliveryTaxable ? 0 : delivery, freightTaxable ? 0 : freight]);
        const lineTotalRaw = decimalTotal([taxableRaw, nonTaxableRawPart]);
        const lineTotal = component?.lineTotalBeforeTax != null
            ? Number(component.lineTotalBeforeTax || 0)
            : (roundSubtotal ? roundDownToPlace(lineTotalRaw, roundingPlace) : lineTotalRaw);
        const roundingDelta = lineTotal - lineTotalRaw;

        taxableBaseRaw = decimalTotal([taxableBaseRaw, taxableRaw > 0 ? taxableRaw + roundingDelta : taxableRaw]);
        nonTaxableRaw = decimalTotal([nonTaxableRaw, taxableRaw > 0 ? nonTaxableRawPart : nonTaxableRawPart + roundingDelta]);
    });

    const discountPct = Number(estimation?.discountPercent || 0);
    const totalBeforeDiscount = taxableBaseRaw + nonTaxableRaw;
    const discountAmount = roundMoney(totalBeforeDiscount * (Number.isFinite(discountPct) ? discountPct / 100 : 0));
    let taxableBase = taxableBaseRaw;
    let nonTaxable = nonTaxableRaw;

    if (totalBeforeDiscount > 0) {
        const taxableRatio = taxableBaseRaw / totalBeforeDiscount;
        taxableBase = roundMoney(taxableBase - roundMoney(discountAmount * taxableRatio));
        nonTaxable = roundMoney(nonTaxable - roundMoney(discountAmount * (1 - taxableRatio)));
    }

    const vatPct = includeVat ? Number(estimation?.vatPercent || 0) : 0;
    const taxPct = includeTax ? Number(estimation?.taxPercent || 0) : 0;
    const computedDiscountAmount = estimation?.computedDiscountAmount != null
        ? roundMoney(estimation.computedDiscountAmount)
        : null;
    const discountTotal = computedDiscountAmount ?? discountAmount;
    const vatAmount = estimation?.computedVatAmount != null
        ? roundMoney(estimation.computedVatAmount)
        : roundMoney(taxableBase * (Number.isFinite(vatPct) ? vatPct / 100 : 0));
    const taxAmount = estimation?.computedTaxAmount != null
        ? roundMoney(estimation.computedTaxAmount)
        : roundMoney(taxableBase * (Number.isFinite(taxPct) ? taxPct / 100 : 0));
    const grandTotal = estimation?.computedGrandTotal != null
        ? roundMoney(estimation.computedGrandTotal)
        : decimalTotal([taxableBase, nonTaxable, vatAmount, taxAmount]);
    const subtotal = estimation?.computedGrandTotal != null
        ? decimalTotal([grandTotal, -vatAmount, -taxAmount, discountTotal])
        : totalBeforeDiscount;

    return {
        subtotal: subtotal || roundMoney(estimation?.computedSubtotal || 0),
        discountAmount: discountTotal,
        vatAmount,
        taxAmount,
        taxTotal: vatAmount + taxAmount,
        grandTotal,
    };
};

const componentLabel = (component) => {
    const qty = componentQuantity(component);
    return qty !== 1 ? `${component?.name || "Component"} x ${formatQuantity(qty)}` : (component?.name || "Component");
};

const itemDescription = (item) =>
    item?.description || item?.productNameSnapshot || item?.productId || "";

const normalizeLineText = (value) => String(value || "").trim().replace(/\s+/g, " ").toLowerCase();

const getApiErrorMessage = (error, fallback) => {
    const data = error?.response?.data;
    if (typeof data === "string") return data;
    return data?.message || data?.error || error?.message || fallback;
};

const aggregateItems = (items = [], multiplier = 1) => {
    const groups = new Map();
    const qtyMultiplier = Math.max(1, Number(multiplier || 1) || 1);

    items.forEach((item, index) => {
        if (Number(item?.quantity || 0) <= 0) {
            return;
        }

        const description = itemDescription(item);
        const key = item?.productId
            ? `product:${item.productId}`
            : `manual:${normalizeLineText(description)}:${normalizeLineText(item?.unit)}:${Number(item?.estUnitCost || 0)}`;
        const quantity = Number(item?.quantity || 0) * qtyMultiplier;
        const unitCost = Number(item?.estUnitCost || 0);

        if (!groups.has(key)) {
            groups.set(key, {
                ...item,
                key: `${key}-${index}`,
                description,
                quantity,
                estUnitCost: unitCost,
                __quantity: quantity,
                __extendedCost: quantity * unitCost,
            });
            return;
        }

        const group = groups.get(key);
        group.quantity += quantity;
        group.__quantity += quantity;
        group.__extendedCost += quantity * unitCost;
        if (group.__quantity > 0) {
            group.estUnitCost = group.__extendedCost / group.__quantity;
        }
    });

    return Array.from(groups.values()).map(({ __quantity, __extendedCost, ...item }) => item);
};

const QuotationPrint = () => {
    const { projectId } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const requestedEstimationType = new URLSearchParams(location.search).get("estimationType");
    const estimationType = ["CARGILLS_MATERIALS", "CARGILLS_PANELS"].includes(requestedEstimationType)
        ? requestedEstimationType
        : "STANDARD";
    const quotationTrackLabel = estimationType === "CARGILLS_MATERIALS"
        ? "Materials"
        : estimationType === "CARGILLS_PANELS" ? "Panels" : "";
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [estimation, setEstimation] = useState(null);
    const [project, setProject] = useState(null);
    const [companionEstimation, setCompanionEstimation] = useState(null);
    const [customer, setCustomer] = useState(null);
    const [invoices, setInvoices] = useState([]);
    const [isGenerating, setIsGenerating] = useState(false);
    const [printFormat, setPrintFormat] = useState(PRINT_FORMATS.ALL);
    const [printOptions, setPrintOptions] = useState(PRINT_PRESETS[PRINT_FORMATS.ALL]);
    const [invoiceType, setInvoiceType] = useState(INVOICE_TYPES.PROFORMA);
    const [activeTab, setActiveTab] = useState("quotation");
    const [workflow, setWorkflow] = useState({});
    const [approvingPrint, setApprovingPrint] = useState(false);
    const [showSplitInvoice, setShowSplitInvoice] = useState(false);
    const [splitAmount, setSplitAmount] = useState("");
    const [splitComponents, setSplitComponents] = useState([]);
    const [splitLineAmounts, setSplitLineAmounts] = useState({});
    const [splitNotes, setSplitNotes] = useState("");

    const fetchData = async () => {
        try {
            setLoadError("");
            const estRes = await api.get(`/estimations/by-project/${projectId}/quotation`, { params: { estimationType } });
            setEstimation(estRes.data);

            try {
                const workflowRes = await api.get("/workflow");
                setWorkflow(workflowRes.data || {});
            } catch (workflowErr) {
                console.warn("Could not fetch workflow", workflowErr);
                setWorkflow({});
            }

            const projRes = await api.get(`/projects/${projectId}`);
            setProject(projRes.data);
            if (projRes.data?.cargillsInquiry) {
                const companionType = estimationType === "CARGILLS_MATERIALS" ? "CARGILLS_PANELS" : "CARGILLS_MATERIALS";
                const companionRes = await api.get(`/estimations/by-project/${projectId}`, { params: { estimationType: companionType } }).catch(() => ({ data: null }));
                setCompanionEstimation(companionRes.data || null);
            } else {
                setCompanionEstimation(null);
            }

            if (projRes.data.customerId) {
                const custRes = await api.get(`/customer/${projRes.data.customerId}`);
                setCustomer(custRes.data);
            }

            try {
                const invRes = await api.get(`/invoices/by-project/${projectId}`);
                setInvoices(invRes.data || []);
            } catch (invErr) {
                console.warn("Could not fetch invoices", invErr);
            }
        } catch (error) {
            console.error("Failed to load data", error);
            setLoadError(getApiErrorMessage(error, "Quotation cannot be opened until the estimation is fully approved."));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        // eslint-disable-next-line
    }, [projectId, estimationType]);

    useEffect(() => {
        const target = roundMoney(project?.totalProjectValue);
        const invoiced = decimalTotal(invoices
            .filter(inv => inv.status !== "CANCELLED")
            .filter(inv => [INVOICE_TYPES.NORMAL, INVOICE_TYPES.TAX].includes(getInvoiceDocumentType(inv)))
            .map(inv => inv.totalAmount));
        if (target > 0 && roundMoney(target - invoiced) <= 0 && invoiceType !== INVOICE_TYPES.PROFORMA) {
            setInvoiceType(INVOICE_TYPES.PROFORMA);
        }
    }, [invoices, invoiceType, project?.totalProjectValue]);

    const handleFinalize = async () => {
        if (!estimation?.id) {
            toast.error("Estimation not loaded");
            return;
        }
        if (!["APPROVED", "FINALIZED"].includes(String(estimation.approvalStatus || estimation.status || "").toUpperCase())) {
            toast.warn("Estimation must be approved before finalizing the quotation.");
            return;
        }
        if (!project?.customerId) {
            toast.warn("A customer record is required before finalizing the quotation.");
            return;
        }
        if (!project?.jobNumber) {
            toast.warn("Record the customer Purchase Order before finalizing the quotation.");
            return;
        }
        if (!await confirmAction({
            title: "Finalize quotation",
            message: "Finalize this quotation? It will be locked.",
            confirmLabel: "Finalize quotation",
            tone: "warning",
        })) return;
        try {
            await api.post(`/estimations/${estimation.id}/finalize`);
            toast.success("Quotation finalized");
            await fetchData();
        } catch (error) {
            toast.error(getApiErrorMessage(error, "Failed to finalize quotation"));
        }
    };

    const handleGenerateInvoice = async () => {
        if (invoiceType !== INVOICE_TYPES.PROFORMA) {
            const target = roundMoney(project?.totalProjectValue);
            const alreadyInvoiced = decimalTotal(invoices
                .filter(inv => inv.status !== "CANCELLED")
                .filter(inv => [INVOICE_TYPES.NORMAL, INVOICE_TYPES.TAX].includes(getInvoiceDocumentType(inv)))
                .map(inv => inv.totalAmount));
            const remaining = roundMoney(target - alreadyInvoiced);
            setSplitAmount(remaining > 0 ? String(remaining) : "");
            setSplitComponents([]);
            setSplitNotes("");
            setShowSplitInvoice(true);
            return;
        }
        const label = invoiceTypeLabels[invoiceType] || "invoice";
        if (!await confirmAction({
            title: `Generate ${label}`,
            message: `Generate ${label} from this quotation?`,
            confirmLabel: `Generate ${label}`,
            tone: "warning",
        })) return;
        setIsGenerating(true);
        try {
            await api.post(`/invoices/generate-from-estimation/${estimation.id}?type=${invoiceType}`);
            toast.success(`${label} generated successfully!`);
            fetchData();
        } catch (error) {
            console.error(error);
            const msg = error.response?.data?.message || error.response?.data || "Failed to generate invoice";
            toast.error(typeof msg === 'string' ? msg : JSON.stringify(msg));
        } finally {
            setIsGenerating(false);
        }
    };

    const quotationPrintApproverRoles = workflow?.quotationPrintApproverRoles || [];
    const quotationPrintApprovalRequired = quotationPrintApproverRoles.length > 0;
    const quotationPrintApproved = !quotationPrintApprovalRequired || Boolean(estimation?.quotationPrintApprovedAt);
    const userRole = normalizeRole(localStorage.getItem("role"));
    const projectRoles = JSON.parse(localStorage.getItem("projectRoles") || "[]");
    const isPrintApprover = ["ADMIN", "SUPER_ADMIN"].includes(userRole)
        || projectRoles.some((role) => quotationPrintApproverRoles.map(normalizeRole).includes(normalizeRole(role)));

    const handlePrint = () => {
        if (!quotationPrintApproved) {
            toast.warn("Quotation print/PDF approval is required before printing or saving this quotation.");
            return;
        }
        window.print();
    };

    const handleApprovePrint = async () => {
        if (!estimation?.id) {
            toast.error("Estimation not loaded");
            return;
        }
        const comment = await promptAction({
            title: "Print/PDF approval note",
            label: "Approval note",
            message: "Add an optional note before approving quotation print/PDF access.",
            confirmLabel: "Approve print/PDF",
            multiline: true,
        }) || "";
        setApprovingPrint(true);
        try {
            const res = await api.post(`/estimations/${estimation.id}/approve-quotation-print`, { comment });
            setEstimation(res.data);
            if (res.data?.quotationPrintApprovedAt) {
                toast.success("Quotation print/PDF approved");
            } else {
                toast.success("Print/PDF approval recorded. Waiting for the remaining required approval(s).");
            }
        } catch (error) {
            toast.error(getApiErrorMessage(error, "Failed to approve quotation print/PDF"));
        } finally {
            setApprovingPrint(false);
        }
    };

    const handleGenerateSplitInvoice = async () => {
        const amount = roundMoney(splitAmount);
        if (amount <= 0 || splitComponents.length === 0) {
            toast.warn("Enter an invoice amount and select at least one component.");
            return;
        }
        if (splitComponents.some(description => roundMoney(splitLineAmounts[description]) <= 0)) {
            toast.warn("Enter an amount greater than zero for every selected component.");
            return;
        }
        if (Math.abs(roundMoney(splitLinesTotal - splitBeforeTaxPreview)) > 0.01) {
            toast.warn(`Component allocations must total LKR ${money(splitBeforeTaxPreview)} before tax.`);
            return;
        }
        setIsGenerating(true);
        try {
            const isOrdinaryFullInvoice = finalInvoicedTotal === 0
                && amount === projectBillingTarget
                && componentOptions.length > 0
                && splitComponents.length === componentOptions.length
                && componentOptions.every(({ name }) => splitComponents.includes(name));
            if (isOrdinaryFullInvoice) {
                await api.post(`/invoices/generate-from-estimation/${estimation.id}?type=${invoiceType}`);
            } else {
                await api.post(`/invoices/generate-split-from-estimation/${estimation.id}?type=${invoiceType}`, {
                    totalAmount: amount,
                    componentNames: splitComponents,
                    lines: splitComponents.map(description => ({
                        description,
                        amount: roundMoney(splitLineAmounts[description]),
                    })),
                    notes: splitNotes,
                });
            }
            toast.success(`${invoiceTypeLabels[invoiceType]} generated successfully.`);
            setShowSplitInvoice(false);
            setSplitAmount("");
            setSplitComponents([]);
            setSplitLineAmounts({});
            setSplitNotes("");
            await fetchData();
        } catch (error) {
            const msg = error.response?.data?.message || error.response?.data || "Failed to generate split invoice";
            toast.error(typeof msg === "string" ? msg : JSON.stringify(msg));
        } finally {
            setIsGenerating(false);
        }
    };

    const handlePrintFormatChange = (value) => {
        setPrintFormat(value);
        if (PRINT_PRESETS[value]) {
            setPrintOptions(PRINT_PRESETS[value]);
        }
    };

    const togglePrintOption = (key) => {
        setPrintFormat(PRINT_FORMATS.CUSTOM);
        setPrintOptions((current) => ({
            ...current,
            [key]: !current[key],
        }));
    };

    if (loading) return <div className="text-center p-5"><Spinner animation="border" /></div>;
    if (loadError) {
        return (
            <div className="container py-5">
                <Alert variant="warning">
                    {loadError}
                </Alert>
                <Button variant="secondary" onClick={() => navigate(-1)}>Back</Button>
            </div>
        );
    }
    if (!estimation) return <div className="text-center p-5">No estimation found for this project.</div>;

    const isFinalized = estimation.status === "FINALIZED";
    const activeInvoices = invoices.filter(inv => inv.status !== "CANCELLED");
    const companionFinalized = !project?.cargillsInquiry || companionEstimation?.status === "FINALIZED";
    const canGenerateInvoice = isFinalized && companionFinalized;
    const hasActiveFinalInvoice = activeInvoices.some(inv => {
        const type = getInvoiceDocumentType(inv);
        return type === INVOICE_TYPES.NORMAL || type === INVOICE_TYPES.TAX;
    });
    const finalInvoicedTotal = decimalTotal(activeInvoices
        .filter(inv => [INVOICE_TYPES.NORMAL, INVOICE_TYPES.TAX].includes(getInvoiceDocumentType(inv)))
        .map(inv => inv.totalAmount));
    const projectBillingTarget = roundMoney(project?.totalProjectValue);
    const remainingInvoiceValue = roundMoney(projectBillingTarget - finalInvoicedTotal);
    const availableInvoiceTypes = [
        INVOICE_TYPES.PROFORMA,
        ...(remainingInvoiceValue > 0 ? [INVOICE_TYPES.NORMAL, INVOICE_TYPES.TAX] : []),
    ];
    const componentAmounts = [
        ...(estimation?.components || []).map(component => ({
            component,
            includeDelivery: estimation?.includeDelivery !== false,
            includeFreight: estimation?.includeFreight !== false,
        })),
        ...(companionEstimation?.components || []).map(component => ({
            component,
            includeDelivery: companionEstimation?.includeDelivery !== false,
            includeFreight: companionEstimation?.includeFreight !== false,
        })),
    ].reduce((amounts, { component, includeDelivery, includeFreight }) => {
            const name = component?.name?.trim();
            if (!name) return amounts;
            amounts[name] = decimalTotal([
                amounts[name] || 0,
                componentAmount(component, includeDelivery, includeFreight),
            ]);
            return amounts;
        }, {});
    const componentOptions = Object.entries(componentAmounts).map(([name, amount]) => ({ name, amount }));
    const splitLinesTotal = decimalTotal(splitComponents.map(name => splitLineAmounts[name]));
    const today = new Date();
    const validUntil = new Date();
    validUntil.setDate(today.getDate() + 30);
    const inquiryRef = project?.id || project?.inquiryNumber || project?.referenceNumber || projectId || "-";
    const jobRef = project?.jobNumber || "-";
    const subtitleParts = [`Inquiry: ${inquiryRef}`];
    if (project?.jobNumber) subtitleParts.push(`Job: ${project.jobNumber}`);
    const quoteTotals = computeQuotationTotals(estimation);
    const enteredInvoiceTotal = roundMoney(splitAmount);
    const taxPreviewRatio = quoteTotals.grandTotal > 0
        ? enteredInvoiceTotal / quoteTotals.grandTotal
        : 0;
    const splitVatPreview = roundMoney(quoteTotals.vatAmount * taxPreviewRatio);
    const splitOtherTaxPreview = roundMoney(quoteTotals.taxAmount * taxPreviewRatio);
    const splitBeforeTaxPreview = Math.max(0,
        roundMoney(enteredInvoiceTotal - splitVatPreview - splitOtherTaxPreview));
    const selectedApprovedTotal = decimalTotal(componentOptions
        .filter(({ name }) => splitComponents.includes(name))
        .map(({ amount }) => amount));
    const suggestedAllocation = (component) => selectedApprovedTotal > 0
        ? roundMoney(splitBeforeTaxPreview * component.amount / selectedApprovedTotal)
        : 0;
    const splitAllocationTotal = decimalTotal(splitComponents.map(name => splitLineAmounts[name]));
    const splitAllocationRemaining = roundMoney(splitBeforeTaxPreview - splitAllocationTotal);
    const showQuotationLines = printOptions.showComponents || printOptions.showItems;
    const showQuotationQtyColumn = printOptions.showItemQuantities;
    const showQuotationUnitColumn = printOptions.showItemUnits;
    const showQuotationUnitPriceColumn = printOptions.showItemUnitPrices;
    const showQuotationTotalColumn = printOptions.showComponentPrices || printOptions.showItemTotals;
    const showQuotationTotalsTable = printOptions.showSubtotal
        || (printOptions.showDiscount && quoteTotals.discountAmount > 0)
        || (printOptions.showVat && quoteTotals.vatAmount > 0)
        || (printOptions.showOtherTax && quoteTotals.taxAmount > 0)
        || printOptions.showGrandTotal;

    return (
        <div className="bg-white min-vh-100 p-4">
            {/* Processing Modal */}
            <Modal show={isGenerating} backdrop="static" keyboard={false} centered>
                <Modal.Body className="text-center p-5">
                    <Spinner animation="border" variant="primary" className="mb-3" />
                    <h5>Generating Invoice...</h5>
                    <p className="text-muted mb-0">Please wait while the invoice is being created.</p>
                </Modal.Body>
            </Modal>
            <Modal show={showSplitInvoice} onHide={() => !isGenerating && setShowSplitInvoice(false)} centered size="lg">
                <Modal.Header closeButton={!isGenerating}>
                    <Modal.Title>Create split {invoiceTypeLabels[invoiceType]}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Alert variant="info">
                        Selected components start with their approved values. Adjust a line only when this split needs a
                        specific value. The line total must exactly match the invoice's Total Value of Supply.
                    </Alert>
                    <div className="row g-3 mb-3">
                        <div className="col-md-4"><div className="small text-muted">Approved project value</div><strong>LKR {money(projectBillingTarget)}</strong></div>
                        <div className="col-md-4"><div className="small text-muted">Already invoiced</div><strong>LKR {money(finalInvoicedTotal)}</strong></div>
                        <div className="col-md-4"><div className="small text-muted">Remaining</div><strong className="text-success">LKR {money(remainingInvoiceValue)}</strong></div>
                    </div>
                    <Form.Group className="mb-3">
                        <Form.Label>Invoice total</Form.Label>
                        <Form.Control
                            type="number"
                            min="0.01"
                            max={remainingInvoiceValue}
                            step="0.01"
                            value={splitAmount}
                            onChange={event => setSplitAmount(event.target.value)}
                        />
                        <Form.Text>Maximum available: LKR {money(remainingInvoiceValue)}</Form.Text>
                    </Form.Group>
                    {invoiceType === INVOICE_TYPES.TAX && enteredInvoiceTotal > 0 && (
                        <div className="border rounded-3 p-3 mb-3 bg-light">
                            <div className="d-flex justify-content-between align-items-center mb-2">
                                <strong>Tax invoice breakdown</strong>
                                <Badge bg="dark">LKR {money(enteredInvoiceTotal)} total</Badge>
                            </div>
                            <div className="row g-2 text-center">
                                <div className="col-md-4">
                                    <div className="small text-muted">Before tax</div>
                                    <div className="fw-semibold">LKR {money(splitBeforeTaxPreview)}</div>
                                </div>
                                <div className="col-md-4">
                                    <div className="small text-muted">VAT + other tax</div>
                                    <div className="fw-semibold text-warning-emphasis">
                                        LKR {money(splitVatPreview + splitOtherTaxPreview)}
                                    </div>
                                </div>
                                <div className="col-md-4">
                                    <div className="small text-muted">After tax</div>
                                    <div className="fw-semibold text-success">LKR {money(enteredInvoiceTotal)}</div>
                                </div>
                            </div>
                            <div className="small text-muted mt-2">
                                VAT: LKR {money(splitVatPreview)} · Other tax: LKR {money(splitOtherTaxPreview)}
                            </div>
                        </div>
                    )}
                    <Form.Group className="mb-3">
                        <Form.Label>Components covered by this invoice</Form.Label>
                        <div className="border rounded p-3" style={{ maxHeight: 240, overflowY: "auto" }}>
                            {componentOptions.map((component) => {
                                const { name, amount } = component;
                                const selected = splitComponents.includes(name);
                                return (
                                    <div key={name} className="row align-items-center g-2 mb-2">
                                        <div className="col-md-6">
                                            <Form.Check
                                                type="checkbox"
                                                id={`split-component-${name}`}
                                                label={name}
                                                checked={selected}
                                                onChange={event => {
                                                    const checked = event.target.checked;
                                                    const nextNames = checked
                                                        ? [...splitComponents, name]
                                                        : splitComponents.filter(value => value !== name);
                                                    const nextApprovedTotal = decimalTotal(componentOptions
                                                        .filter(option => nextNames.includes(option.name))
                                                        .map(option => option.amount));
                                                    setSplitComponents(nextNames);
                                                    setSplitLineAmounts(current => {
                                                        const next = {};
                                                        componentOptions
                                                            .filter(option => nextNames.includes(option.name))
                                                            .forEach(option => {
                                                                next[option.name] = current[option.name] != null
                                                                    && splitComponents.includes(option.name)
                                                                    ? current[option.name]
                                                                    : (nextApprovedTotal > 0
                                                                        ? roundMoney(splitBeforeTaxPreview * option.amount / nextApprovedTotal)
                                                                        : 0);
                                                            });
                                                        return next;
                                                    });
                                                }}
                                            />
                                        </div>
                                        <div className="col-md-3 small text-muted">
                                            Approved: LKR {money(component.amount)}
                                        </div>
                                        <div className="col-md-3">
                                            <Form.Control
                                                aria-label={`${name} allocation before tax`}
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                disabled={!selected}
                                                value={selected
                                                    ? (splitLineAmounts[name] ?? suggestedAllocation(component))
                                                    : ""}
                                                onChange={event => setSplitLineAmounts(current => ({
                                                    ...current,
                                                    [name]: event.target.value,
                                                }))}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                            {componentOptions.length === 0 && <div className="text-muted">No components are available.</div>}
                        </div>
                        <div className="d-flex justify-content-between mt-2">
                            <Form.Text>Allocation amounts exclude VAT and other taxes.</Form.Text>
                            <strong className={Math.abs(splitAllocationRemaining) <= 0.01 ? "text-success" : "text-danger"}>
                                Allocated: LKR {money(splitAllocationTotal)} / Required: LKR {money(splitBeforeTaxPreview)}
                            </strong>
                        </div>
                        {Math.abs(splitAllocationRemaining) > 0.01 && (
                            <Form.Text className="text-danger">
                                {splitAllocationRemaining > 0
                                    ? `Add LKR ${money(splitAllocationRemaining)} to the selected components.`
                                    : `Reduce component allocations by LKR ${money(Math.abs(splitAllocationRemaining))}.`}
                            </Form.Text>
                        )}
                    </Form.Group>
                    <Form.Group>
                        <Form.Label>Additional invoice note (optional)</Form.Label>
                        <Form.Control as="textarea" rows={3} value={splitNotes} onChange={event => setSplitNotes(event.target.value)} />
                    </Form.Group>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowSplitInvoice(false)} disabled={isGenerating}>Cancel</Button>
                    <Button variant="warning" onClick={handleGenerateSplitInvoice} disabled={isGenerating || remainingInvoiceValue <= 0}>
                        Generate {invoiceTypeLabels[invoiceType]}
                    </Button>
                </Modal.Footer>
            </Modal>
            {/* Controls */}
            <div className="d-flex justify-content-between mb-4 no-print">
                <Button variant="secondary" onClick={() => navigate(-1)}>Back</Button>
                <div className="d-flex gap-2 align-items-center">
                    {project?.cargillsInquiry && (
                        <>
                            <Badge bg="info">Cargills {quotationTrackLabel} quotation</Badge>
                            <Button
                                size="sm"
                                variant="outline-primary"
                                onClick={() => navigate(`/projects/${projectId}/quotation?estimationType=${estimationType === "CARGILLS_MATERIALS" ? "CARGILLS_PANELS" : "CARGILLS_MATERIALS"}`)}
                            >
                                Open {estimationType === "CARGILLS_MATERIALS" ? "Panels" : "Materials"} quotation
                            </Button>
                        </>
                    )}
                    {activeTab === "quotation" && (
                        <>
                            <Form.Select
                                size="sm"
                                className="w-auto"
                                value={printFormat}
                                onChange={(e) => handlePrintFormatChange(e.target.value)}
                                aria-label="Quotation print format"
                            >
                                <option value={PRINT_FORMATS.ALL}>Show everything</option>
                                <option value={PRINT_FORMATS.COMPONENTS_ONLY}>Main components only</option>
                                <option value={PRINT_FORMATS.COMPONENTS_WITH_ITEMS}>Components + subcomponent names</option>
                                <option value={PRINT_FORMATS.TOTALS_ONLY}>Totals only</option>
                                <option value={PRINT_FORMATS.CUSTOM}>Custom</option>
                            </Form.Select>
                            <Dropdown autoClose="outside" align="end">
                                <Dropdown.Toggle size="sm" variant="outline-secondary">
                                    Customize print
                                </Dropdown.Toggle>
                                <Dropdown.Menu className="p-3" style={{ minWidth: 280 }}>
                                    {PRINT_OPTION_GROUPS.map((group, groupIndex) => (
                                        <div key={group.title} className={groupIndex > 0 ? "border-top mt-2 pt-2" : ""}>
                                            <div className="fw-semibold small text-muted mb-1">{group.title}</div>
                                            {group.options.map(([key, label]) => (
                                                <Form.Check
                                                    key={key}
                                                    type="checkbox"
                                                    id={`quotation-print-${key}`}
                                                    className="small mb-1"
                                                    label={label}
                                                    checked={!!printOptions[key]}
                                                    onChange={() => togglePrintOption(key)}
                                                />
                                            ))}
                                        </div>
                                    ))}
                                </Dropdown.Menu>
                            </Dropdown>
                            {!isFinalized && (
                                <Button variant="success" onClick={handleFinalize}>Finalize Quote</Button>
                            )}
                            {quotationPrintApprovalRequired && !quotationPrintApproved && isPrintApprover && (
                                <Button variant="outline-success" onClick={handleApprovePrint} disabled={approvingPrint}>
                                    {approvingPrint ? "Approving..." : "Approve Print/PDF"}
                                </Button>
                            )}
                            <Button
                                variant="primary"
                                onClick={handlePrint}
                                disabled={!quotationPrintApproved}
                                title={!quotationPrintApproved ? "Selected quotation print/PDF approvers must approve first" : ""}
                            >
                                Print / Save PDF
                            </Button>
                        </>
                    )}
                </div>
            </div>

            <ToastContainer position="top-right" autoClose={2500} hideProgressBar newestOnTop className="no-print" />

            <Tabs
                activeKey={activeTab}
                onSelect={(key) => setActiveTab(key || "quotation")}
                className="mb-3 no-print"
            >
                <Tab eventKey="quotation" title="Quotation" />
                <Tab eventKey="invoices" title={`Invoices (${activeInvoices.length})`} />
            </Tabs>

            {activeTab === "invoices" ? (
                <div className="no-print">
                    <div className="border rounded bg-white">
                        <div className="d-flex justify-content-between align-items-start gap-3 flex-wrap p-3 border-bottom">
                            <div>
                                <h5 className="mb-1">Invoice history</h5>
                                <div className="text-muted small">
                                    Every generated invoice is recorded here with its number, version, creator, timestamp, and total.
                                </div>
                                {hasActiveFinalInvoice && (
                                    <div className="small mt-1">
                                        Final invoices: <strong>LKR {money(finalInvoicedTotal)}</strong> of <strong>LKR {money(projectBillingTarget)}</strong>
                                        {remainingInvoiceValue > 0 ? ` · LKR ${money(remainingInvoiceValue)} remaining` : " · Fully invoiced"}
                                    </div>
                                )}
                            </div>
                            {canGenerateInvoice && (
                                <div className="d-flex gap-2 align-items-center">
                                    <Form.Select
                                        size="sm"
                                        className="w-auto"
                                        value={invoiceType}
                                        onChange={(e) => setInvoiceType(e.target.value)}
                                        aria-label="Invoice type to generate"
                                        disabled={isGenerating}
                                    >
                                        {availableInvoiceTypes.map(type => (
                                            <option key={type} value={type}>{invoiceTypeLabels[type]}</option>
                                        ))}
                                    </Form.Select>
                                    <Button variant="warning" size="sm" onClick={handleGenerateInvoice} disabled={isGenerating}>
                                        Generate {invoiceTypeLabels[invoiceType]}
                                    </Button>
                                </div>
                            )}
                        </div>
                        <div className="p-3">
                            {!isFinalized ? (
                                <Alert variant="warning" className="mb-0">
                                    Finalize the quotation before generating proforma, cash, or tax invoices.
                                </Alert>
                            ) : project?.cargillsInquiry && !companionFinalized ? (
                                <Alert variant="warning" className="mb-0">
                                    Finalize both the Materials and Panels quotations before generating an invoice. Every invoice will use their combined total.
                                </Alert>
                            ) : activeInvoices.length === 0 ? (
                                <div className="text-center text-muted py-5">
                                    No invoices generated yet.
                                </div>
                            ) : (
                                <Table responsive hover size="sm" className="align-middle mb-0">
                                    <thead className="table-light">
                                        <tr>
                                            <th>Invoice no</th>
                                            <th>Type</th>
                                            <th>Version</th>
                                            <th>Generated by</th>
                                            <th>Generated at</th>
                                            <th>Status</th>
                                            <th className="text-end">Total</th>
                                            <th className="text-end">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {[...activeInvoices]
                                            .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
                                            .map(invoice => {
                                                const type = getInvoiceDocumentType(invoice);
                                                return (
                                                    <tr key={invoice.id}>
                                                        <td className="fw-semibold">{getInvoiceDocumentNumber(invoice) || "-"}</td>
                                                        <td><Badge bg={invoiceTypeVariant(invoice)}>{invoiceTypeLabels[type] || type}</Badge></td>
                                                        <td>{invoice.documentVersion || 1}</td>
                                                        <td>{invoice.createdBy || "system"}</td>
                                                        <td>{formatDateTime(invoice.createdAt)}</td>
                                                        <td><Badge bg={statusVariant(invoice.status)}>{invoice.status || "PENDING"}</Badge></td>
                                                        <td className="text-end">LKR {money(invoice.totalAmount)}</td>
                                                        <td className="text-end">
                                                            <Button
                                                                size="sm"
                                                                variant="outline-primary"
                                                                onClick={() => navigate(`/invoices/${invoice.id}?type=${type}`)}
                                                            >
                                                                View
                                                            </Button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                    </tbody>
                                </Table>
                            )}
                        </div>
                    </div>
                </div>
            ) : (
                <>
                    {isFinalized && <Alert variant="success" className="no-print">This quotation is finalized and locked.</Alert>}
                    {project?.cargillsInquiry && (
                        <Alert variant="info" className="no-print">
                            This is the {quotationTrackLabel} quotation in the Cargills method. It is approved and finalized separately; the invoice total combines this quotation with the other track.
                        </Alert>
                    )}
                    {quotationPrintApprovalRequired && !quotationPrintApproved && (
                        <Alert variant="warning" className="no-print">
                            Quotation print/PDF approval is pending. The quotation can be reviewed here, but printing and saving as PDF are locked until the selected approver rule is satisfied.
                        </Alert>
                    )}
                    {quotationPrintApprovalRequired && quotationPrintApproved && (
                        <Alert variant="success" className="no-print">
                            Print/PDF approved by {estimation.quotationPrintApprovedBy || "-"}.
                        </Alert>
                    )}

                    <ReportLayout
                        title={project?.cargillsInquiry ? `${quotationTrackLabel} Quotation` : "Quotation"}
                        orientation="portrait"
                        subtitle={`${subtitleParts.join(" | ")} - v${estimation.version || 1}`}
                    >
                <div className="mb-4 d-flex justify-content-between gap-4">
                    <div style={{ maxWidth: "55%" }}>
                        <div className="fw-bold text-uppercase mb-2">Bill To</div>
                        {customer ? (
                            <>
                                <div className="fw-bold">{customer.comName || customer.name}</div>
                                <div>{customer.pAddr || customer.address}</div>
                                <div>{customer.pContact || customer.contactNo}</div>
                                <div>{customer.email || customer.comEmail}</div>
                                {customer.vatNumber && <div><strong>VAT No:</strong> {customer.vatNumber}</div>}
                            </>
                        ) : "Customer Details Not Available"}
                    </div>
                    <div className="text-end" style={{ minWidth: 240 }}>
                        <div><strong>Date:</strong> {formatDate(today)}</div>
                        <div><strong>Valid Until:</strong> {formatDate(validUntil)}</div>
                        <div><strong>Inquiry No:</strong> {inquiryRef}</div>
                        <div><strong>Job No:</strong> {jobRef}</div>
                    </div>
                </div>

                {showQuotationLines && (
                    <Table bordered size="sm">
                        <thead className="table-light">
                            <tr>
                                <th>Description</th>
                                {showQuotationQtyColumn && (
                                    <th className="text-end" style={{ width: "100px" }}>Qty</th>
                                )}
                                {showQuotationUnitColumn && (
                                    <th className="text-end" style={{ width: "90px" }}>Unit</th>
                                )}
                                {showQuotationUnitPriceColumn && (
                                    <th className="text-end" style={{ width: "150px" }}>Unit Price</th>
                                )}
                                {showQuotationTotalColumn && (
                                    <th className="text-end" style={{ width: "150px" }}>Total</th>
                                )}
                            </tr>
                        </thead>
                        <tbody>
                            {estimation.components?.map((comp, idx) => (
                                <React.Fragment key={idx}>
                                    {printOptions.showComponents && (
                                        <tr className="table-secondary">
                                            <td><strong>{componentLabel(comp)}</strong></td>
                                            {showQuotationQtyColumn && <td />}
                                            {showQuotationUnitColumn && <td />}
                                            {showQuotationUnitPriceColumn && <td />}
                                            {showQuotationTotalColumn && (
                                                <td className="text-end fw-bold">
                                                    {printOptions.showComponentPrices ? money(componentAmount(comp, estimation.includeDelivery !== false, estimation.includeFreight !== false)) : ""}
                                                </td>
                                            )}
                                        </tr>
                                    )}
                                    {printOptions.showItems && aggregateItems(comp.items, componentQuantity(comp)).map((item, i) => (
                                        <tr key={item.key || `${idx}-${i}`}>
                                            <td className="ps-4">{itemDescription(item)}</td>
                                            {showQuotationQtyColumn && (
                                                <td className="text-end">{printOptions.showItemQuantities ? formatQuantity(item.quantity) : ""}</td>
                                            )}
                                            {showQuotationUnitColumn && (
                                                <td className="text-end">{printOptions.showItemUnits ? item.unit || "-" : ""}</td>
                                            )}
                                            {showQuotationUnitPriceColumn && (
                                                <td className="text-end">{printOptions.showItemUnitPrices ? money(item.estUnitCost) : ""}</td>
                                            )}
                                            {showQuotationTotalColumn && (
                                                <td className="text-end">{printOptions.showItemTotals ? money((item.quantity || 0) * (item.estUnitCost || 0)) : ""}</td>
                                            )}
                                        </tr>
                                    ))}
                                </React.Fragment>
                            ))}
                        </tbody>
                    </Table>
                )}

                {showQuotationTotalsTable && (
                <Table bordered size="sm" className={showQuotationLines ? "mt-3" : ""}>
                    <tfoot>
                        {printOptions.showSubtotal && (
                        <tr>
                            <td className="text-end fw-bold">Subtotal</td>
                            <td className="text-end" style={{ width: "150px" }}>{money(quoteTotals.subtotal)}</td>
                        </tr>
                        )}
                        {printOptions.showDiscount && quoteTotals.discountAmount > 0 && (
                            <tr>
                                <td className="text-end">Discount ({estimation.discountPercent || 0}%)</td>
                                <td className="text-end">-{money(quoteTotals.discountAmount)}</td>
                            </tr>
                        )}
                        {printOptions.showVat && quoteTotals.vatAmount > 0 && (
                            <tr>
                                <td className="text-end">VAT ({estimation.vatPercent}%)</td>
                                <td className="text-end">{money(quoteTotals.vatAmount)}</td>
                            </tr>
                        )}
                        {printOptions.showOtherTax && quoteTotals.taxAmount > 0 && (
                            <tr>
                                <td className="text-end">Other Tax ({estimation.taxPercent}%)</td>
                                <td className="text-end">{money(quoteTotals.taxAmount)}</td>
                            </tr>
                        )}
                        {printOptions.showGrandTotal && (
                        <tr className="table-active fw-bold fs-5">
                            <td className="text-end">GRAND TOTAL</td>
                            <td className="text-end">{money(quoteTotals.grandTotal)}</td>
                        </tr>
                        )}
                    </tfoot>
                </Table>
                )}

                {(printOptions.showNotes && estimation.customNote) && (
                    <div className="mt-4 p-3 bg-light border rounded no-print-bg">
                        <strong>Notes:</strong>
                        <p className="mb-0 small" style={{ whiteSpace: "pre-wrap" }}>{estimation.customNote}</p>
                    </div>
                )}

                {printOptions.showTerms && (
                <div className="mt-4">
                    <strong>Terms & Conditions:</strong>
                    {estimation.terms && estimation.terms.length > 0 ? (
                        <Table size="sm" className="mt-2" bordered>
                            <tbody>
                                {estimation.terms.map((t, idx) => (
                                    <tr key={idx}>
                                        <td style={{ width: "30%", fontWeight: "bold", fontSize: "0.9rem" }}>{t.label}</td>
                                        <td style={{ fontSize: "0.9rem" }}>{t.value}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
                    ) : (
                        <ul className="small text-muted mt-2">
                            <li>This quotation is valid for 30 days from the date of issue.</li>
                            <li>Payment terms: 50% advance, 50% upon completion.</li>
                            <li>Delivery timeline: Subject to material availability.</li>
                        </ul>
                    )}
                </div>
                )}

                {printOptions.showSignatures && (
                <div className="mt-5 d-flex justify-content-between gap-5">
                    <div style={{ width: "45%" }}>
                        <div className="border-top pt-2 small text-muted">Prepared By</div>
                    </div>
                    <div style={{ width: "45%" }}>
                        <div className="border-top pt-2 small text-muted">Accepted By / Date</div>
                    </div>
                </div>
                )}
                    </ReportLayout>
                </>
            )}
        </div>
    );
};

export default QuotationPrint;
