export const MenuConfig = [
    {
        id: "home",
        title: "Dashboard",
        icon: "FaHome",
        path: "/dashboard", // Direct Link
        subItems: [
            // Hidden logical items
            { id: "dashboard.pending_approvals", title: "Widget: Pending Approvals", path: "#", hidden: true },
            { id: "dashboard.my_attendance", title: "Widget: My Attendance", path: "#", hidden: true },
        ]
    },
    {
        id: "executive.dashboard",
        title: "Executive Dashboard",
        icon: "FaChartLine",
        path: "/executive-dashboard",
        adminOnly: true,
        subItems: []
    },
    {
        id: "project.summary.dashboard",
        title: "Project Summary Dashboard",
        icon: "FaChartLine",
        path: "/project-summary-dashboard",
        adminOnly: true,
        subItems: []
    },
    {
        id: "projects",
        title: "Projects",
        icon: "FaProjectDiagram",
        subItems: [
            { id: "projects.my_projects", title: "My Projects", path: "/projects/search" },
            { id: "projects.task_control", title: "Task Control Center", path: "/projects/tasks" },
            { id: "projects.create", title: "New Project", path: "/projects/create" },
            { id: "projects.estimation", title: "Estimation", path: "/projects/estimation" },

            // Component-Level Permissions (Hidden from Sidebar)
            { id: "projects.payments", title: "Access Payments", path: "#", hidden: true },
            { id: "projects.files", title: "Access Files", path: "#", hidden: true },
            { id: "projects.delivery", title: "Access Delivery Schedule", path: "#", hidden: true },
        ]
    },
    {
        id: "inventory",
        title: "Inventory",
        icon: "FaBoxes",
        subItems: [
            { id: "inventory.dashboard", title: "Dashboard", path: "/inventory/dashboard" }, // NEW
            { id: "inventory.search", title: "Stock Search", path: "/inventory/search" },
            { id: "inventory.stock_taking", title: "Stock Taking", path: "/inventory/stock-taking" },
            { id: "inventory.audit_approvals", title: "Audit Approvals", path: "/inventory/audit-approvals" },
            { id: "inventory.products", title: "Products", path: "/product/create" },
            { id: "inventory.pr", title: "Purchase Requests", path: "/inventory/pr" },
            { id: "inventory.internal", title: "New Request", path: "/item/requests" },
            { id: "inventory.my_requests", title: "My Requests", path: "/item/my-requests" }, // NEW
            { id: "inventory.fulfil", title: "Fulfil Requests", path: "/stores/fulfil-requests" },
            { id: "inventory.return", title: "Returns", path: "/inventory/return" },
            { id: "inventory.approvals", title: "Internal Return Approvals", path: "/inventory/returns/approvals" },
            { id: "inventory.supplier_approvals", title: "Supplier Return Approvals", path: "/inventory/supplier-returns/approvals" },
        ]
    },
    {
        id: "procurement",
        title: "Procurement",
        icon: "FaChartLine",
        subItems: [
            { id: "procurement.dashboard", title: "Dashboard", path: "/procurement/dashboard" }, // NEW
            { id: "procurement.planning", title: "Stores Planning", path: "/stores/planning" },
            { id: "procurement.pos", title: "Purchase Orders", path: "/pos" },
            { id: "procurement.pos_create", title: "Create PO", path: "/pos/create" },
            { id: "procurement.pending", title: "Pending Items", path: "/stores/pending-to-po" },
            { id: "procurement.grn", title: "Receive (GRN)", path: "/grn" },
            { id: "procurement.grn_history", title: "GRN History", path: "/grns" },
            { id: "procurement.grn_accept", title: "Accept GRN for Payment", path: "#", hidden: true },
            { id: "procurement.grn_payment_verify", title: "Verify GRN Payments", path: "#", hidden: true },
            { id: "procurement.grn_print_approve", title: "Approve GRN Printing", path: "#", hidden: true },
            { id: "procurement.transfers", title: "Transfers", path: "/transfers/inbox" },
        ]
    },
    {
        id: "hr",
        title: "HR & Team",
        icon: "FaUsers",
        subItems: [
            { id: "hr.directory", title: "Directory", path: "/employee/list" },
            { id: "hr.stats", title: "Statistics", path: "/hr/dashboard" }, // NEW Link
            { id: "hr.attendance", title: "Attendance", path: "/attendance" },
            { id: "hr.leave", title: "Leave", path: "/leave" },
            { id: "hr.leave_approvals", title: "Leave Approvals", path: "#", hidden: true },
            { id: "hr.payroll", title: "Payroll", path: "/salary" },
            { id: "hr.config", title: "Configuration", path: "/hr/config" },
        ]
    },
    {
        id: "partners",
        title: "Partners",
        icon: "FaBriefcase",
        subItems: [
            { id: "partners.dashboard", title: "Dashboard", path: "/partners/dashboard" },
            { id: "partners.customers", title: "Customers", path: "/customer/view" },
            { id: "partners.suppliers", title: "Suppliers", path: "/supplier/search" },
        ]
    },
    {
        id: "reports",
        title: "Reports",
        icon: "FaChartLine",
        subItems: [
            { id: "reports.interactive", title: "Interactive Dashboard", path: "/dashboard/interactive" },
            { id: "reports.dashboard", title: "Reports Dashboard", path: "/reports" },
            { id: "reports.sales_revenue", title: "Sales Revenue", path: "/reports/sales-revenue" },
            { id: "reports.stock", title: "Stock Valuation", path: "/reports/stock" },
            { id: "reports.stock_control", title: "Stock Control Center", path: "/reports/stock-control" },
            { id: "reports.payables", title: "Payables Report", path: "/reports/payables" },
            { id: "reports.receivables", title: "Receivables Report", path: "/reports/receivables" },
            { id: "reports.leave", title: "Leave Utilization", path: "/reports/leave" },
            { id: "reports.all_tasks", title: "All Projects Task Report", path: "/reports/all-tasks" },
            // Add Project Material if route exists, keeping it safe for now:
            // { id: "reports.project_material", title: "Project Material", path: "/reports/project-material" }, 
        ]
    },
    {
        id: "finance",
        title: "Sales & Finance",
        icon: "FaBriefcase",
        subItems: [
            { id: "finance.dashboard", title: "Finance Dashboard", path: "/finance/dashboard" },
            { id: "finance.expenses", title: "Expenses", path: "/finance/expenses" },
            { id: "finance.migration", title: "Migration", path: "/finance/migration" },
            { id: "finance.income", title: "Income", path: "/finance/income" },
            { id: "finance.cancelled_invoices", title: "Cancelled Invoices Register", path: "/finance/cancelled-invoices" },
            { id: "finance.credit_notes", title: "Credit Notes Register", path: "/finance/credit-notes" },
            { id: "finance.payment_reversal_requests", title: "Payment Reversal Requests", path: "/finance/payment-reversal-requests", adminOnly: true },
            { id: "finance.accounts", title: "Chart of Accounts", path: "/finance/accounts" }, // NEW
            { id: "finance.journals", title: "Journal Entries", path: "/finance/journals" },  // NEW
            { id: "finance.approvals", title: "Petty Cash Approvals", path: "/finance/petty-cash-approvals" },
            { id: "finance.loans", title: "Loan Management", path: "/finance/loans" },
            { id: "finance.reports", title: "Financial Statements", path: "/finance/reports" },
            { id: "finance.assets", title: "Asset Register", path: "/assets" },
        ]
    },
    {
        id: "settings",
        title: "Settings",
        icon: "FaCogs",
        subItems: [
            { id: "settings.notifications", title: "My Notification Preferences", path: "/my-notifications" },
            { id: "settings.rules", title: "Notification Logic (Admin)", path: "/admin/notification-rules" },
            { id: "settings.roles", title: "Role Management", path: "/admin/roles" },
            { id: "settings.portal_dashboard", title: "Portal Dashboard", path: "/admin/portal-dashboard" },
            { id: "settings.stock_verification", title: "Stock Verification", path: "/admin/stock-verification" },
            { id: "settings.config", title: "System Config", path: "/admin/config" },
            { id: "settings.workflows", title: "Workflows", path: "/admin/workflows" },
            { id: "settings.estimation", title: "Estimation Settings", path: "/settings" },
            { id: "settings.departments", title: "Departments", path: "/departments" },
            { id: "settings.new_department", title: "New Department", path: "/departments/new" },
            { id: "settings.super_admin", title: "System Reset (DANGER)", path: "/admin/super-admin" },
        ]
    }
];
