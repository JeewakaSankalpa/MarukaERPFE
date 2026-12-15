import "./components/Styles/App.css";
import "./styleSheets/responsive-foundations.css";
import "./styleSheets/responsive-dense.css";

import React from "react";
import {
    HashRouter as Router,
    Routes,
    Route,
    Navigate,
    useLocation,
    useParams,
    useNavigate,
} from "react-router-dom";

import Login from "./components/Login";
import Dashboard from "./components/Dashboard";
import InteractiveDashboard from "./components/Dashboard/InteractiveDashboard";
import ExecutiveDashboard from "./components/Dashboard/ExecutiveDashboard";
import ProjectSummaryDashboard from "./components/Dashboard/ProjectSummaryDashboard";
import SupplierCustomerDashboard from "./components/Dashboard/SupplierCustomerDashboard";
import SystemConfiguration from "./components/SystemConfiguration";

import InventoryAdd from "./components/Inventory/InventoryAdd";
import InventoryDashboard from "./components/Inventory/InventoryDashboard"; // NEW
import InventoryView from "./components/Inventory/InventoryView";
import Header from "./components/ReusableComponents/Header";
import NewSideBar from "./components/ReusableComponents/NewSideBar";
import InventoryReturn from "./components/Inventory/InventoryReturn";
import ReturnToInventory from "./components/Project/ReturnToInventory";
import InternalReturnApprovals from "./components/Inventory/InternalReturnApprovals";
import SupplierReturnApprovals from "./components/Inventory/SupplierReturnApprovals";
import UserCreate from "./components/Users/UserCreate";
import UserSearch from "./components/Users/UserSearch";
import CustomerCreate from "./components/Customer/CustomerCreate";
import CustomerView from "./components/Customer/CustomerView";
import ProjectCreate from "./components/Project/ProjectCreate";
import ProjectSearch from "./components/Project/ProjectSearch";
import PrivateRoute from "./components/routes/PrivateRoute";
import ProjectDetails from "./components/Project/ProjectDetails";
import WorkflowBuilder from "./components/workflow/WorkflowBuilder";
import WorkflowList from "./components/workflow/WorkflowList"; // NEW
import ItemAdd from "./components/Inventory/ItemAdd";
// import { useAuth } from "./context/AuthContext";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import SupplierCreate from "./components/Supplier/SupplierPage";
import ProductCreate from "./components/Inventory/ProductPage";
import PurchaseRequestPage from "./components/Inventory/PurchaseRequestPage";
import StoresPlanningPage from "./components/Stores/StoresPlanningPage";
import PendingToPOPage from "./components/Stores/PendingToPOPage";
import TransfersInbox from "./components/Transfers/TransferInbox";
import POListView from "./components/PO/POListView";
import GRNReceivePage from "./components/GRN/GRNRecievePage";
import GRNListView from "./components/GRN/GRNListView";
import GRNRateCorrectionPage from "./components/GRN/GRNRateCorrectionPage";
import ProcurementDashboard from "./components/GRN/ProcurementDashboard"; // NEW
import ItemRequestForm from "./components/Requests/ItemRequestForm";
import MyRequestList from "./components/Requests/MyRequestList"; // NEW
import DepartmentList from "./components/Departments/DepartmentList";
import DepartmentForm from "./components/Departments/DepartmentForm";
import IRFulfilmentPage from "./components/Requests/IRFulfilmentPage";
import ProjectEstimationPage from "./components/estimates/ProjectEstimationPage";
import PurchaseOrderDetails from "./components/PO/PurchaseOrderDetails";
import POPrint from "./components/PO/POPrint";
import POCreateManual from "./components/PO/POCreateManual";
import NotificationsPage from "./components/ReusableComponents/NotificationsPage";
import BrandedDialogHost from "./components/ReusableComponents/BrandedDialogHost";
import ReportsPage from "./components/Reports/ReportsPage";
import SalesRevenueReport from "./components/Reports/SalesRevenueReport";
import EmployeeCreate from "./components/Employee/EmployeeCreate";
import EmployeeList from "./components/Employee/EmployeeList";
import EmployeeProfile from "./components/Employee/EmployeeProfile";
import SalaryManagement from "./components/Employee/SalaryManagement";
import SalaryBatchPrint from "./components/Employee/SalaryBatchPrint";
import HRConfiguration from "./components/HumanResources/HRConfiguration";
import HRStatsDashboard from "./components/HumanResources/HRStatsDashboard"; // NEW Import
import SalaryReport from "./components/Employee/Reports/SalaryReport";
import LeaveUtilizationReport from "./components/Employee/Reports/LeaveUtilizationReport";
import ProjectMaterialReport from "./components/Inventory/Reports/ProjectMaterialReport";
import StockValuationReport from "./components/Inventory/Reports/StockValuationReport";
import StockControlCenter from "./components/Inventory/Reports/StockControlCenter";
import PayablesReport from './components/Inventory/Reports/PayablesReport';
import ReceivablesReport from './components/Inventory/Reports/ReceivablesReport';
import ExpensesPage from './components/finance/ExpensesPage';
import FinanceDashboard from './components/finance/FinanceDashboard';
import TaxPage from './components/finance/TaxPage';
import LoanManagement from './components/finance/LoanManagement';
import FinanceReportsPage from './components/finance/FinanceReportsPage';
import IncomePage from './components/finance/IncomePage';
import InvoiceFinancialRegisters from './components/finance/InvoiceFinancialRegisters';
import AccountsPage from './components/finance/AccountsPage';
import JournalEntryList from './components/finance/JournalEntryList';
import PettyCashApprovalPage from './components/finance/PettyCashApprovalPage';
import MigrationPayablesPage from './components/finance/MigrationPayablesPage';
import LeaveRequestPage from "./components/Employee/LeaveRequestPage";
import AttendancePage from "./components/Employee/AttendancePage";
import StockTakingPage from "./components/Inventory/Adjustments/StockTakingPage";
import StockAuditApprovalsPage from "./components/Inventory/Adjustments/StockAuditApprovalsPage";
import AssetRegister from "./components/Assets/AssetRegister";
import QuotationPrint from "./components/Projects/QuotationPrint";
import InvoiceView from "./components/Projects/InvoiceView";
import CreditNoteView from "./components/Projects/CreditNoteView";
import AllTasksReport from "./components/Projects/Tasks/AllTasksReport";
import TaskControlCenter from "./components/Projects/Tasks/TaskControlCenter";
import "./components/Projects/Tasks/TaskControlCenter.css";
// import QuotationList from "./components/Sales/QuotationList";
// import QuotationPage from "./components/Sales/QuotationPage";
import SettingsPage from "./components/settings/SettingsPage";
import MyNotificationsPage from "./components/settings/MyNotificationsPage";
import NotificationRulesPage from "./components/settings/NotificationRulesPage";
import RoleManagement from "./components/settings/RoleManagement";
import StockVerificationPage from "./components/settings/StockVerificationPage";
import PortalDashboardSettings from "./components/settings/PortalDashboardSettings";
import SuperAdminPage from "./components/admin/SuperAdminPage";
import ItemRequestTraceAdminPage from "./components/admin/ItemRequestTraceAdminPage";
import PortalDashboard from "./components/Portal/PortalDashboard";



/* ---------------- Layout ---------------- */
/* ---------------- Layout ---------------- */
function Layout({ children }) {
    const location = useLocation();
    const isLoginRoute = location.pathname === "/login";
    const isPortalRoute = location.pathname.startsWith("/portal");
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = React.useState(false);

    React.useEffect(() => {
        setIsMobileSidebarOpen(false);
    }, [location.pathname]);

    React.useEffect(() => {
        if (!isMobileSidebarOpen) return undefined;

        const closeOnEscape = (event) => {
            if (event.key === "Escape") setIsMobileSidebarOpen(false);
        };

        document.addEventListener("keydown", closeOnEscape);
        return () => document.removeEventListener("keydown", closeOnEscape);
    }, [isMobileSidebarOpen]);

    if (isLoginRoute || isPortalRoute) return <>{children}</>;

    return (
        <div className="app-container">
            <Header onToggleSidebar={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)} />
            <div className="main-content">
                <NewSideBar
                    isMobileOpen={isMobileSidebarOpen}
                    onClose={() => setIsMobileSidebarOpen(false)}
                />
                {/* Mobile Overlay */}
                {isMobileSidebarOpen && (
                    <button
                        type="button"
                        className="sidebar-overlay d-md-none"
                        onClick={() => setIsMobileSidebarOpen(false)}
                        aria-label="Close navigation menu"
                    />
                )}
                <div className="page-content">
                    {children}
                </div>
            </div>
        </div>
    );
}

/* --------------- Route Wrappers --------------- */
function DepartmentFormRouteWrapper() {
    const params = useParams();
    const navigate = useNavigate();
    return <DepartmentForm id={params.id} onDone={(id) => navigate(`/departments/${id}`)} />;
}

function DepartmentListRouteWrapper() {
    const navigate = useNavigate();
    return (
        <DepartmentList
            onOpenForm={(id) => navigate(id ? `/departments/${id}` : "/departments/new")}
        />
    );
}

function DepartmentFormNewRouteWrapper() {
    const navigate = useNavigate();
    return <DepartmentForm onDone={(id) => navigate(`/departments/${id}`)} />;
}

function POListRouteWrapper() {
    const navigate = useNavigate();
    return <POListView onOpenGRN={(poId) => navigate(`/grn?poId=${poId}`)} />;
}

function GRNRouteWrapper() {
    const location = useLocation();
    const params = new URLSearchParams(location.search);
    return <GRNReceivePage poId={params.get("poId")} />;
}

function POCreateManualRouteWrapper() {
    const navigate = useNavigate();
    return <POCreateManual onCreated={() => navigate(`/pos`)} />;
}

function POEditManualRouteWrapper() {
    const navigate = useNavigate();
    const { id } = useParams();
    return <POCreateManual poId={id} onCreated={(poId) => navigate(`/pos/${poId || id}`)} />;
}

function CustomerViewRouteWrapper() {
    const navigate = useNavigate();
    return <CustomerView onEditCustomer={(customer) => navigate(`/customer/edit/${customer.id}`)} />;
}

function ProjectEstimationRouteWrapper() {
    const { id } = useParams();
    return <ProjectEstimationPage projectId={id} />;
}

function PortalPreviewRouteWrapper({ type }) {
    const { id } = useParams();
    const location = useLocation();
    const params = new URLSearchParams(location.search);
    return <PortalDashboard type={type} previewId={id} previewLabel={params.get("name")} />;
}

/* ------------------- App ------------------- */
function App() {
    React.useEffect(() => {
        const selectZeroOnFocus = (event) => {
            const input = event.target;
            if (
                input instanceof HTMLInputElement &&
                input.type === "number" &&
                !input.disabled &&
                !input.readOnly &&
                /^0(?:\.0+)?$/.test(input.value)
            ) {
                input.select();
            }
        };

        const preventWheelChanges = (event) => {
            const input = event.target instanceof Element
                ? event.target.closest('input[type="number"]')
                : null;

            if (input && !input.disabled && !input.readOnly) {
                // Blurring cancels the native spinner change while preserving
                // normal page scrolling when the pointer is over the field.
                input.blur();
            }
        };

        document.addEventListener("focusin", selectZeroOnFocus);
        document.addEventListener("wheel", preventWheelChanges, { capture: true });

        return () => {
            document.removeEventListener("focusin", selectZeroOnFocus);
            document.removeEventListener("wheel", preventWheelChanges, { capture: true });
        };
    }, []);

    return (
        <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <BrandedDialogHost />
            <ToastContainer
                position="top-right"
                autoClose={3000}
                newestOnTop
                hideProgressBar
                closeButton={false}
                toastClassName="maruka-toast"
                bodyClassName="maruka-toast-body"
                style={{ zIndex: 99999 }}
            />
            <Layout>
                <Routes>
                    {/* Public */}
                    <Route path="/login" element={<Login />} />
                    <Route path="/" element={<Navigate to="/login" replace />} />

                    {/* Protected */}
                    <Route element={<PrivateRoute roles={["CUSTOMER", "CUSTOMER_PORTAL"]} />}>
                        <Route path="/portal/customer" element={<PortalDashboard type="customer" />} />
                    </Route>
                    <Route element={<PrivateRoute roles={["SUPPLIER", "SUPPLIER_PORTAL"]} />}>
                        <Route path="/portal/supplier" element={<PortalDashboard type="supplier" />} />
                    </Route>

                    <Route element={<PrivateRoute />}>
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/dashboard/interactive" element={<InteractiveDashboard />} />
                        <Route path="/notifications" element={<NotificationsPage />} />
                        <Route path="/notifications" element={<NotificationsPage />} />
                        <Route path="/settings" element={<SettingsPage />} />
                        <Route path="/my-notifications" element={<MyNotificationsPage />} />
                        <Route path="/user/profile" element={<EmployeeProfile />} />
                        <Route path="/employee/profile" element={<EmployeeProfile />} />
                    </Route>

                    <Route element={<PrivateRoute roles={["ADMIN", "SUPER_ADMIN"]} />}>
                        <Route path="/executive-dashboard" element={<ExecutiveDashboard />} />
                        <Route path="/project-summary-dashboard" element={<ProjectSummaryDashboard />} />
                        <Route path="/admin/portal-preview/customer/:id" element={<PortalPreviewRouteWrapper type="customer" />} />
                        <Route path="/admin/portal-preview/supplier/:id" element={<PortalPreviewRouteWrapper type="supplier" />} />
                        <Route path="/admin/item-request-trace" element={<ItemRequestTraceAdminPage />} />
                    </Route>

                    {/* Admin */}
                    <Route element={<PrivateRoute module="admin" />}>

                        {/* Users */}
                        <Route path="/user/create" element={<UserCreate mode="create" />} />
                        <Route path="/user/search" element={<UserSearch />} />
                        <Route path="/user/edit/:id" element={<UserCreate mode="edit" />} />
                        <Route path="/user/view/:id" element={<UserCreate mode="view" />} />
                    </Route>

                    {/* Human Resources */}
                    <Route element={<PrivateRoute module="hr" />}>
                        <Route path="/employee/create" element={<EmployeeCreate mode="create" />} />
                        <Route path="/employee/edit/:id" element={<EmployeeCreate mode="edit" />} />
                        <Route path="/employee/list" element={<EmployeeList />} />
                        <Route path="/salary" element={<SalaryManagement />} />
                        <Route path="/hr/config" element={<HRConfiguration />} />
                        <Route path="/hr/dashboard" element={<HRStatsDashboard />} /> {/* NEW Route */}
                        <Route path="/salary/report" element={<SalaryReport />} />
                        <Route path="/salary/print-batch/:month" element={<SalaryBatchPrint />} />
                        <Route path="/leave" element={<LeaveRequestPage />} />
                        <Route path="/attendance" element={<AttendancePage />} />
                        <Route path="/reports/leave" element={<LeaveUtilizationReport />} />
                    </Route>


                    {/* Inventory */}
                    <Route element={<PrivateRoute module="inventory" />}>
                        <Route path="/inventory" element={<InventoryDashboard />} />
                        <Route path="/inventory/dashboard" element={<InventoryDashboard />} />
                        <Route path="/inventory/add" element={<InventoryAdd />} />
                        <Route path="/item/add" element={<ItemAdd />} />
                        <Route path="/inventory/search" element={<InventoryView />} />
                        <Route path="/inventory/view" element={<InventoryView />} />
                        <Route path="/inventory/return" element={<InventoryReturn />} />
                        <Route path="/inventory/return-to-inventory" element={<ReturnToInventory />} />
                        <Route path="/inventory/returns/approvals" element={<InternalReturnApprovals />} />
                        <Route path="/inventory/supplier-returns/approvals" element={<SupplierReturnApprovals />} />
                        <Route path="/inventory/stock-taking" element={<StockTakingPage />} />
                        <Route path="/inventory/audit-approvals" element={<StockAuditApprovalsPage />} />
                        <Route path="/product/create" element={<ProductCreate />} />
                        <Route path="/inventory/pr" element={<PurchaseRequestPage />} />
                        <Route path="/item/requests" element={<ItemRequestForm />} />
                        <Route path="/item/requests/:id" element={<ItemRequestForm />} />
                        <Route path="/item/my-requests" element={<MyRequestList />} /> {/* NEW */}
                        <Route path="/stores/fulfil-requests" element={<IRFulfilmentPage />} />
                        <Route path="/reports/stock" element={<StockValuationReport />} />
                    </Route>

                    {/* Procurement */}
                    <Route element={<PrivateRoute module="procurement" />}>
                        <Route path="/procurement/dashboard" element={<ProcurementDashboard />} /> {/* NEW */}
                        <Route path="/stores/planning" element={<StoresPlanningPage />} />
                        <Route path="/stores/pending-to-po" element={<PendingToPOPage />} />
                        <Route path="/transfers/inbox" element={<TransfersInbox />} />
                        <Route path="/pos" element={<POListRouteWrapper />} />
                        <Route path="/pos/create" element={<POCreateManualRouteWrapper />} />
                        <Route path="/pos/:id/print" element={<POPrint />} />
                        <Route path="/pos/:id/edit" element={<POEditManualRouteWrapper />} />
                        <Route path="/pos/:id" element={<PurchaseOrderDetails />} />
                        <Route path="/grn" element={<GRNRouteWrapper />} />
                        <Route path="/grns" element={<GRNListView />} />
                        <Route path="/grns/:grnId/rate-correction" element={<GRNRateCorrectionPage />} />
                    </Route>

                    {/* Partners (Customers & Suppliers) */}
                    <Route element={<PrivateRoute module="partners" />}>
                        <Route path="/partners/dashboard" element={<SupplierCustomerDashboard />} />
                        <Route path="/customer/create" element={<CustomerCreate />} />
                        <Route path="/customer/view" element={<CustomerViewRouteWrapper />} />
                        <Route path="/customer/edit/:id" element={<CustomerCreate />} />
                        <Route path="/supplier/create" element={<SupplierCreate />} />
                        <Route path="/supplier/search" element={<SupplierCreate />} />
                    </Route>


                    {/* Projects */}
                    <Route element={<PrivateRoute module="projects" />}>
                        <Route path="/projects/create" element={<ProjectCreate mode="create" />} />
                        <Route path="/projects/search" element={<ProjectSearch />} />
                        <Route path="/projects/tasks" element={<TaskControlCenter />} />
                        <Route path="/projects/:id" element={<ProjectCreate mode="edit" />} />
                        <Route path="/projects/edit/:id" element={<ProjectCreate mode="edit" />} />
                        <Route path="/projects/view/:id" element={<ProjectCreate mode="view" />} />
                        <Route path="/projects/manage/:id" element={<ProjectDetails />} />
                        <Route path="/projects/workflow" element={<WorkflowBuilder />} />
                        <Route path="/projects/estimation" element={<ProjectEstimationPage />} />
                        <Route path="/projects/estimation/:id" element={<ProjectEstimationRouteWrapper />} />
                        <Route path="/projects/:projectId/quotation" element={<QuotationPrint />} />
                        <Route path="/invoices/:id" element={<InvoiceView />} />
                        <Route path="/invoices/:id/credit-note" element={<CreditNoteView />} />
                        <Route path="/reports/project-material" element={<ProjectMaterialReport />} />
                    </Route>


                    {/* Sales & Finance (Combined in MenuConfig as 'finance') */}
                    <Route element={<PrivateRoute module="finance" />}>
                        <Route path="/finance/dashboard" element={<FinanceDashboard />} />
                        <Route path="/finance/accounts" element={<AccountsPage />} />
                        <Route path="/finance/journals" element={<JournalEntryList />} />
                        <Route path="/finance/expenses" element={<ExpensesPage />} />
                        <Route path="/finance/tax" element={<TaxPage />} />
                        <Route path="/finance/loans" element={<LoanManagement />} />
                        <Route path="/finance/loans" element={<LoanManagement />} />
                        <Route path="/finance/income" element={<IncomePage />} />
                        <Route path="/finance/cancelled-invoices" element={<InvoiceFinancialRegisters register="cancelled-invoices" />} />
                        <Route path="/finance/credit-notes" element={<InvoiceFinancialRegisters register="credit-notes" />} />
                        <Route path="/finance/payment-reversal-requests" element={<InvoiceFinancialRegisters register="payment-reversal-requests" />} />
                        <Route path="/finance/reports" element={<FinanceReportsPage />} />
                        <Route path="/finance/migration" element={<MigrationPayablesPage />} />
                        <Route path="/finance/migration-payables" element={<MigrationPayablesPage />} />
                        <Route path="/reports/payables" element={<PayablesReport />} />
                        <Route path="/reports/receivables" element={<ReceivablesReport />} />
                        <Route path="/assets" element={<AssetRegister />} />
                        <Route path="/finance/petty-cash-approvals" element={<PettyCashApprovalPage />} />
                    </Route>

                    {/* Reports */}
                    <Route element={<PrivateRoute module="reports" />}>
                        <Route element={<PrivateRoute module="reports.stock_control" />}>
                            <Route path="/reports/stock-control" element={<StockControlCenter />} />
                        </Route>
                        <Route path="/reports" element={<ReportsPage />} />
                        <Route path="/reports/sales-revenue" element={<SalesRevenueReport />} />
                        <Route path="/reports/all-tasks" element={<AllTasksReport />} />
                    </Route>

                    {/* Settings / Admin */}
                    <Route element={<PrivateRoute module="settings" />}>
                        <Route path="/admin/config" element={<SystemConfiguration />} />
                        <Route
                            path="/admin/super-admin"
                            element={
                                <PrivateRoute roles={["ADMIN", "SUPER_ADMIN"]}>
                                    <SuperAdminPage />
                                </PrivateRoute>
                            }
                        />
                        <Route path="/admin/workflows" element={<WorkflowList />} />
                        <Route path="/admin/notification-rules" element={<NotificationRulesPage />} />
                        <Route path="/admin/roles" element={<RoleManagement />} />
                        <Route path="/admin/portal-dashboard" element={<PortalDashboardSettings />} />
                        <Route path="/admin/stock-verification" element={<StockVerificationPage />} />
                        <Route path="/admin/workflow" element={<WorkflowBuilder />} />
                        <Route path="/admin/workflow/:id" element={<WorkflowBuilder />} />
                        <Route path="/departments" element={<DepartmentListRouteWrapper />} />
                        <Route path="/departments/new" element={<DepartmentFormNewRouteWrapper />} />
                        <Route path="/departments/:id" element={<DepartmentFormRouteWrapper />} />
                    </Route>

                </Routes>
            </Layout>
        </Router>
    );
}

export default App;
