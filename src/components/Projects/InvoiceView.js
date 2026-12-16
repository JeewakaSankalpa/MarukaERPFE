import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams, useNavigate, useSearchParams } from "react-router-dom";
import api from "../../api/api";
import { Button, Spinner, Badge, Form, Dropdown, Modal } from "react-bootstrap";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import logo from "../../assets/logo.jpeg";
import { useAuth } from "../../context/AuthContext";
import { confirmAction } from "../../utils/brandedDialogs";
import { invoicePaymentDisplay } from "./invoicePaymentDisplay";

const money = (value) => Number(value || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

const formatQuantity = (value) => {
    if (value === "" || value == null) return "";
    const number = Number(value || 0);
    return Number.isFinite(number) ? number.toLocaleString("en-US", { maximumFractionDigits: 6 }) : "";
};

const decimalTotal = (values = []) =>
    values.reduce((sum, value) => sum + Math.round(Number(value || 0) * 100), 0) / 100;

const formatDate = (value) => {
    if (!value) return "-";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return String(value);
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const day = String(parsed.getDate()).padStart(2, "0");
    return `${month}/${day}/${parsed.getFullYear()}`;
};

const formatDateTime = (value) => {
    if (!value) return "-";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleString("en-GB", {
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const DOC_TYPES = {
    PROFORMA: "proforma",
    NORMAL: "normal",
    TAX: "tax",
};

const DOC_TYPE_OPTIONS = [
    { value: DOC_TYPES.PROFORMA, label: "Proforma Invoice", field: "proformaInvoiceNumber" },
    { value: DOC_TYPES.NORMAL, label: "Cash Invoice", field: "normalInvoiceNumber" },
    { value: DOC_TYPES.TAX, label: "Tax Invoice", field: "taxInvoiceNumber" },
];

export const PRINT_FORMATS = {
    ALL: "all",
    COMPONENTS_ONLY: "componentsOnly",
    COMPONENTS_WITH_ITEMS: "componentsWithItems",
    TOTALS_ONLY: "totalsOnly",
    CUSTOM: "custom",
    CUSTOM_LINES: "customLines",
    CARGILLS_CUSTOM_LINES: "cargillsCustomLines",
};

const PROTECTED_CARGILLS_OPTIONS = new Set([
    "showSubtotal",
    "showVat",
    "showOtherTax",
    "showTotalAmount",
    "showPayments",
    "showTotalDue",
    "showSignatures",
]);

const createCustomLine = (line = {}) => ({
    key: line.key || `custom-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    itemCode: line.itemCode || "",
    description: line.description || "",
    quantity: line.quantity ?? "",
    unit: line.unit || "",
    unitPrice: line.unitPrice ?? "",
    total: line.total ?? "",
});

const customLineAmount = (line) =>
    Math.round(Number(line?.total || 0) * 100) / 100;

const customLineSignature = (lines = []) => JSON.stringify(lines.map((line) => ({
    itemCode: String(line.itemCode || "").trim(),
    description: String(line.description || "").trim(),
    quantity: Number(line.quantity),
    unit: String(line.unit || "").trim(),
    unitPrice: Math.round(Number(line.unitPrice) * 100) / 100,
    total: customLineAmount(line),
})));

export const TAX_PRINT_PRESETS = {
    [PRINT_FORMATS.ALL]: {
        showItemCode: true,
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
        showTotalAmount: true,
        showPayments: true,
        showTotalDue: true,
        showAmountWords: true,
        showModeOfPayment: true,
        showCustomerRef: true,
        showTerms: true,
        showNotes: true,
        showSignatures: true,
    },
    [PRINT_FORMATS.COMPONENTS_ONLY]: {
        showItemCode: true,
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
        showTotalAmount: true,
        showPayments: true,
        showTotalDue: true,
        showAmountWords: true,
        showModeOfPayment: true,
        showCustomerRef: true,
        showTerms: true,
        showNotes: true,
        showSignatures: true,
    },
    [PRINT_FORMATS.COMPONENTS_WITH_ITEMS]: {
        showItemCode: true,
        showComponents: true,
        showComponentPrices: true,
        showItems: true,
        showItemQuantities: true,
        showItemUnits: true,
        showItemUnitPrices: false,
        showItemTotals: false,
        showSubtotal: true,
        showDiscount: true,
        showVat: true,
        showOtherTax: true,
        showTotalAmount: true,
        showPayments: true,
        showTotalDue: true,
        showAmountWords: true,
        showModeOfPayment: true,
        showCustomerRef: true,
        showTerms: true,
        showNotes: true,
        showSignatures: true,
    },
    [PRINT_FORMATS.TOTALS_ONLY]: {
        showItemCode: false,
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
        showTotalAmount: true,
        showPayments: true,
        showTotalDue: true,
        showAmountWords: true,
        showModeOfPayment: true,
        showCustomerRef: true,
        showTerms: true,
        showNotes: true,
        showSignatures: true,
    },
};

export const resolveTaxPrintOptions = (format, savedOptions) => {
    if (TAX_PRINT_PRESETS[format]) return { ...TAX_PRINT_PRESETS[format] };
    if (format === PRINT_FORMATS.CUSTOM) {
        return { ...TAX_PRINT_PRESETS[PRINT_FORMATS.ALL], ...(savedOptions || {}) };
    }
    return { ...(savedOptions || {}) };
};

export const normalizePrintVisibility = (visibility) => Object.fromEntries(
    Object.entries(visibility || {}).filter(([, value]) => typeof value === "boolean")
);

export const togglePrintVisibilityValue = (visibility, key) => {
    const normalized = normalizePrintVisibility(visibility);
    return { ...normalized, [key]: normalized[key] === false };
};

const TAX_PRINT_OPTION_GROUPS = [
    {
        title: "Main components",
        options: [
            ["showItemCode", "Item codes"],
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
            ["showTotalAmount", "Total amount"],
            ["showPayments", "Payments"],
            ["showTotalDue", "Total due"],
            ["showAmountWords", "Amount in words"],
            ["showModeOfPayment", "Mode of payment"],
            ["showCustomerRef", "Customer reference"],
            ["showTerms", "Terms"],
            ["showNotes", "Notes"],
            ["showSignatures", "Signatures"],
        ],
    },
];

const getAvailableDocTypes = (invoice) =>
    DOC_TYPE_OPTIONS.filter(option => Boolean(invoice?.[option.field]));

const fallbackCompany = {
    name: "Maruka Technologies (Pvt) Ltd",
    address: "558/7 ,  Sethsiri Place\nPannipitiya, Sri Lanka  10230",
    email: "rohan@maruka.lk",
    phone: "",
    tin: "",
};

const bankDetails = [
    ["Acc Name", "Maruka Technologies (Pvt) Ltd"],
    ["Acc Number", "008710002399"],
    ["Bank Name", "Sampath Bank"],
    ["Branch", "Pannipitiya"],
];

const componentQuantity = (component) => Math.max(1, Number(component?.quantity || 1) || 1);

const componentAmount = (component, includeDelivery = true, includeFreight = true) => {
    if (component?.lineTotalBeforeTax != null) {
        return Number(component.lineTotalBeforeTax || 0);
    }
    const qty = componentQuantity(component);
    const itemsSubtotal = (component?.items || []).reduce(
        (sum, item) => sum + Number(item?.estUnitCost || 0) * Number(item?.quantity || 0) * qty,
        0
    );
    if (component?.items?.length) {
        const overheadAmount = itemsSubtotal * (Number(component?.overheadPercent || 0) / 100);
        const baseForMargin = itemsSubtotal + overheadAmount;
        const marginAmount = baseForMargin * (Number(component?.marginPercent || 0) / 100);
        const delivery = includeDelivery ? Number(component?.deliveryCost || 0) * qty : 0;
        const freight = includeFreight ? Number(component?.freightCost || 0) * qty : 0;
        return baseForMargin + marginAmount + delivery + freight;
    }
    return Number(component?.lineTotalBeforeTax ?? component?.subtotalWithMargin ?? component?.itemsSubtotal ?? 0);
};

const quotationComponentAmount = (component, includeDelivery = true, includeFreight = true) => {
    const qty = componentQuantity(component);
    const itemsSubtotal = (component?.items || []).reduce((sum, item) => {
        const unit = Number(item?.unitPrice ?? item?.unitCost ?? 0);
        return sum + unit * Number(item?.quantity || 0) * qty;
    }, 0);
    const marginAmount = itemsSubtotal * (Number(component?.marginPercent || 0) / 100);
    const delivery = includeDelivery ? Number(component?.deliveryCost || 0) * qty : 0;
    const freight = includeFreight ? Number(component?.freightCost || 0) * qty : 0;
    return itemsSubtotal + marginAmount + delivery + freight;
};

const componentLabel = (component) => {
    const qty = componentQuantity(component);
    return qty !== 1 ? `${component?.name || "Component"} x ${formatQuantity(qty)}` : (component?.name || "Component");
};

const splitLines = (value) => String(value || "")
    .split(/\r?\n|,/)
    .map((line) => line.trim())
    .filter(Boolean);

const getInvoiceGroups = (items = []) => {
    const groups = new Map();

    items.forEach((item, index) => {
        const description = item.description || "Item";
        const [prefix, ...rest] = description.split(":");
        const canGroup = rest.length > 0 && prefix.trim();
        const componentName = canGroup ? prefix.trim() : "Items";
        const itemName = canGroup ? rest.join(":").trim() : description;

        if (!groups.has(componentName)) {
            groups.set(componentName, {
                key: item.componentId ? `component:${item.componentId}` : `legacy-component:${normalizeLineText(componentName)}`,
                description: componentName,
                quantity: 1,
                unitPrice: 0,
                total: 0,
                items: [],
            });
        }

        const group = groups.get(componentName);
        group.total += Number(item.total || 0);
        group.unitPrice = group.total;
        group.items.push({
            ...item,
            description: itemName || description,
            key: item.id ? `item:${item.id}` : `${componentName}-${index}`,
        });
    });

    return Array.from(groups.values());
};

const cleanDescription = (description) => {
    const value = String(description || "Item");
    const parts = value.split(":");
    return parts.length > 1 ? parts.slice(1).join(":").trim() || value : value;
};

const normalizeLineText = (value) => String(value || "").trim().replace(/\s+/g, " ").toLowerCase();

const aggregateLineItems = (items = [], options = {}) => {
    const groups = new Map();
    const getDescription = options.getDescription || ((item) => item.description || item.productNameSnapshot || item.productId || "Item");
    const getUnitPrice = options.getUnitPrice || ((item) => Number(item.unitPrice ?? item.estUnitCost ?? 0));
    const getQuantity = options.getQuantity || ((item) => Number(item.quantity || 0));
    const getTotal = options.getTotal || ((item) => Number(item.total ?? (Number(item.quantity || 0) * getUnitPrice(item))));
    const getKey = options.getKey || ((item) => item.productId
        ? `product:${item.productId}`
        : `manual:${normalizeLineText(getDescription(item))}:${Number(getUnitPrice(item) || 0)}`);

    items.forEach((item, index) => {
        if (Number(item?.quantity || 0) <= 0) {
            return;
        }

        const description = getDescription(item);
        const quantity = getQuantity(item);
        const total = getTotal(item);
        const key = getKey(item);

        if (!groups.has(key)) {
            groups.set(key, {
                ...item,
                key,
                description,
                quantity,
                unitPrice: quantity > 0 ? total / quantity : Number(getUnitPrice(item) || 0),
                total,
            });
            return;
        }

        const group = groups.get(key);
        group.quantity += quantity;
        group.total += total;
        if (group.quantity > 0) {
            group.unitPrice = group.total / group.quantity;
        }
    });

    return Array.from(groups.values());
};

const titleCase = (value) => value
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const integerToWords = (value) => {
    const ones = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
        "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
    const tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

    if (value === 0) return "zero";
    if (value < 20) return ones[value];
    if (value < 100) return `${tens[Math.floor(value / 10)]}${value % 10 ? ` ${ones[value % 10]}` : ""}`;
    if (value < 1000) {
        return `${ones[Math.floor(value / 100)]} hundred${value % 100 ? ` ${integerToWords(value % 100)}` : ""}`;
    }
    if (value < 100000) {
        return `${integerToWords(Math.floor(value / 1000))} thousand${value % 1000 ? ` ${integerToWords(value % 1000)}` : ""}`;
    }
    if (value < 10000000) {
        return `${integerToWords(Math.floor(value / 100000))} lakh${value % 100000 ? ` ${integerToWords(value % 100000)}` : ""}`;
    }
    return `${integerToWords(Math.floor(value / 10000000))} crore${value % 10000000 ? ` ${integerToWords(value % 10000000)}` : ""}`;
};

const amountToWords = (value) => {
    const amount = Number(value || 0);
    const rupees = Math.floor(amount);
    const cents = Math.round((amount - rupees) * 100);
    const rupeeText = `${titleCase(integerToWords(rupees))} Rupees`;
    return cents ? `${rupeeText} And Cents ${titleCase(integerToWords(cents))} Only` : `${rupeeText} Only`;
};

const numberValue = (value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
};

const getCustomerLines = (customer) => {
    if (!customer) return ["N/A"];
    return [
        customer.comName || customer.name,
        ...(splitLines(customer.comAddress || customer.pAddr || customer.address)),
        customer.comContactNumber || customer.pContact || customer.contactNo,
        customer.comEmail || customer.email,
        customer.vatNumber ? `VAT No. ${customer.vatNumber}` : null,
    ].filter(Boolean);
};

const getCustomerPhone = (customer) =>
    customer?.comContactNumber || customer?.pContact || customer?.contactNo || "";

const TaxPartyRow = ({ label, children }) => (
    <div className="tax-party-row">
        <span className="tax-label">{label}</span>
        <span className="tax-party-value">{children}</span>
    </div>
);

const formatTermEntry = (term) => {
    const label = term?.label || term?.category || "";
    const value = term?.value || term?.content || term?.description || "";
    if (label && value) return `${label}: ${value}`;
    return label || value;
};

const getTermValueByLabel = (terms = [], labels = []) => {
    const normalizedLabels = labels.map(normalizeLineText);
    const match = terms.find((term) => {
        const label = normalizeLineText(term?.label || term?.category || term?.description || "");
        return normalizedLabels.some((needle) => label.includes(needle));
    });
    return match ? formatTermEntry(match) : "";
};

const getSnapshotCustomer = (invoice) => ({
    comName: invoice?.customerNameSnapshot,
    name: invoice?.customerNameSnapshot,
    comEmail: invoice?.customerEmailSnapshot,
    email: invoice?.customerEmailSnapshot,
    comAddress: invoice?.customerAddressSnapshot,
    address: invoice?.customerAddressSnapshot,
    comContactNumber: invoice?.customerPhoneSnapshot,
});

const buildDisplayInvoiceNumber = (rawNumber, docType) => {
    if (docType === DOC_TYPES.TAX) return rawNumber || "-";

    const prefix = docType === DOC_TYPES.PROFORMA
        ? "MT/PI/"
        : docType === DOC_TYPES.NORMAL
            ? "MT/CINV/"
            : "MT/INV/";
    if (!rawNumber) return prefix;
    if (rawNumber.startsWith(prefix)) return rawNumber;
    if (rawNumber.startsWith("MT/PI/") || rawNumber.startsWith("MT/CINV/") || rawNumber.startsWith("MT/INV/")) {
        return `${prefix}${rawNumber.split("/").pop()}`;
    }
    const suffix = rawNumber.match(/(\d+)\s*$/)?.[1];
    return suffix ? `${prefix}${suffix}` : rawNumber;
};

const getStatusVariant = (status) => {
    switch (status) {
        case "PAID": return "success";
        case "PENDING": return "warning";
        case "PARTIALLY_PAID": return "warning";
        case "CANCELLATION_PENDING": return "warning";
        case "CANCELLED": return "danger";
        default: return "secondary";
    }
};

const InvoiceView = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const [loading, setLoading] = useState(true);
    const [invoice, setInvoice] = useState(null);
    const [issuanceLineage, setIssuanceLineage] = useState([]);
    const [paymentReversalRequests, setPaymentReversalRequests] = useState([]);
    const [paymentSummary, setPaymentSummary] = useState(null);
    const [project, setProject] = useState(null);
    const [customer, setCustomer] = useState(null);
    const [quotation, setQuotation] = useState(null);
    const [payments, setPayments] = useState([]);
    const [estimation, setEstimation] = useState(null);
    const [deliverySchedule, setDeliverySchedule] = useState(null);
    const [settings, setSettings] = useState({});
    const [poDraft, setPoDraft] = useState("");
    const [notesDraft, setNotesDraft] = useState("");
    const [customerPhoneDraft, setCustomerPhoneDraft] = useState("");
    const [savingPo, setSavingPo] = useState(false);
    const [savingNotes, setSavingNotes] = useState(false);
    const [savingCustomerPhone, setSavingCustomerPhone] = useState(false);
    const [refreshingInvoice, setRefreshingInvoice] = useState(false);
    const [savingPrintLayout, setSavingPrintLayout] = useState(false);
    const [showReopenFormatModal, setShowReopenFormatModal] = useState(false);
    const [reopeningFormat, setReopeningFormat] = useState(false);
    const [recordingPrint, setRecordingPrint] = useState(false);
    const [previewPrintEntry, setPreviewPrintEntry] = useState(null);
    const [taxPrintState, setTaxPrintState] = useState(() => ({
        format: PRINT_FORMATS.ALL,
        options: resolveTaxPrintOptions(PRINT_FORMATS.ALL),
    }));
    const taxPrintFormat = taxPrintState.format;
    const taxPrintOptions = taxPrintState.options;
    const [taxVisibility, setTaxVisibility] = useState({});
    const [, setPrintDraftDirty] = useState(false);
    const [customLines, setCustomLines] = useState([]);
    const [savingCustomLines, setSavingCustomLines] = useState(false);
    const [showCancellationModal, setShowCancellationModal] = useState(false);
    const [cancellationReason, setCancellationReason] = useState("");
    const [cancellationBusy, setCancellationBusy] = useState(false);
    const [cancellationPaymentCandidates, setCancellationPaymentCandidates] = useState([]);
    const [cancellationPaymentSelections, setCancellationPaymentSelections] = useState({});
    const [cancellationPaymentReasons, setCancellationPaymentReasons] = useState({});
    const [cancellationPaymentsLoading, setCancellationPaymentsLoading] = useState(false);
    const [creditNote, setCreditNote] = useState(null);
    const { role, projectRoles } = useAuth();
    const rolesHeader = useMemo(() => [role, ...(Array.isArray(projectRoles) ? projectRoles : [])]
        .filter(Boolean)
        .join(","), [role, projectRoles]);
    const isAdmin = ["ADMIN", "SUPER_ADMIN"].includes(String(role || "").toUpperCase());
    const canApproveCancellation = ["MD", "ADMIN", "SUPER_ADMIN"].includes(
        String(role || "").toUpperCase().replace(/^ROLE_/, "")
    );
    const isHistoricalCancelledInvoice = invoice?.status === "CANCELLED";
    const currentUsername = localStorage.getItem("username") || "";
    const isRecordedCreator = Boolean(currentUsername)
        && String(invoice?.createdBy || "").toLowerCase() === currentUsername.toLowerCase();
    const printApproved = Boolean(invoice?.printApprovedAt);

    const selectedType = searchParams.get("type") || DOC_TYPES.PROFORMA;
    const isProforma = selectedType === DOC_TYPES.PROFORMA;
    const isFinalInvoiceType = selectedType === DOC_TYPES.NORMAL || selectedType === DOC_TYPES.TAX;
    const currentPrintLayout = invoice?.printLayouts?.[selectedType];
    const isPrintLayoutLocked = isFinalInvoiceType && currentPrintLayout?.locked === true;
    const canEditPrintLayout = !isPrintLayoutLocked && !isHistoricalCancelledInvoice;
    const usesCustomLines = [PRINT_FORMATS.CUSTOM_LINES, PRINT_FORMATS.CARGILLS_CUSTOM_LINES].includes(taxPrintFormat);
    const customLinesTotal = decimalTotal(customLines.map(customLineAmount));
    const protectedSupplyValue = numberValue(invoice?.subtotal);
    const customLinesComplete = customLines.length > 0 && customLines.every((line) =>
        String(line.description || "").trim()
        && Number(line.quantity) > 0
        && line.unitPrice !== ""
        && Number.isFinite(Number(line.unitPrice))
        && line.total !== ""
        && Number.isFinite(Number(line.total)));
    const customLinesMatch = customLinesComplete
        && Math.round(customLinesTotal * 100) === Math.round(protectedSupplyValue * 100);
    const customLinesSaved = usesCustomLines
        && customLineSignature(customLines) === customLineSignature(currentPrintLayout?.customLines || []);
    const currentPrintAuditEntries = Array.isArray(invoice?.printAuditTrail)
        ? invoice.printAuditTrail.filter(entry => entry.documentType === selectedType)
        : [];
    const lastPrintEntry = currentPrintAuditEntries.slice().reverse().find(entry => entry.action === "PRINTED");

    useEffect(() => {
        const fetchData = async () => {
            try {
                setPaymentSummary(null);
                const invRes = await api.get(`/invoices/${id}`);
                setInvoice(invRes.data);
                try {
                    const lineageRes = await api.get(`/invoices/${id}/lineage`);
                    setIssuanceLineage(Array.isArray(lineageRes.data) ? lineageRes.data : []);
                } catch (lineageError) {
                    setIssuanceLineage([invRes.data]);
                }
                try {
                    const reversalRes = await api.get(`/invoices/${id}/payment-reversal-requests`);
                    setPaymentReversalRequests(Array.isArray(reversalRes.data) ? reversalRes.data : []);
                } catch (reversalError) {
                    setPaymentReversalRequests([]);
                }
                if (invRes.data.status !== "CANCELLED") {
                    try {
                        const summaryRes = await api.get(`/invoices/${id}/payment-summary`);
                        setPaymentSummary(summaryRes.data);
                    } catch (summaryError) {
                        if (invRes.data.splitInvoice) throw summaryError;
                        // The invoice response also contains the authoritative paid amount.
                    }
                }
                setPoDraft(invRes.data.poNumber || "");
                setNotesDraft(invRes.data.notes || "");

                try {
                    const settingsRes = await api.get("/admin/config");
                    setSettings(settingsRes.data || {});
                } catch (settingsErr) {
                    console.warn("Could not fetch invoice company profile", settingsErr);
                }

                if (invRes.data.quotationId) {
                    try {
                        const quoteRes = await api.get(`/quotations/${invRes.data.quotationId}`);
                        setQuotation(quoteRes.data);
                    } catch (quoteErr) {
                        console.warn("Could not fetch source quotation", quoteErr);
                    }
                }

                if (invRes.data.projectId) {
                    if ((invRes.data.estimationIds || []).length > 1) {
                        setEstimation(null);
                    } else {
                        try {
                            const estRes = await api.get(`/estimations/by-project/${invRes.data.projectId}`);
                            setEstimation(estRes.data);
                        } catch (estErr) {
                            console.warn("Could not fetch source estimation", estErr);
                        }
                    }

                    const projRes = await api.get(`/projects/${invRes.data.projectId}`);
                    setProject(projRes.data);

                    try {
                        const deliveryRes = await api.get(`/projects/${invRes.data.projectId}/delivery`);
                        setDeliverySchedule(deliveryRes.data || null);
                    } catch (deliveryErr) {
                        console.warn("Could not fetch delivery schedule", deliveryErr);
                    }

                    if (projRes.data.customerId) {
                        const custRes = await api.get(`/customer/${projRes.data.customerId}`);
                        setCustomer(custRes.data);
                    }

                    try {
                        const payRes = await api.get(`/project-accounts/${invRes.data.projectId}/payments`);
                        setPayments(payRes.data || []);
                    } catch (payErr) {
                        console.warn("Could not fetch payments for project", payErr);
                    }
                }
            } catch (error) {
                console.error("Failed to load invoice", error);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [id]);

    useEffect(() => {
        if (!invoice) return;
        setCustomerPhoneDraft(invoice.customerPhoneSnapshot || getCustomerPhone(customer) || "");
    }, [invoice, customer]);

    useEffect(() => {
        if (!invoice?.id) return;
        const availableTypes = getAvailableDocTypes(invoice);
        const fallbackType = invoice.downloadDocumentType || availableTypes[0]?.value;
        if (!fallbackType || availableTypes.some(option => option.value === selectedType)) return;

        const params = new URLSearchParams(searchParams);
        params.set("type", fallbackType);
        setSearchParams(params, { replace: true });
    }, [invoice, searchParams, selectedType, setSearchParams]);

    useEffect(() => {
        const layout = invoice?.printLayouts?.[selectedType];
        if (!layout) {
            setTaxPrintState({ format: PRINT_FORMATS.ALL, options: resolveTaxPrintOptions(PRINT_FORMATS.ALL) });
            setCustomLines([]);
            setTaxVisibility({});
            setPrintDraftDirty(false);
            return;
        }
        if ((layout.locked && isFinalInvoiceType) || [PRINT_FORMATS.CUSTOM_LINES, PRINT_FORMATS.CARGILLS_CUSTOM_LINES].includes(layout.printFormat)) {
            const format = layout.printFormat || PRINT_FORMATS.CUSTOM;
            setTaxPrintState({
                format,
                options: {
                    ...(layout.locked ? {} : TAX_PRINT_PRESETS[PRINT_FORMATS.ALL]),
                    ...(layout.printOptions || {}),
                    ...(!layout.locked && [PRINT_FORMATS.CUSTOM_LINES, PRINT_FORMATS.CARGILLS_CUSTOM_LINES].includes(layout.printFormat) ? { showSignatures: true } : {}),
                },
            });
        }
        setCustomLines((layout.customLines || []).map(createCustomLine));
        setTaxVisibility(normalizePrintVisibility(layout.visibility));
        setPrintDraftDirty(false);
    }, [invoice, selectedType, isFinalInvoiceType]);

    const groupedItems = useMemo(() => {
        if (invoice?.splitInvoice) {
            return getInvoiceGroups(invoice.items || []);
        }
        if (estimation?.components?.length) {
            return estimation.components.map((comp) => ({
                description: componentLabel(comp),
                quantity: componentQuantity(comp),
                unitPrice: componentQuantity(comp) > 0 ? componentAmount(comp, estimation.includeDelivery !== false, estimation.includeFreight !== false) / componentQuantity(comp) : componentAmount(comp, estimation.includeDelivery !== false, estimation.includeFreight !== false),
                total: componentAmount(comp, estimation.includeDelivery !== false, estimation.includeFreight !== false),
                items: aggregateLineItems(comp.items || [], {
                    getDescription: (item) => item.productNameSnapshot || item.description || item.productId,
                    getUnitPrice: (item) => Number(item.estUnitCost || 0),
                    getQuantity: (item) => Number(item.quantity || 0) * componentQuantity(comp),
                    getTotal: (item) => Number(item.quantity || 0) * componentQuantity(comp) * Number(item.estUnitCost || 0),
                }).map((item, idx) => ({
                    key: item.key || `${comp.name}-${idx}`,
                    productId: item.productId,
                    unit: item.unit,
                    description: item.description,
                    quantity: Number(item.quantity || 0),
                    unitPrice: Number(item.unitPrice || 0),
                    total: Number(item.total || 0),
                })),
            }));
        }

        return getInvoiceGroups(invoice?.items || []);
    }, [estimation, invoice]);

    const invoiceRows = useMemo(() => {
        if (isProforma) return groupedItems;
        if (invoice?.items?.length) {
            return aggregateLineItems(invoice.items, {
                getDescription: (item) => cleanDescription(item.description),
                getUnitPrice: (item) => Number(item.unitPrice || 0),
                getTotal: (item) => Number(item.total || 0),
                getKey: (item) => item.id ? `invoice-item:${item.id}` : `invoice:${normalizeLineText(cleanDescription(item.description))}`,
            }).map((item, idx) => ({
                key: item.id ? `invoice-item:${item.id}` : item.key || `invoice-item-${idx}`,
                id: item.id,
                description: item.description,
                quantity: item.quantity,
                unit: item.unit,
                unitPrice: Number(item.unitPrice || 0),
                total: Number(item.total || 0),
            }));
        }
        return groupedItems.flatMap((group, groupIdx) => {
            if (group.items?.length) {
                return group.items.map((item, itemIdx) => ({
                    key: `${groupIdx}-${itemIdx}`,
                    productId: item.productId,
                    unit: item.unit,
                    description: item.description,
                    quantity: item.quantity,
                    unitPrice: Number(item.unitPrice || 0),
                    total: Number(item.total || 0),
                }));
            }
            return [{
                key: `group-${groupIdx}`,
                description: group.description,
                quantity: group.quantity,
                unitPrice: Number(group.unitPrice || 0),
                total: Number(group.total || 0),
            }];
        });
    }, [groupedItems, invoice, isProforma]);

    const handleDocTypeChange = (value) => {
        const params = new URLSearchParams(searchParams);
        params.set("type", value);
        setSearchParams(params);
    };

    const handleSavePo = async () => {
        setSavingPo(true);
        try {
            const res = await api.patch(`/invoices/${id}/po-number`, { poNumber: poDraft });
            setInvoice(res.data);
            setPoDraft(res.data.poNumber || "");
            toast.success("PO number saved");
        } catch (error) {
            console.error("Failed to save PO number", error);
            toast.error("Failed to save PO number");
        } finally {
            setSavingPo(false);
        }
    };

    const handleSaveNotes = async () => {
        setSavingNotes(true);
        try {
            const res = await api.patch(`/invoices/${id}/notes`, { notes: notesDraft });
            setInvoice(res.data);
            setNotesDraft(res.data.notes || "");
            toast.success("Additional information saved");
        } catch (error) {
            console.error("Failed to save additional information", error);
            toast.error("Failed to save additional information");
        } finally {
            setSavingNotes(false);
        }
    };

    const handleSaveCustomerPhone = async () => {
        setSavingCustomerPhone(true);
        try {
            const res = await api.post(`/invoices/${id}/customer-phone`, { customerPhone: customerPhoneDraft });
            setInvoice(res.data);
            setCustomerPhoneDraft(res.data.customerPhoneSnapshot || getCustomerPhone(customer) || "");
            toast.success("Customer telephone saved");
        } catch (error) {
            console.error("Failed to save customer telephone", error);
            toast.error("Failed to save customer telephone");
        } finally {
            setSavingCustomerPhone(false);
        }
    };

    const handleRefreshInvoice = async () => {
        if (!await confirmAction({
            title: "Refresh invoice",
            message: "Refresh this invoice and allocate eligible advances to this issuance? Ambiguous payments require finance review.",
            confirmLabel: "Refresh invoice",
            tone: "warning",
        })) return;
        setRefreshingInvoice(true);
        try {
            const refreshConfig = { headers: { "X-Roles": rolesHeader } };
            let res;
            try {
                res = await api.post(`/invoices/${id}/refresh`, {}, refreshConfig);
            } catch (postError) {
                if (postError?.response?.status !== 405) {
                    throw postError;
                }
                res = await api.patch(`/invoices/${id}/refresh`, {}, refreshConfig);
            }
            setInvoice(res.data);
            setPaymentSummary(invoicePaymentDisplay(res.data));
            setPoDraft(res.data.poNumber || "");
            setNotesDraft(res.data.notes || "");
            setCustomerPhoneDraft(res.data.customerPhoneSnapshot || getCustomerPhone(customer) || "");
            if (res.data.allocationMessage) toast.info(res.data.allocationMessage, { autoClose: 10000 });
            else toast.success("Invoice refreshed");
        } catch (error) {
            console.error("Failed to refresh invoice", error);
            const status = error?.response?.status;
            const message = status === 405
                ? "Refresh endpoint is not available on the running backend. Restart/update the backend, then try again."
                : error.response?.data?.message || "Failed to refresh invoice";
            toast.error(message);
        } finally {
            setRefreshingInvoice(false);
        }
    };

    const currentPrintPayload = () => ({
        documentType: selectedType,
        printFormat: taxPrintFormat,
        printOptions: taxPrintOptions,
        customLines: usesCustomLines
            ? customLines.map((line) => ({
                itemCode: String(line.itemCode || "").trim(),
                description: String(line.description || "").trim(),
                quantity: Number(line.quantity),
                unit: String(line.unit || "").trim(),
                unitPrice: Number(line.unitPrice),
                total: customLineAmount(line),
            }))
            : [],
        visibility: taxVisibility,
    });

    const applyPrintLayoutFromInvoice = (updatedInvoice) => {
        const layout = updatedInvoice?.printLayouts?.[selectedType];
        if (!layout) return;
        const savedFormat = layout.printFormat || PRINT_FORMATS.CUSTOM;
        setTaxPrintState({ format: savedFormat, options: resolveTaxPrintOptions(savedFormat, layout.printOptions) });
        setCustomLines((layout.customLines || []).map(createCustomLine));
        setTaxVisibility(normalizePrintVisibility(layout.visibility));
    };

    const toggleTaxVisibility = (key) => {
        if (!key || usesCustomLines || !canEditPrintLayout) return;
        setPrintDraftDirty(true);
        setTaxVisibility((current) => togglePrintVisibilityValue(current, key));
    };

    const handleSaveCustomLines = async () => {
        if (!customLinesMatch) return;
        setSavingCustomLines(true);
        try {
            const res = await api.patch(`/invoices/${id}/custom-lines`, currentPrintPayload(), {
                headers: { "X-Roles": rolesHeader },
            });
            setInvoice(res.data);
            applyPrintLayoutFromInvoice(res.data);
            toast.success("Custom invoice lines saved");
        } catch (error) {
            console.error("Failed to save custom invoice lines", error);
            toast.error(error.response?.data?.message || "Custom lines were not saved. Check that their total matches the protected supply value.");
        } finally {
            setSavingCustomLines(false);
        }
    };

    const handleApplyPrintLayout = async () => {
        if (!isAdmin) return;
        setSavingPrintLayout(true);
        try {
            const res = await api.patch(`/invoices/${id}/print-layout`, {
                ...currentPrintPayload(),
                reason: "Admin applied invoice print format",
            }, { headers: { "X-Roles": rolesHeader } });
            setInvoice(res.data);
            applyPrintLayoutFromInvoice(res.data);
            toast.success("Print format version saved");
        } catch (error) {
            console.error("Failed to save print format", error);
            toast.error(error.response?.data?.message || "Failed to save print format");
        } finally {
            setSavingPrintLayout(false);
        }
    };

    const handlePrint = async () => {
        if (!printApproved) {
            toast.warn("An admin or super admin must approve this invoice before printing.");
            return;
        }
        setRecordingPrint(true);
        try {
            if (invoice.splitInvoice) {
                const summaryRes = await api.get(`/invoices/${id}/payment-summary`);
                setPaymentSummary(summaryRes.data);
            }
            const res = await api.post(`/invoices/${id}/print-events`, currentPrintPayload());
            setInvoice(res.data);
            applyPrintLayoutFromInvoice(res.data);
            setTimeout(() => window.print(), 0);
        } catch (error) {
            console.error("Failed to record invoice print", error);
            toast.error(error.response?.data?.message || "Could not record print audit. Print cancelled.");
        } finally {
            setRecordingPrint(false);
        }
    };

    const handleApprovePrint = async () => {
        try {
            const res = await api.post(`/invoices/${id}/approve-print`, { documentType: selectedType }, { headers: { "X-Roles": rolesHeader } });
            setInvoice(res.data);
            toast.success("Invoice approved for printing");
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to approve invoice printing");
        }
    };

    const handleReopenPrintFormat = async () => {
        setReopeningFormat(true);
        try {
            const res = await api.post(`/invoices/${id}/reopen-print-format`, { documentType: selectedType });
            setInvoice(res.data);
            applyPrintLayoutFromInvoice(res.data);
            setShowReopenFormatModal(false);
            toast.success("Format reopened. Apply the revision and approve it before printing.");
        } catch (error) {
            toast.error(error.response?.data?.message || "Could not reopen the print format");
        } finally {
            setReopeningFormat(false);
        }
    };

    const handleTaxPrintFormatChange = (value) => {
        let nextOptions;
        if (TAX_PRINT_PRESETS[value]) {
            nextOptions = resolveTaxPrintOptions(value);
        } else if (value === PRINT_FORMATS.CUSTOM) {
            const savedCustomOptions = currentPrintLayout?.printFormat === PRINT_FORMATS.CUSTOM
                ? currentPrintLayout.printOptions
                : undefined;
            nextOptions = resolveTaxPrintOptions(PRINT_FORMATS.CUSTOM, savedCustomOptions);
        } else if ([PRINT_FORMATS.CUSTOM_LINES, PRINT_FORMATS.CARGILLS_CUSTOM_LINES].includes(value)) {
            nextOptions = {
                ...Object.fromEntries(Object.keys(TAX_PRINT_PRESETS[PRINT_FORMATS.ALL]).map((key) => [key, false])),
                showSubtotal: true,
                showDiscount: true,
                showVat: true,
                showOtherTax: true,
                showTotalAmount: true,
                showPayments: true,
                showTotalDue: true,
                showSignatures: true,
            };
            setCustomLines((current) => current.length ? current : [createCustomLine()]);
        }
        setTaxPrintState({ format: value, options: nextOptions || {} });
    };

    const toggleTaxPrintOption = (key) => {
        if (usesCustomLines && PROTECTED_CARGILLS_OPTIONS.has(key)) return;
        setTaxPrintState((current) => ({
            format: usesCustomLines ? PRINT_FORMATS.CUSTOM_LINES : PRINT_FORMATS.CUSTOM,
            options: { ...current.options, [key]: !current.options[key] },
        }));
    };

    const updateCustomLine = (key, field, value) => {
        setCustomLines((current) => current.map((line) => line.key === key ? { ...line, [field]: value } : line));
    };

    const removeCustomLine = (key) => {
        setCustomLines((current) => current.filter((line) => line.key !== key));
    };

    const cancellationHeaders = { "X-Roles": rolesHeader, "X-User": currentUsername };

    const openCancellationDialog = async () => {
        setShowCancellationModal(true);
        setCancellationPaymentsLoading(true);
        try {
            const response = await api.get(`/invoices/${id}/cancellation-payment-candidates`);
            setCancellationPaymentCandidates(response.data || []);
            setCancellationPaymentSelections({});
            setCancellationPaymentReasons({});
        } catch (error) {
            setCancellationPaymentCandidates([]);
            toast.error(error.response?.data?.message || "Payment ownership could not be checked. Cancellation will require finance review.");
        } finally {
            setCancellationPaymentsLoading(false);
        }
    };

    const handleRequestCancellation = async () => {
        if (cancellationReason.trim().length < 5) {
            toast.warn("Enter a cancellation reason of at least 5 characters.");
            return;
        }
        const paymentReversals = cancellationPaymentCandidates
            .filter(candidate => cancellationPaymentSelections[`${candidate.paymentModel}:${candidate.paymentId}`])
            .map(candidate => ({
                paymentModel: candidate.paymentModel,
                paymentId: candidate.paymentId,
                reason: (cancellationPaymentReasons[`${candidate.paymentModel}:${candidate.paymentId}`] || "").trim(),
            }));
        if (paymentReversals.some(selection => selection.reason.length < 10)) {
            toast.warn("Enter a payment reversal reason of at least 10 characters for each selected payment.");
            return;
        }
        setCancellationBusy(true);
        try {
            const res = await api.post(`/invoices/${id}/cancellation-request`,
                { reason: cancellationReason.trim(), paymentReversals }, { headers: cancellationHeaders });
            setInvoice(res.data);
            setShowCancellationModal(false);
            setCancellationReason("");
            const latestAttempt = res.data.cancellationAttempts?.[res.data.cancellationAttempts.length - 1];
            toast.success(latestAttempt?.financialReviewRequired
                ? "Cancellation submitted. Finance review is required before final approval."
                : `Cancellation submitted for approval${latestAttempt?.paymentReversalRequestIds?.length ? " with payment reversal requests" : ""}.`);
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to request cancellation");
        } finally {
            setCancellationBusy(false);
        }
    };

    const handleApproveCancellation = async () => {
        const confirmed = await confirmAction({
            title: "Approve full Tax Invoice cancellation",
            message: "This permanently issues the full Credit Note and posts the GL reversal. It cannot be edited or deleted.",
            confirmLabel: "Approve and issue Credit Note",
            variant: "danger",
        });
        if (!confirmed) return;
        setCancellationBusy(true);
        try {
            const res = await api.post(`/invoices/${id}/cancellation-approval`, {}, { headers: cancellationHeaders });
            setCreditNote(res.data);
            const refreshedInvoice = await api.get(`/invoices/${id}`);
            setInvoice(refreshedInvoice.data);
            toast.success(`Credit Note ${res.data.creditNoteNumber} issued`);
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to approve cancellation");
        } finally {
            setCancellationBusy(false);
        }
    };

    const handleRejectCancellation = async () => {
        if (cancellationReason.trim().length < 5) {
            toast.warn("Enter a rejection reason of at least 5 characters.");
            return;
        }
        setCancellationBusy(true);
        try {
            const res = await api.post(`/invoices/${id}/cancellation-rejection`,
                { reason: cancellationReason.trim() }, { headers: cancellationHeaders });
            setInvoice(res.data);
            setShowCancellationModal(false);
            setCancellationReason("");
            toast.success("Cancellation request rejected");
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to reject cancellation");
        } finally {
            setCancellationBusy(false);
        }
    };

    const openCreditNote = async () => {
        try {
            const res = creditNote ? { data: creditNote } : await api.get(`/invoices/${id}/credit-note`);
            setCreditNote(res.data);
            navigate(`/invoices/${id}/credit-note`);
        } catch (error) {
            toast.error(error.response?.data?.message || "Credit Note is not available");
        }
    };

    const handleReissue = async () => {
        if (!window.confirm(`Create a new invoice issuance using ${invoice.taxInvoiceNumber || invoice.invoiceNumber}?`)) return;
        setCancellationBusy(true);
        try {
            const response = await api.post(`/invoices/${id}/reissue`);
            toast.success(`New invoice issuance ${response.data.id} created. Complete its normal approval workflow.`);
            navigate(`/invoices/${response.data.id}`);
        } catch (error) {
            toast.error(error.response?.data?.message || "Invoice reissuance could not be completed.");
        } finally {
            setCancellationBusy(false);
        }
    };

    if (loading) return <div className="text-center p-5"><Spinner animation="border" /></div>;
    if (!invoice) return <div className="text-center p-5">Invoice not found.</div>;
    if (invoice.splitInvoice && invoice.status !== "CANCELLED" && !paymentSummary) {
        return <div className="text-center p-5">Could not load this invoice's payment allocation. Please reload before printing.</div>;
    }

    const isTaxInvoice = selectedType === DOC_TYPES.TAX;
    const availableDocTypes = getAvailableDocTypes(invoice);
    const showTax = isProforma || isTaxInvoice;
    const documentTitle = isProforma ? "PROFORMA INVOICE:" : isTaxInvoice ? "TAX INVOICE NO:" : "INVOICE";
    const addressTitle = isProforma ? "ADDRESS" : "BILL TO";
    const rawDocumentNumber = isProforma
        ? invoice.proformaInvoiceNumber
        : isTaxInvoice
            ? invoice.taxInvoiceNumber
            : invoice.normalInvoiceNumber;
    const fallbackDocumentNumber = isTaxInvoice ? "" : invoice.invoiceNumber;
    const invoiceNo = buildDisplayInvoiceNumber(rawDocumentNumber || fallbackDocumentNumber, selectedType);
    const inquiryRef = project?.referenceNumber || project?.inquiryNumber || project?.id || invoice.projectId || "-";
    const jobRef = project?.jobNumber || "-";
    const paymentDisplay = invoicePaymentDisplay(invoice, paymentSummary);
    const totalReceived = paymentDisplay.paidAmount;
    const displayStatus = ["PENDING", "PARTIALLY_PAID", "PAID"].includes(invoice.status)
        && paymentDisplay.balanceDue !== null
        ? (totalReceived <= 0 ? "PENDING" : paymentDisplay.balanceDue === 0 ? "PAID" : "PARTIALLY_PAID")
        : invoice.status;
    const sourceVatTotal = numberValue(estimation?.computedVatAmount);
    const sourceOtherTaxTotal = numberValue(estimation?.computedTaxAmount);
    const invoiceDiscountAmount = numberValue(estimation?.computedDiscountAmount);
    const sourceDocumentTotal = numberValue(estimation?.computedGrandTotal);
    const invoiceVatTotal = numberValue(invoice.vatAmount);
    const invoiceOtherTaxTotal = numberValue(invoice.taxAmount);
    const invoiceDocumentTotal = numberValue(invoice.totalAmount);
    const sourceSubtotal = sourceDocumentTotal > 0
        ? sourceDocumentTotal - sourceVatTotal - sourceOtherTaxTotal
        : 0;
    const invoiceSubtotal = numberValue(invoice.subtotal);
    const storedSubtotal = !invoice.splitInvoice && isTaxInvoice && sourceSubtotal > 0 ? sourceSubtotal : invoiceSubtotal;
    const storedVatTotal = !invoice.splitInvoice && isTaxInvoice && sourceDocumentTotal > 0 ? sourceVatTotal : invoiceVatTotal;
    const storedOtherTaxTotal = !invoice.splitInvoice && isTaxInvoice && sourceDocumentTotal > 0 ? sourceOtherTaxTotal : invoiceOtherTaxTotal;
    const storedDocumentTotal = invoice.splitInvoice || usesCustomLines
        ? invoiceDocumentTotal
        : showTax ? (sourceDocumentTotal > 0 ? sourceDocumentTotal : invoiceDocumentTotal) : storedSubtotal;
    const dueDateLabel = isProforma ? "EXPIRATION DATE" : "DUE DATE";
    const deliveryDate = deliverySchedule?.scheduledDate || project?.estimatedEnd || invoice.issuedDate;
    const projectText = project?.projectName ? `${inquiryRef} (${project.projectName})` : inquiryRef;
    const baseCustomer = customer || getSnapshotCustomer(invoice);
    const customerPhone = invoice.customerPhoneSnapshot || getCustomerPhone(baseCustomer);
    const displayCustomer = baseCustomer ? { ...baseCustomer, comContactNumber: customerPhone } : null;
    const displaySubject = project?.projectName || quotation?.subject || invoice.subjectSnapshot;
    const company = {
        name: settings["app.company.name"] || fallbackCompany.name,
        addressLines: splitLines(settings["app.company.address"] || fallbackCompany.address),
        email: settings["app.company.email"] || fallbackCompany.email,
        phone: settings["app.company.phone"] || fallbackCompany.phone,
        // Keep legacy saved keys readable, but do not fall back to a hardcoded TIN.
        tin: settings["app.company.tin"] || settings["app.company.vatNo"] || settings["app.company.vat"] || fallbackCompany.tin,
    };
    const estimationTerms = estimation?.terms || [];
    const paymentTermText = getTermValueByLabel(estimationTerms, ["payment", "credit"]);
    const taxModeOfPayment = paymentTermText || payments[0]?.paymentMethod || (totalReceived > 0 ? "Part Payment Received" : "Credit");
    const taxTerms = estimationTerms.map(formatTermEntry).filter(Boolean);
    const taxNotes = String(estimation?.customNote || "")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
    const taxLineRows = (() => {
        if (usesCustomLines) {
            return customLines.map((line, index) => ({
                key: line.key || `cargills-custom-${index}`,
                itemCode: String(line.itemCode || "").trim(),
                description: String(line.description || "").trim(),
                quantity: Number(line.quantity || 0),
                unit: String(line.unit || "").trim(),
                unitPrice: Number(line.unitPrice || 0),
                total: customLineAmount(line),
                isCustom: true,
            }));
        }
        if (invoice.splitInvoice) {
            if (!taxPrintOptions.showComponents && !taxPrintOptions.showItems) return [];
            return invoiceRows.map((item, index) => ({
                key: item.key || `split-tax-line-${index}`,
                itemCode: inquiryRef,
                description: item.description,
                quantity: item.quantity,
                unit: item.unit || "Lot",
                unitPrice: Number(item.unitPrice || 0),
                total: Number(item.total || 0),
                isComponent: true,
            }));
        }
        const estimationComponentRows = estimation?.components?.length
            ? estimation.components.map((component, index) => {
                const quantity = componentQuantity(component);
                const total = componentAmount(component, estimation.includeDelivery !== false, estimation.includeFreight !== false);
                return {
                    key: component.id ? `component:${component.id}` : `legacy-component-${index}`,
                    itemCode: inquiryRef,
                    description: componentLabel(component),
                    quantity,
                    unit: "Lot",
                    unitPrice: quantity > 0 ? total / quantity : total,
                    total,
                    items: aggregateLineItems(component.items || [], {
                        getKey: (item) => item.id ? `item:${item.id}` : `legacy:${item.productId || normalizeLineText(item.description || item.productNameSnapshot)}`,
                        getDescription: (item) => item.productNameSnapshot || item.description || item.productId,
                        getUnitPrice: (item) => Number(item.estUnitCost || 0),
                        getQuantity: (item) => Number(item.quantity || 0) * quantity,
                        getTotal: (item) => Number(item.quantity || 0) * quantity * Number(item.estUnitCost || 0),
                    }),
                    isComponent: true,
                };
            })
            : [];
        const quotationComponentRows = !estimationComponentRows.length && quotation?.components?.length
            ? quotation.components.map((component, index) => {
                const quantity = componentQuantity(component);
                const total = quotationComponentAmount(component, quotation.includeDelivery !== false, quotation.includeFreight !== false);
                return {
                    key: component.id ? `component:${component.id}` : `legacy-quote-component-${index}`,
                    itemCode: inquiryRef,
                    description: componentLabel(component),
                    quantity,
                    unit: "Lot",
                    unitPrice: quantity > 0 ? total / quantity : total,
                    total,
                    items: aggregateLineItems(component.items || [], {
                        getKey: (item) => item.id ? `item:${item.id}` : `legacy:${item.productId || normalizeLineText(item.description || item.productNameSnapshot)}`,
                        getDescription: (item) => item.productNameSnapshot || item.description || item.productId,
                        getUnitPrice: (item) => Number(item.unitPrice ?? item.unitCost ?? 0),
                        getQuantity: (item) => Number(item.quantity || 0) * quantity,
                        getTotal: (item) => Number(item.quantity || 0) * quantity * Number(item.unitPrice ?? item.unitCost ?? 0),
                    }),
                    isComponent: true,
                };
            })
            : [];
        const componentRows = estimationComponentRows.length ? estimationComponentRows : quotationComponentRows;
        const groupedComponentRows = groupedItems.map((group, index) => ({
            key: `component-${index}`,
            itemCode: inquiryRef,
            description: group.description,
            quantity: group.quantity || 1,
            unit: "Lot",
            unitPrice: Number(group.unitPrice || group.total || 0),
            total: Number(group.total || 0),
            isComponent: true,
        }));

        if (!taxPrintOptions.showComponents && !taxPrintOptions.showItems) return [];

        const sourceRows = componentRows.length ? componentRows : groupedComponentRows;
        if (sourceRows.length && (taxPrintOptions.showComponents || taxPrintOptions.showItems)) {
            const rows = sourceRows.flatMap((group, groupIdx) => [
                ...(taxPrintOptions.showComponents ? [group] : []),
                ...(taxPrintOptions.showItems ? (group.items || []).map((item, itemIdx) => ({
                    key: item.key || `component-${groupIdx}-item-${itemIdx}`,
                    itemCode: item.productId || "",
                    description: item.description,
                    quantity: item.quantity,
                    unit: item.unit || "Nos",
                    unitPrice: Number(item.unitPrice || 0),
                    total: Number(item.total || 0),
                    isSubItem: true,
                })) : []),
            ]);
            return rows;
        }

        return componentRows.length ? componentRows : invoiceRows.map((item, index) => ({
            key: item.key || `tax-line-${index}`,
            itemCode: item.productId || inquiryRef,
            description: item.description,
            quantity: item.quantity,
            unit: item.unit || "Nos",
            unitPrice: Number(item.unitPrice || 0),
            total: Number(item.total || 0),
        }));
    })();
    const visibleTaxLineRows = taxLineRows.filter((row) =>
        row.isCustom
        || (row.isSubItem ? taxPrintOptions.showItems : true)
        && (row.isComponent ? taxPrintOptions.showComponents : true)
    );
    const shouldRenderTaxLines = usesCustomLines || taxPrintOptions.showComponents || taxPrintOptions.showItems;
    const shouldRenderTaxSummary = taxPrintOptions.showDiscount
        || taxPrintOptions.showSubtotal
        || taxPrintOptions.showVat
        || taxPrintOptions.showOtherTax
        || taxPrintOptions.showTotalAmount
        || taxPrintOptions.showPayments
        || taxPrintOptions.showTotalDue;
    const paddedTaxRows = [
        ...visibleTaxLineRows,
        ...Array.from({ length: shouldRenderTaxLines ? Math.max(0, 4 - visibleTaxLineRows.length) : 0 }, (_, index) => ({
            key: `blank-${index}`,
            description: "",
        })),
    ];
    const pricedTaxLineRows = taxLineRows.filter((row) => !row.isSubItem);
    const hasSourceDocumentTotal = invoice.splitInvoice || sourceDocumentTotal > 0 || (invoice?.estimationIds || []).length > 1;
    const printedSubtotal = isTaxInvoice && pricedTaxLineRows.length && !hasSourceDocumentTotal
        ? decimalTotal(pricedTaxLineRows.map((row) => row.total))
        : storedSubtotal;
    const vatPercent = Number(estimation?.vatPercent ?? quotation?.vatPercent ?? 18);
    const printedVatTotal = isTaxInvoice && pricedTaxLineRows.length && storedVatTotal > 0 && !hasSourceDocumentTotal
        ? decimalTotal([(printedSubtotal * vatPercent) / 100])
        : storedVatTotal;
    const printedOtherTaxTotal = storedOtherTaxTotal;
    const printedTaxTotal = decimalTotal([printedVatTotal, printedOtherTaxTotal]);
    const calculatedDocumentTotal = isTaxInvoice && pricedTaxLineRows.length && !hasSourceDocumentTotal
        ? decimalTotal([printedSubtotal, printedVatTotal, printedOtherTaxTotal])
        : storedDocumentTotal;
    const printedDocumentTotal = !isProforma && paymentDisplay.invoiceTotal !== null
        ? paymentDisplay.invoiceTotal : calculatedDocumentTotal;
    const balanceDue = paymentDisplay.balanceDue ?? Math.max(printedDocumentTotal - totalReceived, 0);
    const showTaxLineColumns = usesCustomLines ? {
        code: true,
        qty: true,
        unit: true,
        unitPrice: true,
        amount: true,
    } : {
        code: taxPrintOptions.showItemCode,
        qty: taxPrintOptions.showItemQuantities,
        unit: taxPrintOptions.showItemUnits,
        unitPrice: taxPrintOptions.showComponentPrices || taxPrintOptions.showItemUnitPrices,
        amount: taxPrintOptions.showComponentPrices
            || taxPrintOptions.showItemTotals
            || taxPrintOptions.showSubtotal
            || taxPrintOptions.showDiscount
            || taxPrintOptions.showVat
            || taxPrintOptions.showOtherTax
            || taxPrintOptions.showTotalAmount
            || taxPrintOptions.showPayments
            || taxPrintOptions.showTotalDue,
    };
    const taxSummaryColSpan = 1
        + (showTaxLineColumns.code ? 1 : 0)
        + (showTaxLineColumns.qty ? 1 : 0)
        + (showTaxLineColumns.unit ? 1 : 0)
        + (showTaxLineColumns.unitPrice ? 1 : 0);
    const standardInvoiceRows = usesCustomLines
        ? customLines.map((line, index) => ({
            key: line.key || `cargills-custom-standard-${index}`,
            description: String(line.description || "").trim(),
            quantity: Number(line.quantity || 0),
            unitPrice: Number(line.unitPrice || 0),
            total: customLineAmount(line),
        }))
        : taxLineRows;
    const showStandardLines = usesCustomLines || taxPrintOptions.showComponents || taxPrintOptions.showItems;
    const showStandardQty = usesCustomLines || taxPrintOptions.showItemQuantities;
    const showStandardRate = usesCustomLines || taxPrintOptions.showComponentPrices || taxPrintOptions.showItemUnitPrices;
    const showStandardAmount = usesCustomLines || taxPrintOptions.showComponentPrices || taxPrintOptions.showItemTotals;
    const showStandardSummary = taxPrintOptions.showSubtotal
        || taxPrintOptions.showDiscount
        || taxPrintOptions.showVat
        || taxPrintOptions.showOtherTax
        || taxPrintOptions.showTotalAmount
        || taxPrintOptions.showPayments
        || taxPrintOptions.showTotalDue;
    const previewOptions = previewPrintEntry
        ? resolveTaxPrintOptions(previewPrintEntry.printFormat || PRINT_FORMATS.CUSTOM, previewPrintEntry.printOptions)
        : null;
    const previewUsesCustomLines = (previewPrintEntry?.customLines || []).length > 0;
    const previewRows = previewOptions
        ? (previewPrintEntry.customLines || []).length
            ? previewPrintEntry.customLines.map((line, index) => ({
                ...line,
                key: `preview-custom-${index}`,
                isCustom: true,
            }))
            : (previewPrintEntry?.invoiceItems?.length
                ? previewPrintEntry.invoiceItems.map((item, index) => ({
                    key: item.sourceItemId
                        ? `item:${item.sourceItemId}`
                        : (item.id ? `invoice-item:${item.id}` : `preview-snapshot-${index}`),
                    id: item.id,
                    description: item.description,
                    quantity: item.quantity,
                    unit: "Lot",
                    unitPrice: item.unitPrice,
                    total: item.total,
                    isComponent: true,
                }))
                : groupedItems.flatMap((group, groupIdx) => [
            ...(previewOptions.showComponents ? [{
                key: group.key || `preview-component-${groupIdx}`,
                description: group.description,
                quantity: group.quantity,
                unit: "Lot",
                unitPrice: group.unitPrice,
                total: group.total,
                isComponent: true,
            }] : []),
            ...(previewOptions.showItems ? (group.items || []).slice(0, 3).map((item, itemIdx) => ({
                key: item.key || `preview-item-${groupIdx}-${itemIdx}`,
                description: item.description,
                quantity: item.quantity,
                unit: item.unit || "Nos",
                unitPrice: item.unitPrice,
                total: item.total,
                isSubItem: true,
            })) : []),
        ]))
        : [];
    const visiblePreviewRows = previewRows.filter((row) =>
        row.isCustom || previewPrintEntry?.visibility?.[row.key] !== false
    );
    const visiblePreviewOptions = previewPrintEntry
        ? TAX_PRINT_OPTION_GROUPS.flatMap(group => group.options)
            .filter(([key]) => previewOptions?.[key])
            .map(([, label]) => label)
        : [];

    return (
        <div className="invoice-page bg-white min-vh-100 p-4">
            <style>{`
                @media print {
                    @page { size: A4 portrait; margin: 12mm; }
                    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                    body * { visibility: hidden; }
                    .invoice-sheet, .invoice-sheet *,
                    .tax-invoice-sheet, .tax-invoice-sheet * { visibility: visible; }
                    .invoice-sheet,
                    .tax-invoice-sheet { position: absolute; left: 0; top: 0; width: 100%; box-shadow: none !important; }
                    .no-print { display: none !important; }
                    .visibility-editor-hidden { display: none !important; }
                    .visibility-checkbox { display: none !important; }
                }
                .invoice-sheet {
                    max-width: 820px;
                    min-height: 1040px;
                    margin: 0 auto;
                    padding: 46px 26px 46px;
                    background: #fff;
                    color: #111;
                    font-family: Arial, Helvetica, sans-serif;
                    font-size: 14px;
                    line-height: 1.28;
                    box-shadow: 0 0 0 1px #e5e7eb, 0 14px 35px rgba(15, 23, 42, 0.08);
                }
                .invoice-accent { color: #3f929b; }
                .invoice-header {
                    display: grid;
                    grid-template-columns: minmax(0, 1fr) 340px;
                    align-items: start;
                    gap: 40px;
                    margin: 0 48px 56px;
                }
                .invoice-company { font-size: 16px; }
                .invoice-company-name { font-size: 16px; font-weight: 800; margin-bottom: 4px; }
                .invoice-company div { min-height: 21px; }
                .invoice-logo-wrap { text-align: right; padding-top: 2px; }
                .invoice-logo { width: 240px; max-height: 110px; object-fit: contain; }
                .invoice-top-grid {
                    display: grid;
                    grid-template-columns: minmax(0, 1fr) 342px;
                    gap: 40px;
                    align-items: end;
                    margin: 0 0 0 48px;
                }
                .invoice-address { min-height: 132px; }
                .invoice-address-title { font-weight: 800; font-size: 16px; margin-bottom: 4px; letter-spacing: 0; }
                .invoice-address-line { min-height: 21px; font-size: 16px; }
                .invoice-meta-panel { display: grid; gap: 14px; }
                .invoice-title,
                .invoice-meta-row {
                    background: #3f929b;
                    color: #fff;
                    min-height: 42px;
                    display: flex;
                    align-items: center;
                    padding: 0 6px;
                }
                .invoice-title {
                    font-size: 22px;
                    font-weight: 800;
                    line-height: 1.1;
                }
                .invoice-meta-row {
                    gap: 4px;
                    font-size: 16px;
                }
                .invoice-meta-label { font-weight: 800; }
                .invoice-reference-rule {
                    height: 10px;
                    background: #3f929b;
                    margin: 0px 0px 14px 0;
                }
                .invoice-project-meta {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 70px;
                    margin: 0 48px 42px;
                }
                .invoice-project-label { font-weight: 800; margin-bottom: 2px; font-size: 16px; }
                .invoice-project-value { min-height: 20px; font-size: 16px; }
                .invoice-items { width: 100%; border-collapse: collapse; table-layout: fixed; }
                .invoice-items th {
                    background: #3f929b;
                    color: #fff;
                    font-weight: 800;
                    padding: 8px 8px;
                    text-align: left;
                    font-size: 14px;
                }
                .invoice-items th:first-child, .invoice-items td:first-child { padding-left: 48px; }
                .invoice-items th.qty, .invoice-items td.qty { width: 76px; text-align: right; }
                .invoice-items th.rate, .invoice-items td.rate { width: 130px; text-align: right; }
                .invoice-items th.amount, .invoice-items td.amount { width: 140px; text-align: right; }
                .invoice-items th.qty,
                .invoice-items th.rate,
                .invoice-items th.amount,
                .invoice-items td.qty,
                .invoice-items td.rate,
                .invoice-items td.amount {
                    box-sizing: border-box;
                    font-variant-numeric: tabular-nums;
                    white-space: nowrap;
                }
                .invoice-items td {
                    padding: 3px 8px;
                    vertical-align: top;
                    font-size: 16px;
                    border-bottom: 1px solid #a9c2c6;
                }
                .invoice-footer-grid {
                    display: grid;
                    grid-template-columns: minmax(0, 1fr) 398px;
                    gap: 30px;
                    margin-top: 28px;
                    align-items: start;
                    padding: 0 0 0 46px;
                }
                .invoice-notes { font-size: 16px; }
                .invoice-notes p { margin: 0 0 2px; }
                .bank-table td { padding: 1px 8px 3px 0; }
                .bank-table td:first-child { white-space: nowrap; }
                .invoice-summary { font-size: 14px; }
                .invoice-summary-row {
                    display: grid;
                    grid-template-columns: 1fr 160px;
                    gap: 20px;
                    margin-bottom: 8px;
                    text-align: right;
                }
                .invoice-due {
                    display: grid;
                    grid-template-columns: 185px 1fr;
                    margin-top: 10px;
                    align-items: stretch;
                }
                .invoice-due-label,
                .invoice-due-value {
                    background: #3f929b;
                    color: #fff;
                    min-height: 41px;
                    display: flex;
                    align-items: center;
                }
                .invoice-due-label {
                    justify-content: flex-start;
                    padding-left: 6px;
                    font-size: 16px;
                }
                .invoice-due-value {
                    justify-content: flex-end;
                    padding-right: 48px;
                    font-size: 22px;
                    font-weight: 800;
                }
                .acceptance { display: grid; grid-template-columns: 1fr 1fr; gap: 86px; margin-top: 72px; max-width: 560px; }
                .acceptance div { padding-top: 5px; }
                .tax-invoice-sheet {
                    max-width: 820px;
                    min-height: 1040px;
                    margin: 0 auto;
                    padding: 28px 34px 34px;
                    background: #fff;
                    color: #111;
                    font-family: Arial, Helvetica, sans-serif;
                    font-size: 13px;
                    line-height: 1.2;
                    box-shadow: 0 0 0 1px #e5e7eb, 0 14px 35px rgba(15, 23, 42, 0.08);
                    box-sizing: border-box;
                    overflow-wrap: anywhere;
                }
                .tax-invoice-sheet *,
                .tax-invoice-sheet *::before,
                .tax-invoice-sheet *::after {
                    box-sizing: border-box;
                }
                .tax-company-header {
                    display: grid;
                    grid-template-columns: 170px minmax(0, 1fr);
                    gap: 20px;
                    align-items: start;
                    margin-bottom: 8px;
                }
                .tax-company-logo {
                    width: 160px;
                    max-height: 80px;
                    object-fit: contain;
                }
                .tax-company-name {
                    font-size: 25px;
                    font-weight: 800;
                    letter-spacing: 0;
                    text-transform: uppercase;
                }
                .tax-company-details {
                    display: grid;
                    grid-template-columns: minmax(0, 1fr);
                    gap: 2px;
                    margin-top: 4px;
                    font-size: 13px;
                }
                .tax-contact-line {
                    display: grid;
                    grid-template-columns: 48px minmax(0, 1fr);
                    column-gap: 4px;
                    align-items: start;
                }
                .tax-title {
                    width: 100%;
                    max-width: 100%;
                    margin: 8px auto 10px;
                    font-weight: 800;
                    font-size: 21px;
                    text-align: center;
                    text-transform: uppercase;
                }
                .tax-topline {
                    display: grid;
                    grid-template-columns: minmax(0, 1fr) auto;
                    align-items: center;
                    gap: 14px;
                }
                .tax-page-no { font-weight: 700; }
                .tax-two-col {
                    display: grid;
                    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
                    gap: 6px 26px;
                    margin-bottom: 8px;
                }
                .tax-box {
                    border: 1.5px solid #222;
                    min-height: 37px;
                    padding: 6px 8px;
                    min-width: 0;
                    overflow-wrap: anywhere;
                    word-break: break-word;
                }
                .tax-box:not(.tax-party-box) {
                    display: grid;
                    grid-template-columns: 132px minmax(0, 1fr);
                    column-gap: 12px;
                    align-items: start;
                }
                .tax-party-box {
                    min-height: 160px;
                    display: grid;
                    grid-template-rows: auto auto 1fr auto;
                    row-gap: 7px;
                }
                .tax-party-row {
                    display: grid;
                    grid-template-columns: 128px minmax(0, 1fr);
                    column-gap: 12px;
                    align-items: start;
                }
                .tax-party-value {
                    min-width: 0;
                    overflow-wrap: anywhere;
                    white-space: pre-line;
                }
                .tax-meta-grid {
                    display: grid;
                    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
                    gap: 6px 26px;
                    margin-bottom: 8px;
                }
                .tax-full-box {
                    border: 1.5px solid #222;
                    min-height: 72px;
                    padding: 7px 9px;
                    margin-bottom: 10px;
                    overflow-wrap: anywhere;
                    word-break: break-word;
                    white-space: pre-wrap;
                }
                .tax-label { font-weight: 700; }
                .tax-value {
                    font-weight: 700;
                    min-width: 0;
                    overflow-wrap: anywhere;
                }
                .tax-items {
                    width: 100%;
                    border-collapse: collapse;
                    table-layout: fixed;
                    margin-top: 6px;
                }
                .tax-items th,
                .tax-items td {
                    border: 1.2px solid #222;
                    padding: 5px 5px;
                    vertical-align: top;
                    max-width: 0;
                    overflow: hidden;
                    overflow-wrap: anywhere;
                    word-break: break-word;
                }
                .tax-items th {
                    height: 34px;
                    text-align: center;
                    vertical-align: middle;
                    font-weight: 700;
                }
                .tax-items td { height: 30px; }
                .tax-items .code { width: 11%; }
                .tax-items .desc { width: 34%; }
                .tax-items .qty { width: 9%; text-align: right; }
                .tax-items .uom { width: 8%; text-align: center; }
                .tax-items .unit { width: 18%; text-align: right; }
                .tax-items .amount { width: 20%; text-align: right; }
                .tax-items .qty,
                .tax-items .unit,
                .tax-items .amount {
                    font-variant-numeric: tabular-nums;
                    line-height: 1.15;
                    white-space: normal;
                }
                .tax-component-row td { font-weight: 700; background: #f4f4f4; }
                .tax-subitem { padding-left: 16px !important; }
                .tax-summary-label { text-align: left; }
                .tax-bottom-lines {
                    display: grid;
                    gap: 5px;
                    margin-top: 14px;
                    font-size: 13px;
                }
                .tax-bottom-line {
                    display: grid;
                    grid-template-columns: 170px minmax(0, 1fr);
                    gap: 12px;
                }
                .tax-bottom-label { font-weight: 700; }
                .tax-terms-notes {
                    margin-top: 14px;
                    font-size: 12px;
                    line-height: 1.28;
                }
                .tax-terms-title {
                    font-weight: 800;
                    margin-top: 8px;
                    margin-bottom: 4px;
                }
                .tax-terms-list {
                    margin: 0 0 8px 18px;
                    padding: 0;
                }
                .tax-terms-list li {
                    margin-bottom: 3px;
                    white-space: pre-wrap;
                }
                .tax-signatures {
                    display: grid;
                    grid-template-columns: repeat(3, 1fr);
                    gap: 54px;
                    margin-top: 18px;
                    padding-top: 48px;
                    text-align: center;
                    font-size: 12px;
                    break-inside: avoid;
                    page-break-inside: avoid;
                }
                .tax-signatures div {
                    border-top: 1.2px dotted #222;
                    padding-top: 5px;
                }
                @media print {
                    .tax-invoice-sheet {
                        max-width: none;
                        min-height: 0;
                        padding: 0;
                    }
                    .tax-items th,
                    .tax-items td {
                        padding-left: 4px;
                        padding-right: 4px;
                    }
                    .tax-items .qty,
                    .tax-items .unit,
                    .tax-items .amount {
                        font-size: 12px;
                    }
                }
            `}</style>

            <ToastContainer position="top-right" autoClose={2500} hideProgressBar newestOnTop className="no-print" />

            <Modal show={!!previewPrintEntry} onHide={() => setPreviewPrintEntry(null)} size="lg" centered>
                <Modal.Header closeButton>
                    <Modal.Title>
                        Print Version Preview
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {previewPrintEntry && previewOptions && (
                        <>
                            <div className="d-flex justify-content-between gap-3 flex-wrap mb-3">
                                <div>
                                    <div className="fw-semibold">{String(previewPrintEntry.documentType || selectedType).toUpperCase()} version {previewPrintEntry.version || "-"}</div>
                                    <div className="small text-muted">
                                        {previewPrintEntry.action || "FORMAT"} by {previewPrintEntry.performedBy || "system"} on {formatDateTime(previewPrintEntry.performedAt)}
                                    </div>
                                </div>
                                <Badge bg="secondary">{previewPrintEntry.printFormat || "custom"}</Badge>
                            </div>

                            <div className="border rounded p-3 bg-white">
                                <div className="d-flex justify-content-between gap-3 mb-3">
                                    <div>
                                        <div className="fw-bold">{company.name}</div>
                                        <div className="small text-muted">{company.addressLines.join(", ")}</div>
                                    </div>
                                    <div className="text-end">
                                        <div className="fw-bold">{String(previewPrintEntry.documentType || selectedType).toUpperCase()} INVOICE</div>
                                        <div className="small text-muted">{previewPrintEntry.invoiceNumber || invoiceNo}</div>
                                    </div>
                                </div>
                                <div className="small mb-2">
                                    <strong>Bill To:</strong> {previewPrintEntry.customerName || displayCustomer?.comName || displayCustomer?.name || "N/A"}
                                </div>
                                {previewPrintEntry.customerAddress && <div className="small mb-2">{previewPrintEntry.customerAddress}</div>}
                                {previewPrintEntry.poNumber && <div className="small mb-2"><strong>PO:</strong> {previewPrintEntry.poNumber}</div>}
                                {(previewUsesCustomLines || previewOptions.showComponents || previewOptions.showItems) && (
                                    <div className="table-responsive">
                                        <table className="table table-sm table-bordered mb-3">
                                            <thead className="table-light">
                                                <tr>
                                                    {previewUsesCustomLines && <th>Item code</th>}
                                                    <th>Description</th>
                                                    {(previewUsesCustomLines || previewOptions.showItemQuantities) && <th className="text-end">Qty</th>}
                                                    {(previewUsesCustomLines || previewOptions.showItemUnits) && <th className="text-end">Unit</th>}
                                                    {(previewUsesCustomLines || previewOptions.showComponentPrices || previewOptions.showItemUnitPrices) && <th className="text-end">Unit Price</th>}
                                                    {(previewUsesCustomLines || previewOptions.showComponentPrices || previewOptions.showItemTotals) && <th className="text-end">Amount</th>}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {(visiblePreviewRows.length ? visiblePreviewRows : [{ key: "empty", description: "No line items shown" }]).map(row => (
                                                    <tr key={row.key}>
                                                        {previewUsesCustomLines && <td>{row.itemCode || ""}</td>}
                                                        <td className={row.isSubItem ? "ps-4" : ""}>{row.description}</td>
                                                        {(previewUsesCustomLines || previewOptions.showItemQuantities) && <td className="text-end">{row.description && (!row.isSubItem || previewOptions.showItemQuantities) ? formatQuantity(row.quantity) : ""}</td>}
                                                        {(previewUsesCustomLines || previewOptions.showItemUnits) && <td className="text-end">{row.unit || ""}</td>}
                                                        {(previewUsesCustomLines || previewOptions.showComponentPrices || previewOptions.showItemUnitPrices) && (
                                                            <td className="text-end">
                                                                {row.isCustom || (row.isComponent && previewOptions.showComponentPrices) || (row.isSubItem && previewOptions.showItemUnitPrices) ? money(row.unitPrice) : ""}
                                                            </td>
                                                        )}
                                                        {(previewUsesCustomLines || previewOptions.showComponentPrices || previewOptions.showItemTotals) && (
                                                            <td className="text-end">
                                                                {row.isCustom || (row.isComponent && previewOptions.showComponentPrices) || (row.isSubItem && previewOptions.showItemTotals) ? money(row.total) : ""}
                                                            </td>
                                                        )}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                                <div className="d-flex justify-content-end">
                                    <div style={{ minWidth: 260 }}>
                                        {previewOptions.showSubtotal && <div className="d-flex justify-content-between"><span>Subtotal</span><span>{money(previewPrintEntry.subtotal ?? printedSubtotal)}</span></div>}
                                        {previewOptions.showDiscount && invoiceDiscountAmount > 0.004 && <div className="d-flex justify-content-between"><span>Discount</span><span>-{money(invoiceDiscountAmount)}</span></div>}
                                        {(previewOptions.showVat || previewOptions.showOtherTax) && <div className="d-flex justify-content-between"><span>Tax</span><span>{money(numberValue(previewPrintEntry.vatAmount ?? storedVatTotal) + numberValue(previewPrintEntry.taxAmount ?? storedOtherTaxTotal))}</span></div>}
                                        {previewOptions.showTotalAmount && <div className="d-flex justify-content-between fw-bold"><span>Total</span><span>{money(previewPrintEntry.totalAmount ?? printedDocumentTotal)}</span></div>}
                                        {previewOptions.showTotalDue && <div className="d-flex justify-content-between fw-bold border-top mt-2 pt-2"><span>Current invoice balance</span><span>{money(balanceDue)}</span></div>}
                                    </div>
                                </div>
                            </div>

                            <div className="mt-3">
                                <div className="fw-semibold small mb-2">Visible fields in this version</div>
                                <div className="d-flex gap-2 flex-wrap">
                                    {visiblePreviewOptions.length
                                        ? visiblePreviewOptions.map(label => <Badge bg="light" text="dark" key={label}>{label}</Badge>)
                                        : <span className="small text-muted">No optional fields were enabled.</span>}
                                </div>
                            </div>
                        </>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setPreviewPrintEntry(null)}>Close</Button>
                </Modal.Footer>
            </Modal>

            <Modal show={showReopenFormatModal} onHide={() => !reopeningFormat && setShowReopenFormatModal(false)} centered>
                <Modal.Header closeButton={!reopeningFormat}><Modal.Title>Reopen invoice format?</Modal.Title></Modal.Header>
                <Modal.Body>
                    <p>The current format was applied by {currentPrintLayout?.updatedBy || "system"} on {formatDateTime(currentPrintLayout?.updatedAt)}.</p>
                    {lastPrintEntry ? (
                        <p className="text-danger">A print was recorded by {lastPrintEntry.performedBy || "system"} on {formatDateTime(lastPrintEntry.performedAt)}. A copy may already be with the customer. Are you sure you want to revise this format?</p>
                    ) : (
                        <p>Printing has not been recorded for this format. Are you sure you want to return it for changes?</p>
                    )}
                    <p className="mb-0">The previous version will stay in the history. Printing will be blocked until the revised format is applied and approved again. The invoice number and final amount will stay the same.</p>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowReopenFormatModal(false)} disabled={reopeningFormat}>Keep format</Button>
                    <Button variant="warning" onClick={handleReopenPrintFormat} disabled={reopeningFormat}>
                        {reopeningFormat ? "Reopening..." : "Reopen for revision"}
                    </Button>
                </Modal.Footer>
            </Modal>

            <Modal show={showCancellationModal} onHide={() => !cancellationBusy && setShowCancellationModal(false)} centered>
                <Modal.Header closeButton={!cancellationBusy}>
                    <Modal.Title>{canApproveCancellation && invoice.status === "CANCELLATION_PENDING" ? "Reject cancellation" : "Cancel Tax Invoice"}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <div className="alert alert-warning small">
                        This is a full cancellation. The issued invoice amount cannot be edited. After MD approval,
                        the system creates a matching immutable Credit Note and reverses the original accounting entry.
                    </div>
                    <Form.Group>
                        <Form.Label>{canApproveCancellation && invoice.status === "CANCELLATION_PENDING" ? "Rejection reason" : "Cancellation reason"}</Form.Label>
                        <Form.Control as="textarea" rows={4} value={cancellationReason}
                            onChange={(event) => setCancellationReason(event.target.value)} maxLength={1000} />
                    </Form.Group>
                    {invoice.status !== "CANCELLATION_PENDING" && (
                        <section className="mt-3" aria-labelledby="payment-reversal-selection-title">
                            <h6 id="payment-reversal-selection-title">Payments explicitly allocated to this invoice</h6>
                            <p className="small text-muted">Only a payment fully allocated to this invoice can be selected. Shared, unallocated, or historical receipts are not reversed automatically.</p>
                            {cancellationPaymentsLoading ? <div role="status" className="small text-muted">Checking payment records…</div>
                                : cancellationPaymentCandidates.length === 0 ? <div className="small text-muted">No explicitly linked payments were found. Project level unallocated receipts remain unaffected.</div>
                                    : cancellationPaymentCandidates.map(candidate => {
                                        const key = `${candidate.paymentModel}:${candidate.paymentId}`;
                                        return <div className="border rounded p-2 mb-2" key={key}>
                                            {candidate.eligible ? (
                                                <>
                                                    <Form.Check type="checkbox" id={`reverse-${key}`} label={`${candidate.paymentModel.replaceAll("_", " ")} · ${candidate.reference || candidate.paymentId} · LKR ${money(candidate.amount)}`} checked={!!cancellationPaymentSelections[key]} onChange={event => setCancellationPaymentSelections(current => ({ ...current, [key]: event.target.checked }))} />
                                                    {cancellationPaymentSelections[key] && <Form.Control className="mt-2" aria-label={`Payment reversal reason ${candidate.paymentId}`} placeholder="Reason for reversing this payment (at least 10 characters)" value={cancellationPaymentReasons[key] || ""} onChange={event => setCancellationPaymentReasons(current => ({ ...current, [key]: event.target.value }))} />}
                                                </>
                                            ) : <div className="small"><strong>{candidate.reversed ? "Reversed payment" : "Financial review required"}</strong><div>{candidate.blocker}</div></div>}
                                        </div>;
                                    })}
                        </section>
                    )}
                    <div className="small text-muted mt-2">Credit Note amount: LKR {money(invoice.totalAmount)}</div>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowCancellationModal(false)} disabled={cancellationBusy}>Close</Button>
                    <Button variant="danger"
                        onClick={canApproveCancellation && invoice.status === "CANCELLATION_PENDING" ? handleRejectCancellation : handleRequestCancellation}
                        disabled={cancellationBusy || cancellationReason.trim().length < 5}>
                        {cancellationBusy ? "Processing..." : canApproveCancellation && invoice.status === "CANCELLATION_PENDING" ? "Reject request" : "Submit for MD approval"}
                    </Button>
                </Modal.Footer>
            </Modal>

            <div className="d-flex justify-content-between mb-4 no-print">
                <Button variant="secondary" onClick={() => navigate(-1)}>Back</Button>
                <div className="d-flex gap-2 align-items-center flex-wrap justify-content-end">
                    <Badge bg={getStatusVariant(displayStatus)}>{displayStatus}</Badge>
                    <Form.Select
                        size="sm"
                        className="w-auto"
                        value={selectedType}
                        onChange={(e) => handleDocTypeChange(e.target.value)}
                        aria-label="Invoice type"
                        disabled={availableDocTypes.length <= 1}
                    >
                        {(availableDocTypes.length ? availableDocTypes : DOC_TYPE_OPTIONS.slice(0, 1)).map(option => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                    </Form.Select>
                    <Form.Control
                        size="sm"
                        style={{ width: 220 }}
                        placeholder="Enter PO NO"
                        value={poDraft}
                        onChange={(e) => setPoDraft(e.target.value)}
                        readOnly={isHistoricalCancelledInvoice}
                    />
                    <Button size="sm" variant="outline-primary" onClick={handleSavePo} disabled={savingPo || isHistoricalCancelledInvoice}>
                        {savingPo ? "Saving..." : "Save PO"}
                    </Button>
                    <Form.Control
                        size="sm"
                        style={{ width: 220 }}
                        placeholder="Customer telephone"
                        value={customerPhoneDraft}
                        onChange={(e) => setCustomerPhoneDraft(e.target.value)}
                        readOnly={isHistoricalCancelledInvoice}
                    />
                    <Button size="sm" variant="outline-primary" onClick={handleSaveCustomerPhone} disabled={savingCustomerPhone || isHistoricalCancelledInvoice}>
                        {savingCustomerPhone ? "Saving..." : "Save Tel"}
                    </Button>
                    <Form.Select
                        size="sm"
                        className="w-auto"
                        value={taxPrintFormat}
                        onChange={(e) => handleTaxPrintFormatChange(e.target.value)}
                        aria-label="Invoice print format"
                        disabled={!canEditPrintLayout}
                    >
                        <option value={PRINT_FORMATS.ALL}>Show everything</option>
                        <option value={PRINT_FORMATS.COMPONENTS_ONLY}>Main components only</option>
                        <option value={PRINT_FORMATS.COMPONENTS_WITH_ITEMS}>Components + subcomponent names</option>
                        <option value={PRINT_FORMATS.TOTALS_ONLY}>Totals only</option>
                        <option value={PRINT_FORMATS.CUSTOM}>Custom</option>
                        <option value={PRINT_FORMATS.CUSTOM_LINES}>Custom lines</option>
                    </Form.Select>
                    <Dropdown autoClose="outside" align="end">
                        <Dropdown.Toggle size="sm" variant="outline-secondary" disabled={!canEditPrintLayout}>
                            Customize print
                        </Dropdown.Toggle>
                        <Dropdown.Menu className="p-3" style={{ minWidth: 290 }}>
                            {TAX_PRINT_OPTION_GROUPS.map((group, groupIndex) => (
                                <div key={group.title} className={groupIndex > 0 ? "border-top mt-2 pt-2" : ""}>
                                    <div className="fw-semibold small text-muted mb-1">{group.title}</div>
                                    {group.options.map(([key, label]) => (
                                        <Form.Check
                                            key={key}
                                            type="checkbox"
                                            id={`invoice-print-${key}`}
                                            className="small mb-1"
                                            label={label}
                                            checked={!!taxPrintOptions[key]}
                                            onChange={() => toggleTaxPrintOption(key)}
                                            disabled={!canEditPrintLayout
                                                || (usesCustomLines && PROTECTED_CARGILLS_OPTIONS.has(key))}
                                        />
                                    ))}
                                </div>
                            ))}
                        </Dropdown.Menu>
                    </Dropdown>
                    {isAdmin && !isHistoricalCancelledInvoice && isFinalInvoiceType && isPrintLayoutLocked && (
                        <Button size="sm" variant="outline-warning" onClick={() => setShowReopenFormatModal(true)}>
                            Reopen format
                        </Button>
                    )}
                    {isAdmin && !isHistoricalCancelledInvoice && isFinalInvoiceType && !isPrintLayoutLocked && (
                        <Button size="sm" variant="outline-success" onClick={handleApplyPrintLayout} disabled={savingPrintLayout || (usesCustomLines && (!customLinesMatch || !customLinesSaved))}>
                            {savingPrintLayout ? "Saving Format..." : "Apply Format"}
                        </Button>
                    )}
                    {isAdmin && !isHistoricalCancelledInvoice && (
                        <Button size="sm" variant="outline-success" onClick={handleApprovePrint} disabled={printApproved || (isFinalInvoiceType && !isPrintLayoutLocked) || invoice?.printFormatRevisionOpen === true}>
                            {printApproved ? "Print Approved" : "Approve Print"}
                        </Button>
                    )}
                    {isAdmin && !isHistoricalCancelledInvoice && (
                        <Button size="sm" variant="outline-warning" onClick={handleRefreshInvoice} disabled={refreshingInvoice}>
                            {refreshingInvoice ? "Refreshing..." : "Refresh Invoice"}
                        </Button>
                    )}
                    {selectedType === DOC_TYPES.TAX
                        && !["CANCELLATION_PENDING", "CANCELLED"].includes(invoice.status)
                        && (isRecordedCreator || isAdmin) && (
                        <Button size="sm" variant="outline-danger" onClick={openCancellationDialog}>
                            Request Cancellation
                        </Button>
                    )}
                    {selectedType === DOC_TYPES.TAX && invoice.status === "CANCELLATION_PENDING" && canApproveCancellation && (
                        <>
                            <Button size="sm" variant="danger" onClick={handleApproveCancellation} disabled={cancellationBusy}>
                                {cancellationBusy ? "Processing..." : "Approve Cancellation"}
                            </Button>
                            <Button size="sm" variant="outline-danger" onClick={openCancellationDialog} disabled={cancellationBusy}>
                                Reject
                            </Button>
                        </>
                    )}
                    {invoice.status === "CANCELLED" && invoice.creditNoteId && (
                        <Button size="sm" variant="outline-dark" onClick={openCreditNote}>View Credit Note</Button>
                    )}
                    {selectedType === DOC_TYPES.TAX && invoice.status === "CANCELLED" && (isRecordedCreator || isAdmin) && (
                        <Button size="sm" variant="outline-primary" onClick={handleReissue} disabled={cancellationBusy}>
                            Reissue invoice number
                        </Button>
                    )}
                    <Button
                        variant="primary"
                        onClick={handlePrint}
                        disabled={recordingPrint
                            || !printApproved
                            || (isFinalInvoiceType && !isPrintLayoutLocked)
                            || (usesCustomLines && (!customLinesMatch || !customLinesSaved))}
                    >
                        {recordingPrint ? "Recording..." : "Print / Save PDF"}
                    </Button>
                </div>
            </div>

            {(invoice.cancellationAttempts?.length > 0 || invoice.cancellationRequestedAt) && (
                <section className="border rounded p-3 mt-3" aria-labelledby="invoice-cancellation-history-title">
                    <h6 id="invoice-cancellation-history-title" className="mb-2">Cancellation history</h6>
                    <div className="d-flex flex-column gap-2">
                        {(invoice.cancellationAttempts?.length > 0 ? invoice.cancellationAttempts : [{
                            id: "legacy-cancellation",
                            reason: invoice.cancellationReason,
                            requestedBy: invoice.cancellationRequestedBy,
                            requestedAt: invoice.cancellationRequestedAt,
                            outcome: invoice.status === "CANCELLED" ? "APPROVED" : invoice.status === "CANCELLATION_PENDING" ? "PENDING" : "REJECTED",
                            decidedBy: invoice.cancellationApprovedBy || invoice.cancellationRejectedBy,
                            decidedAt: invoice.cancellationApprovedAt || invoice.cancellationRejectedAt,
                            rejectionReason: invoice.cancellationRejectionReason,
                            creditNoteNumber: creditNote?.creditNoteNumber,
                        }]).map((attempt, index) => (
                            <div className="small border-top pt-2" key={attempt.id || `cancellation-${index}`}>
                                <div className="d-flex flex-wrap gap-2 align-items-center">
                                    <strong>{attempt.outcome || "REQUESTED"}</strong>
                                    <span>Requested by {attempt.requestedBy || "Unknown"}</span>
                                    <span>{attempt.requestedAt ? new Date(attempt.requestedAt).toLocaleString() : "Time unavailable"}</span>
                                </div>
                                {attempt.reason && <div>Reason: {attempt.reason}</div>}
                                {attempt.decidedAt && <div>Decision by {attempt.decidedBy || "Unknown"} · {new Date(attempt.decidedAt).toLocaleString()}</div>}
                                {attempt.rejectionReason && <div>Rejection reason: {attempt.rejectionReason}</div>}
                                {attempt.creditNoteNumber && <div>Credit Note: {attempt.creditNoteNumber}</div>}
                                {(attempt.paymentReversalRequestIds || []).length > 0 && <div className="mt-2">
                                    <strong>Associated payment reversals</strong>
                                    {paymentReversalRequests.filter(request => request.cancellationAttemptId === attempt.id).map(request => <div className="border rounded p-2 mt-1" key={request.id}>
                                        <span>{request.paymentReference || request.paymentId} · LKR {money(request.amount)} · {request.status}</span>
                                        <div>Requested by {request.requestedBy || "Unknown"} · {request.requestedAt ? new Date(request.requestedAt).toLocaleString() : "Time unavailable"} · Reason: {request.requestReason}</div>
                                        {request.decidedAt && <div>Decision by {request.decidedBy || "Unknown"} · {new Date(request.decidedAt).toLocaleString()}</div>}
                                        {request.rejectionReason && <div>Decision note: {request.rejectionReason}</div>}
                                        {request.reversalJournalEntryId && <div>Reversal journal: {request.reversalJournalEntryId}</div>}
                                    </div>)}
                                </div>}
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {issuanceLineage.length > 1 && (
                <section className="border rounded p-3 mt-3" aria-labelledby="invoice-issuance-lineage-title">
                    <h6 id="invoice-issuance-lineage-title" className="mb-2">Invoice issuance lineage</h6>
                    <ol className="mb-0">
                        {issuanceLineage.map((issuance, index) => <li key={issuance.id}>
                            <Link to={`/invoices/${issuance.id}`}>Issuance {issuance.issuanceSequence || index + 1} · {issuance.status}</Link>
                            <span className="text-muted"> — {issuance.createdBy || "Unknown actor"}, {issuance.createdAt ? new Date(issuance.createdAt).toLocaleString() : "time unavailable"} · ID {issuance.id}</span>
                        </li>)}
                    </ol>
                </section>
            )}

            {usesCustomLines && (
                <section className="no-print mb-3 border rounded p-3 bg-light" aria-labelledby="custom-lines-title">
                    <div className="d-flex justify-content-between align-items-start gap-3 flex-wrap mb-3">
                        <div>
                            <div id="custom-lines-title" className="fw-semibold">Custom invoice lines</div>
                            <div className="small text-muted">
                                Enter the printed descriptions, quantities, units, and rates. The financial summary below is protected.
                            </div>
                        </div>
                        <Button
                            size="sm"
                            variant="outline-primary"
                            onClick={() => setCustomLines((current) => [...current, createCustomLine()])}
                            disabled={!canEditPrintLayout}
                        >
                            Add custom line
                        </Button>
                    </div>

                    <div className="table-responsive">
                        <table className="table table-sm align-middle mb-2">
                            <thead>
                                <tr>
                                    <th style={{ width: 130 }}>Item code</th>
                                    <th style={{ minWidth: 260 }}>Description</th>
                                    <th style={{ width: 120 }}>Quantity</th>
                                    <th style={{ width: 110 }}>Unit</th>
                                    <th style={{ width: 160 }}>Unit price</th>
                                    <th className="text-end" style={{ width: 170 }}>Amount excluding VAT</th>
                                    <th className="text-end" style={{ width: 90 }}>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {customLines.map((line, index) => (
                                    <tr key={line.key}>
                                        <td>
                                            <Form.Control
                                                size="sm"
                                                value={line.itemCode}
                                                onChange={(event) => updateCustomLine(line.key, "itemCode", event.target.value)}
                                                aria-label={`Custom line ${index + 1} item code`}
                                                disabled={!canEditPrintLayout}
                                            />
                                        </td>
                                        <td>
                                            <Form.Control
                                                size="sm"
                                                value={line.description}
                                                onChange={(event) => updateCustomLine(line.key, "description", event.target.value)}
                                                aria-label={`Custom line ${index + 1} description`}
                                                disabled={!canEditPrintLayout}
                                            />
                                        </td>
                                        <td>
                                            <Form.Control
                                                size="sm"
                                                type="number"
                                                min="0.000001"
                                                step="any"
                                                value={line.quantity}
                                                onChange={(event) => updateCustomLine(line.key, "quantity", event.target.value)}
                                                aria-label={`Custom line ${index + 1} quantity`}
                                                disabled={!canEditPrintLayout}
                                            />
                                        </td>
                                        <td>
                                            <Form.Control
                                                size="sm"
                                                value={line.unit}
                                                onChange={(event) => updateCustomLine(line.key, "unit", event.target.value)}
                                                aria-label={`Custom line ${index + 1} unit`}
                                                placeholder="Nos"
                                                disabled={!canEditPrintLayout}
                                            />
                                        </td>
                                        <td>
                                            <Form.Control
                                                size="sm"
                                                type="number"
                                                step="0.01"
                                                value={line.unitPrice}
                                                onChange={(event) => updateCustomLine(line.key, "unitPrice", event.target.value)}
                                                aria-label={`Custom line ${index + 1} unit price`}
                                                disabled={!canEditPrintLayout}
                                            />
                                        </td>
                                        <td>
                                            <Form.Control
                                                size="sm"
                                                type="number"
                                                step="0.01"
                                                value={line.total}
                                                onChange={(event) => updateCustomLine(line.key, "total", event.target.value)}
                                                aria-label={`Custom line ${index + 1} amount excluding VAT`}
                                                disabled={!canEditPrintLayout}
                                            />
                                        </td>
                                        <td className="text-end">
                                            <Button
                                                size="sm"
                                                variant="outline-danger"
                                                onClick={() => removeCustomLine(line.key)}
                                                aria-label={`Remove custom line ${index + 1}`}
                                                disabled={!canEditPrintLayout}
                                            >
                                                Remove
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="d-flex justify-content-between align-items-end gap-3 flex-wrap border-top pt-3">
                        <div className="small" role={customLinesMatch ? "status" : "alert"}>
                            <div>Protected Total Value of Supply: <strong>LKR {money(protectedSupplyValue)}</strong></div>
                            <div>Custom line total: <strong>LKR {money(customLinesTotal)}</strong></div>
                            <div className={customLinesMatch ? "text-success" : "text-danger"}>
                                {customLinesMatch && customLinesSaved
                                    ? "Totals match and the saved lines are ready to print."
                                    : customLinesMatch
                                        ? "Totals match. Save the custom lines before printing."
                                    : `Difference: LKR ${money(protectedSupplyValue - customLinesTotal)}. Match the protected supply value to continue.`}
                            </div>
                        </div>
                        <Button
                            size="sm"
                            variant="success"
                            onClick={handleSaveCustomLines}
                            disabled={!canEditPrintLayout || !customLinesMatch || savingCustomLines}
                        >
                            {savingCustomLines ? "Saving custom lines..." : "Save custom lines"}
                        </Button>
                    </div>
                </section>
            )}

            {(isPrintLayoutLocked || currentPrintAuditEntries.length > 0) && (
                <div className="no-print mb-3 border rounded p-3 bg-light">
                    <div className="d-flex justify-content-between align-items-start gap-3 flex-wrap">
                        <div>
                            <div className="fw-semibold">{isPrintLayoutLocked ? "Print format locked" : "Print activity"}</div>
                            <div className="small text-muted">
                                {isPrintLayoutLocked
                                    ? `Version ${currentPrintLayout.version || 1} applied by ${currentPrintLayout.updatedBy || "system"} on ${formatDateTime(currentPrintLayout.updatedAt)}.`
                                    : "This document type can be reprinted with the selected format."}
                                {isPrintLayoutLocked && !isAdmin && " Ask an admin to reopen this format for changes."}
                            </div>
                        </div>
                        <Badge bg="secondary">{selectedType.toUpperCase()}</Badge>
                    </div>
                    {isAdmin && currentPrintAuditEntries.length > 0 && (
                        <div className="mt-3">
                            <div className="fw-semibold small mb-2">Recent print activity</div>
                            <div className="table-responsive">
                                <table className="table table-sm mb-0 align-middle">
                                    <thead>
                                        <tr>
                                            <th>Action</th>
                                            <th>Version</th>
                                            <th>User</th>
                                            <th>Time</th>
                                            <th>Reason</th>
                                            <th className="text-end">Preview</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {currentPrintAuditEntries
                                            .slice()
                                            .reverse()
                                            .map((entry, index) => (
                                                <tr key={`${entry.action}-${entry.performedAt}-${index}`}>
                                                    <td>{entry.action}</td>
                                                    <td>{entry.version || "-"}</td>
                                                    <td>{entry.performedBy || "system"}</td>
                                                    <td>{formatDateTime(entry.performedAt)}</td>
                                                    <td>{entry.reason || "-"}</td>
                                                    <td className="text-end">
                                                        <Button size="sm" variant="outline-secondary" onClick={() => setPreviewPrintEntry(entry)}>
                                                            View
                                                        </Button>
                                                    </td>
                                                </tr>
                                            ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                    {isAdmin && isTaxInvoice && Array.isArray(invoice.taxInvoiceVersions) && invoice.taxInvoiceVersions.length > 0 && (
                        <div className="mt-3">
                            <div className="fw-semibold small mb-2">Tax invoice version history</div>
                            <div className="table-responsive">
                                <table className="table table-sm mb-0 align-middle">
                                    <thead>
                                        <tr>
                                            <th>Version</th>
                                            <th>Action</th>
                                            <th>User</th>
                                            <th>Time</th>
                                            <th className="text-end">Preview</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {invoice.taxInvoiceVersions
                                            .slice()
                                            .reverse()
                                            .map((entry, index) => (
                                                <tr key={`${entry.action}-${entry.performedAt}-${index}`}>
                                                    <td>{entry.version || "-"}</td>
                                                    <td>{entry.action}</td>
                                                    <td>{entry.performedBy || "system"}</td>
                                                    <td>{formatDateTime(entry.performedAt)}</td>
                                                    <td className="text-end">
                                                        <Button size="sm" variant="outline-secondary" onClick={() => setPreviewPrintEntry({ ...entry, documentType: DOC_TYPES.TAX })}>
                                                            View
                                                        </Button>
                                                    </td>
                                                </tr>
                                            ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {isTaxInvoice && (
                <div className="no-print mb-3 border rounded p-3 bg-light">
                    <Form.Label className="fw-semibold">Tax invoice additional information</Form.Label>
                    <Form.Control
                        as="textarea"
                        rows={3}
                        value={notesDraft}
                        onChange={(e) => setNotesDraft(e.target.value)}
                        readOnly={isHistoricalCancelledInvoice}
                        placeholder="Type any extra information to print on the tax invoice"
                    />
                    <div className="mt-2 text-end">
                        <Button size="sm" variant="outline-primary" onClick={handleSaveNotes} disabled={savingNotes || isHistoricalCancelledInvoice}>
                            {savingNotes ? "Saving..." : "Save Additional Information"}
                        </Button>
                    </div>
                </div>
            )}

            {isTaxInvoice ? (
                <section
                    key={`${taxPrintFormat}-${JSON.stringify(taxPrintOptions)}`}
                    className="tax-invoice-sheet"
                >
                    <header className="tax-company-header">
                        <div>
                            <img className="tax-company-logo" src={logo} alt="Maruka Technologies" />
                        </div>
                        <div>
                            <div className="tax-company-name">{company.name}</div>
                            <div>{company.addressLines.join(", ")}</div>
                            <div className="tax-company-details">
                                <div className="tax-contact-line"><span>Tel</span><span>: {company.phone || "-"}</span></div>
                                <div className="tax-contact-line"><span>e-mail</span><span>: {company.email || "-"}</span></div>
                            </div>
                        </div>
                    </header>

                    <div className="tax-topline">
                        <div className="tax-title">Tax Invoice</div>
                        <div className="tax-page-no">1/1</div>
                    </div>

                    <div className="tax-two-col">
                        <div className="tax-box">
                            <span className="tax-label">Date of Invoice</span>
                            <span className="tax-value">{formatDate(invoice.issuedDate)}</span>
                        </div>
                        <div className="tax-box">
                            <span className="tax-label">Tax Invoice No</span>
                            <span className="tax-value">{invoiceNo}</span>
                        </div>
                        <div className="tax-box tax-party-box">
                            <TaxPartyRow label="Supplier's TIN">{company.tin || "-"}</TaxPartyRow>
                            <TaxPartyRow label="Supplier's Name">{company.name}</TaxPartyRow>
                            <TaxPartyRow label="Address">{company.addressLines.join("\n")}</TaxPartyRow>
                            <TaxPartyRow label="Telephone No">{company.phone || "-"}</TaxPartyRow>
                        </div>
                        <div className="tax-box tax-party-box">
                            <TaxPartyRow label="Purchaser's TIN">{displayCustomer?.tin || displayCustomer?.taxId || displayCustomer?.vatNumber || "-"}</TaxPartyRow>
                            <TaxPartyRow label="Purchaser's Name">{displayCustomer?.comName || displayCustomer?.name || "N/A"}</TaxPartyRow>
                            <TaxPartyRow label="Address">{splitLines(displayCustomer?.comAddress || displayCustomer?.pAddr || displayCustomer?.address).join("\n") || "-"}</TaxPartyRow>
                            <TaxPartyRow label="Telephone No">{getCustomerPhone(displayCustomer) || "-"}</TaxPartyRow>
                        </div>
                    </div>

                    <div className="tax-meta-grid">
                        <div className="tax-box">
                            <span className="tax-label">Date of Delivery</span>
                            <span className="tax-value">{formatDate(deliveryDate)}</span>
                        </div>
                        <div className="tax-box">
                            <span className="tax-label">Place of Supply</span>
                            <span className="tax-value">{settings["app.company.placeOfSupply"] || settings["app.company.city"] || company.name}</span>
                        </div>
                        <div className="tax-box">
                            <span className="tax-label">Job Number</span>
                            <span className="tax-value">{jobRef !== "-" ? jobRef : inquiryRef}</span>
                        </div>
                        <div className="tax-box">
                            <span className="tax-label">PO Number</span>
                            <span className="tax-value">{invoice.poNumber || "-"}</span>
                        </div>
                    </div>

                    {taxPrintOptions.showNotes && (
                    <div className="tax-full-box">
                        <strong>Additional Information</strong>
                        <div>{invoice.notes || "-"}</div>
                    </div>
                    )}

                    {(shouldRenderTaxLines || shouldRenderTaxSummary) && <table
                        key={`${taxPrintFormat}-${JSON.stringify(taxPrintOptions)}`}
                        className="tax-items"
                    >
                        {shouldRenderTaxLines && <thead>
                            <tr>
                                {showTaxLineColumns.code && <th className="code">Item Code</th>}
                                <th className="desc">Description of Goods or Services</th>
                                {showTaxLineColumns.qty && <th className="qty">Quantity</th>}
                                {showTaxLineColumns.unit && <th className="uom">UoM</th>}
                                {showTaxLineColumns.unitPrice && <th className="unit">Unit Price</th>}
                                {showTaxLineColumns.amount && <th className="amount">Amount<br />Excluding VAT<br />(Rs.)</th>}
                            </tr>
                        </thead>}
                        <tbody>
                            {paddedTaxRows.map((item, index) => (
                                <tr
                                    key={item.key || `${item.description}-${index}`}
                                    className={`${item.isComponent ? "tax-component-row" : ""} ${!item.isCustom && taxVisibility[item.key] === false ? "visibility-editor-hidden" : ""}`}
                                >
                                    {showTaxLineColumns.code && <td className="code">{item.description ? item.itemCode || "" : ""}</td>}
                                    <td className={item.isSubItem ? "tax-subitem" : ""}>
                                        {!item.isCustom && item.description && (
                                            <Form.Check type="checkbox" className="visibility-checkbox d-inline-block me-2"
                                                aria-label={`Show ${item.description}`} checked={taxVisibility[item.key] !== false}
                                                onChange={() => toggleTaxVisibility(item.key)} disabled={!canEditPrintLayout} />
                                        )}
                                        {item.description}
                                    </td>
                                    {showTaxLineColumns.qty && (
                                        <td className="qty">{item.description && (!item.isSubItem || taxPrintOptions.showItemQuantities) ? formatQuantity(item.quantity) : ""}</td>
                                    )}
                                    {showTaxLineColumns.unit && (
                                        <td className="uom">{item.description && (!item.isSubItem || taxPrintOptions.showItemUnits) ? item.unit || "" : ""}</td>
                                    )}
                                    {showTaxLineColumns.unitPrice && (
                                        <td className="unit">
                                            {item.description && (item.isCustom || (item.isComponent && taxPrintOptions.showComponentPrices) || (item.isSubItem && taxPrintOptions.showItemUnitPrices))
                                                ? money(item.unitPrice)
                                                : ""}
                                        </td>
                                    )}
                                    {showTaxLineColumns.amount && (
                                        <td className="amount">
                                            {item.description && (item.isCustom || (item.isComponent && taxPrintOptions.showComponentPrices) || (item.isSubItem && taxPrintOptions.showItemTotals))
                                                ? money(item.total)
                                                : ""}
                                        </td>
                                    )}
                                </tr>
                            ))}
                            {taxPrintOptions.showDiscount && invoiceDiscountAmount > 0.004 && (
                            <tr>
                                <td className="tax-summary-label" colSpan={taxSummaryColSpan}>Discount</td>
                                <td className="amount">-{money(invoiceDiscountAmount)}</td>
                            </tr>
                            )}
                            {taxPrintOptions.showSubtotal && (
                            <tr>
                                <td className="tax-summary-label" colSpan={taxSummaryColSpan}>Total Value of Supply</td>
                                <td className="amount">{money(printedSubtotal)}</td>
                            </tr>
                            )}
                            {taxPrintOptions.showVat && (
                            <tr>
                                <td className="tax-summary-label" colSpan={taxSummaryColSpan}>VAT Amount (Total Value of Supply @ {printedVatTotal > 0 ? `${vatPercent}%` : "0%"})</td>
                                <td className="amount">{money(printedVatTotal)}</td>
                            </tr>
                            )}
                            {taxPrintOptions.showOtherTax && printedOtherTaxTotal > 0 && (
                                <tr>
                                    <td className="tax-summary-label" colSpan={taxSummaryColSpan}>Other Tax Amount</td>
                                    <td className="amount">{money(printedOtherTaxTotal)}</td>
                                </tr>
                            )}
                            {taxPrintOptions.showTotalAmount && (
                            <tr>
                                <td className="tax-summary-label" colSpan={taxSummaryColSpan}><strong>Total Amount</strong></td>
                                <td className="amount">{money(printedDocumentTotal)}</td>
                            </tr>
                            )}
                            {taxPrintOptions.showPayments && totalReceived > 0 && (
                                <tr>
                                    <td className="tax-summary-label" colSpan={taxSummaryColSpan}>Payments Received</td>
                                    <td className="amount">{money(totalReceived)}</td>
                                </tr>
                            )}
                            {taxPrintOptions.showTotalDue && (
                            <tr>
                                <td className="tax-summary-label" colSpan={taxSummaryColSpan}><strong>Total Due</strong></td>
                                <td className="amount"><strong>{money(balanceDue)}</strong></td>
                            </tr>
                            )}
                        </tbody>
                    </table>}

                    {(taxPrintOptions.showAmountWords || taxPrintOptions.showModeOfPayment || taxPrintOptions.showCustomerRef) && (
                    <div className="tax-bottom-lines">
                        {taxPrintOptions.showAmountWords && (
                        <div className="tax-bottom-line">
                            <span className="tax-bottom-label">Total Amount In word</span>
                            <span>{amountToWords(printedDocumentTotal)}</span>
                        </div>
                        )}
                        {taxPrintOptions.showModeOfPayment && (
                        <div className="tax-bottom-line">
                            <span className="tax-bottom-label">Mode of Payment</span>
                            <span>{taxModeOfPayment}</span>
                        </div>
                        )}
                        {taxPrintOptions.showCustomerRef && (
                        <div className="tax-bottom-line">
                            <span className="tax-bottom-label">Customer Ref No</span>
                            <span>{invoice.poNumber || "-"}</span>
                        </div>
                        )}
                    </div>
                    )}

                    {((taxPrintOptions.showTerms && taxTerms.length > 0) || (taxPrintOptions.showNotes && taxNotes.length > 0)) && (
                        <div className="tax-terms-notes">
                            {taxPrintOptions.showTerms && taxTerms.length > 0 && (
                                <>
                                    <div className="tax-terms-title">Terms and Conditions</div>
                                    <ol className="tax-terms-list">
                                        {taxTerms.map((term, index) => (
                                            <li key={`term-${index}`}>{term}</li>
                                        ))}
                                    </ol>
                                </>
                            )}
                            {taxPrintOptions.showNotes && taxNotes.length > 0 && (
                                <>
                                    <div className="tax-terms-title">Notes</div>
                                    <ol className="tax-terms-list">
                                        {taxNotes.map((note, index) => (
                                            <li key={`note-${index}`}>{note}</li>
                                        ))}
                                    </ol>
                                </>
                            )}
                        </div>
                    )}

                    {taxPrintOptions.showSignatures && (
                    <div className="tax-signatures">
                        <div>Prepared By</div>
                        <div>Checked By</div>
                        <div>Authorized By</div>
                    </div>
                    )}
                </section>
            ) : (
            <section className="invoice-sheet">
                <header className="invoice-header">
                    <div className="invoice-company">
                        <div className="invoice-company-name">{company.name}</div>
                        {company.addressLines.map((line) => <div key={line}>{line}</div>)}
                        {company.phone && <div>{company.phone}</div>}
                        {company.email && <div>{company.email}</div>}
                        {company.tin && <div>TIN: {company.tin}</div>}
                    </div>
                    <div className="invoice-logo-wrap">
                        <img className="invoice-logo" src={logo} alt="Maruka Technologies" />
                    </div>
                </header>

                <div className="invoice-top-grid">
                    <div className="invoice-address">
                        <div className="invoice-address-title">{addressTitle}</div>
                        {getCustomerLines(displayCustomer).map((line, idx) => (
                            <div className="invoice-address-line" key={`${line}-${idx}`}>{line}</div>
                        ))}
                    </div>
                    <div className="invoice-meta-panel">
                        <div className="invoice-title">{documentTitle} {invoiceNo}</div>
                        <div className="invoice-meta-row">
                            <span className="invoice-meta-label">DATE</span>
                            <span>{formatDate(invoice.issuedDate)}</span>
                        </div>
                        <div className="invoice-meta-row">
                            <span className="invoice-meta-label">{dueDateLabel}</span>
                            <span>{formatDate(invoice.dueDate)}</span>
                        </div>
                    </div>
                </div>

                <div className="invoice-reference-rule" />

                <div className="invoice-project-meta">
                    <div>
                        <div className="invoice-project-label">PO NO</div>
                        <div className="invoice-project-value">{invoice.poNumber || "-"}</div>
                    </div>
                    <div>
                        <div className="invoice-project-label">PROJECT NO</div>
                        <div className="invoice-project-value">{jobRef !== "-" ? `${jobRef} (${projectText})` : (displaySubject || projectText)}</div>
                    </div>
                </div>

                {showStandardLines && (
                <table className="invoice-items">
                    <thead>
                        <tr>
                            <th>DESCRIPTION</th>
                            {showStandardQty && <th className="qty">QTY</th>}
                            {showStandardRate && <th className="rate">RATE</th>}
                            {showStandardAmount && <th className="amount">AMOUNT</th>}
                        </tr>
                    </thead>
                    <tbody>
                        {standardInvoiceRows.map((item, index) => (
                            <tr key={item.key || `${item.description}-${index}`} className={!item.isCustom && taxVisibility[item.key] === false ? "visibility-editor-hidden" : ""}>
                                <td>
                                    {!item.isCustom && item.description && (
                                        <Form.Check type="checkbox" className="visibility-checkbox d-inline-block me-2"
                                            aria-label={`Show ${item.description}`} checked={taxVisibility[item.key] !== false}
                                            onChange={() => toggleTaxVisibility(item.key)} disabled={!canEditPrintLayout} />
                                    )}
                                    {item.description}
                                </td>
                                {showStandardQty && <td className="qty">{formatQuantity(item.quantity)}</td>}
                                {showStandardRate && <td className="rate">{money(item.unitPrice)}</td>}
                                {showStandardAmount && <td className="amount">{money(item.total)}</td>}
                            </tr>
                        ))}
                    </tbody>
                </table>
                )}

                {(taxPrintOptions.showNotes || showStandardSummary) && (
                <div className="invoice-footer-grid">
                    {taxPrintOptions.showNotes && (
                    <div className="invoice-notes">
                        <p><strong>Warranty</strong></p>
                        <p>One Year Against Manufacturing Defects</p>
                        {isProforma && (
                            <>
                                <p>- Payment Terms: 50% Advance &amp; Balance prior to delivery</p>
                                <table className="bank-table">
                                    <tbody>
                                        {bankDetails.map(([label, value]) => (
                                            <tr key={label}>
                                                <td>{label} :</td>
                                                <td>{value}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </>
                        )}
                    </div>
                    )}

                    {showStandardSummary && (
                    <div className="invoice-summary">
                        {(showTax || isProforma || totalReceived > 0 || usesCustomLines || (taxPrintOptions.showDiscount && invoiceDiscountAmount > 0.004)) && (
                            <>
                                {taxPrintOptions.showSubtotal && (
                                <div className="invoice-summary-row">
                                    <span>SUBTOTAL</span>
                                    <span>{money(printedSubtotal)}</span>
                                </div>
                                )}
                                {taxPrintOptions.showDiscount && invoiceDiscountAmount > 0.004 && (
                                <div className="invoice-summary-row">
                                    <span>DISCOUNT</span>
                                    <span>-{money(invoiceDiscountAmount)}</span>
                                </div>
                                )}
                                {(showTax || usesCustomLines) && (taxPrintOptions.showVat || taxPrintOptions.showOtherTax) && (
                                    <div className="invoice-summary-row">
                                        <span>TAX</span>
                                        <span>{money(printedTaxTotal)}</span>
                                    </div>
                                )}
                                {taxPrintOptions.showTotalAmount && (
                                <div className="invoice-summary-row">
                                    <span>TOTAL</span>
                                    <span>{money(printedDocumentTotal)}</span>
                                </div>
                                )}
                                {taxPrintOptions.showPayments && totalReceived > 0 && (
                                    <div className="invoice-summary-row">
                                        <span>PAYMENTS</span>
                                        <span>{money(totalReceived)}</span>
                                    </div>
                                )}
                            </>
                        )}
                        {taxPrintOptions.showTotalDue && (
                        <div className="invoice-due">
                            <div className="invoice-due-label">TOTAL DUE</div>
                            <div className="invoice-due-value">LKR {money(balanceDue)}</div>
                        </div>
                        )}
                    </div>
                    )}
                </div>
                )}

                {isProforma && taxPrintOptions.showSignatures && (
                    <div className="acceptance">
                        <div>Accepted By</div>
                        <div>Accepted Date</div>
                    </div>
                )}

            </section>
            )}
        </div>
    );
};

export default InvoiceView;
