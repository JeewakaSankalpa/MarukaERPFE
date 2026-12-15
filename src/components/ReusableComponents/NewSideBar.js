import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Colors from "../../resources/Colors";
import { useLocation, useNavigate } from "react-router-dom";
import {
  FaBoxes,
  FaBriefcase,
  FaHome,
  FaProjectDiagram,
  FaUsers,
  FaCogs,
  FaChartLine,
} from "react-icons/fa";
import NotificationBell from "./NotificationBell";

import { MenuConfig } from "../../resources/MenuConfig";

function NewSideBar({ isMobileOpen = false, onClose }) {
  const [collapsed, setCollapsed] = useState(false);
  const [hoveredMenu, setHoveredMenu] = useState(null);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (isMobileOpen) setCollapsed(false);
  }, [isMobileOpen]);

  // Role Access
  const userRole = (localStorage.getItem("role") || "EMPLOYEE").toUpperCase();
  const userModules = JSON.parse(localStorage.getItem("moduleAccess") || "[]");

  const hasAccess = (item) => {
    const isAdminRole = ["ADMIN", "SUPER_ADMIN"].includes(userRole);
    const isAdminDashboard =
      item.id === "executive.dashboard" || item.id === "project.summary.dashboard";

    if ((item.adminOnly || isAdminDashboard) && !isAdminRole) return false;

    // Check if ID is in access list
    if (!item.id) return true;

    // Special Restricted Items (Must have explicit permission, no hierarchy)
    if (item.id === "settings.super_admin") {
      return isAdminRole && userModules.includes("settings.super_admin");
    }

    if (item.id === "settings.portal_dashboard") {
      return isAdminRole;
    }

    // Admin dashboards are role-protected and should appear for all admins,
    // including existing installations that predate these menu permissions.
    if (isAdminDashboard) return true;

    // Exact Match
    if (userModules.includes(item.id)) return true;

    // Role inheritance for newly appended menus not yet seeded in DB
    if (item.id === "inventory.supplier_approvals" && userModules.includes("inventory.approvals")) return true;
    if (item.id === "finance.migration" && (
      userModules.includes("finance") ||
      userModules.includes("finance.expenses") ||
      userModules.includes("finance.accounts") ||
      userModules.includes("finance.reports")
    )) return true;
    if (["finance.cancelled_invoices", "finance.credit_notes"].includes(item.id) && (
      userModules.includes("finance") ||
      userModules.includes("finance.income") ||
      userModules.includes("finance.reports")
    )) return true;
    if (item.id === "settings.stock_verification" && (
      userModules.includes("settings") ||
      userModules.includes("settings.config") ||
      userModules.includes("settings.roles")
    )) return true;

    // The cross-project task workspace belongs to Projects. Allow existing
    // project users to see it before a separate child permission is seeded.
    if (item.id === "projects.task_control" && (
      userModules.includes("projects") ||
      userModules.includes("projects.my_projects")
    )) return true;

    return false;
  };


  const iconMap = {
    "FaHome": <FaHome size={18} />,
    "FaProjectDiagram": <FaProjectDiagram size={18} />,
    "FaBoxes": <FaBoxes size={18} />,
    "FaChartLine": <FaChartLine size={18} />,
    "FaUsers": <FaUsers size={18} />,
    "FaBriefcase": <FaBriefcase size={18} />,
    "FaCogs": <FaCogs size={18} />,
  };

  const menus = MenuConfig.map(menu => ({
    ...menu,
    icon: iconMap[menu.icon] || <FaHome size={18} />, // Fallback

    submenus: (menu.subItems || []).map(item => ({ ...item, name: item.title })) // Map 'title' to 'name' to fix display issue
  })).map(menu => {
    // 1. Filter submenus based on access
    const visibleSubmenus = menu.submenus.filter(sub => hasAccess(sub) && !sub.hidden);

    // 2. Determine if Parent should be shown
    // Show if:
    // a) It has visible submenus (Container)
    // b) OR (It has explicit access AND custom path) -> It's a Link
    const hasParentAccess = hasAccess(menu);
    const isLink = !!menu.path;

    // Logic: If it's just a folder (no path), it MUST have children to be shown.
    // If it's a link (like Dashboard), it can be shown just by itself.
    const shouldShowParent = (visibleSubmenus.length > 0 || (hasParentAccess && isLink)) && !menu.hidden;

    if (!shouldShowParent) return null;

    // 3. Return the menu structure
    return { ...menu, submenus: visibleSubmenus };
  }).filter(Boolean); // Remove nulls

  const handleMobileNav = (path) => {
    navigate(path);
    if (onClose) onClose();
  };

  return (
    <nav
      id="primary-sidebar"
      className={`sidebar-container no-print ${isMobileOpen ? 'mobile-open' : ''}`}
      aria-label="Primary navigation"
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%", // Fit parent (main-content), not viewport
        background: `linear-gradient(180deg, ${Colors.sideBar} 0%, #0f172a 100%)`,
        width: collapsed ? "64px" : "240px",
        transition: "width 0.3s cubic-bezier(0.4, 0, 0.2, 1), transform 0.3s ease-in-out",
        color: "#fff",
        boxShadow: "4px 0 10px rgba(0,0,0,0.1)",
        zIndex: 1000,
        // position: 'sticky', // Not needed in flex layout
        // top: 0
      }}
    >
      {/* Header / Brand */}
      <div className="d-flex align-items-center justify-content-between p-3 border-bottom border-secondary bg-opacity-10 bg-black">
        {!collapsed && (
          <h5 className="mb-0 fw-bold text-truncate" style={{ letterSpacing: '0.5px' }}>
            MARUKA <span className="text-info">ERP</span>
          </h5>
        )}
        <button
          type="button"
          className="sidebar-collapse-button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
          aria-expanded={!collapsed}
        >
          {collapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
        </button>
      </div>

      {/* User / Notification Area */}
      {!collapsed && (
        <div className="px-3 py-3 border-bottom border-secondary bg-opacity-10 bg-black mb-2">
          <div className="d-flex align-items-center justify-content-between">
            <button
              type="button"
              className="sidebar-navigation-button d-flex align-items-center cursor-pointer hover-opacity-80"
              onClick={() => navigate('/employee/profile')}
              title="Go to My Profile"
              aria-label="View my profile"
              style={{ cursor: 'pointer' }}
            >
              <div className="bg-primary rounded-circle d-flex align-items-center justify-content-center fw-bold text-white shadow-sm"
                style={{ width: '32px', height: '32px', fontSize: '14px' }}>
                {userRole.charAt(0)}
              </div>
              <div className="ms-2 lh-1 text-truncate" style={{ maxWidth: '120px' }}>
                <div className="fw-semibold small text-light">{userRole}</div>
                <div className="text-muted" style={{ fontSize: '10px' }}>View Profile</div>
              </div>
            </button>
            <NotificationBell />
          </div>
        </div>
      )}

      {/* Menu List */}
      <div className="flex-grow-1 overflow-auto py-2 custom-scrollbar">
        {menus.map((menu, idx) => {
          const isActiveGroup = menu.submenus.some(sub => location.pathname.startsWith(sub.path) || location.pathname === sub.path);

          return (
            <div
              key={idx}
              className="position-relative px-2 mb-1"
              onMouseEnter={() => setHoveredMenu(menu.title)}
              onMouseLeave={() => setHoveredMenu(null)}
            >
              {/* Main Menu Item */}
              <button
                type="button"
                className={`sidebar-navigation-button d-flex align-items-center px-3 py-2 rounded-3 cursor-pointer ${isActiveGroup ? 'bg-primary bg-opacity-25 text-white' : 'text-white-50 hover-bg-white-10'}`}
                aria-expanded={menu.submenus.length ? isActiveGroup : undefined}
                style={{
                  transition: 'all 0.2s',
                  backgroundColor: isActiveGroup ? 'rgba(59, 130, 246, 0.15)' : 'transparent',
                  cursor: 'pointer'
                }}
                onClick={() => {
                  if (menu.path) {
                    handleMobileNav(menu.path);
                  } else if (!collapsed && menu.submenus[0]?.path) {
                    handleMobileNav(menu.submenus[0].path);
                  }
                }}
              >
                <span className={isActiveGroup ? 'text-info' : ''}>{menu.icon}</span>
                {!collapsed && (
                  <span className="ms-3 fw-medium small" style={{ flex: 1 }}>{menu.title}</span>
                )}
              </button>

              {/* Submenus (Expanded Mode) */}
              {!collapsed && isActiveGroup && (
                <div className="mt-1 ms-4 ps-2 border-start border-white-50">
                  {menu.submenus.map((sub, sIdx) => {
                    const isSubActive = location.pathname === sub.path;
                    return (
                      <button
                        type="button"
                        key={sIdx}
                        className={`sidebar-navigation-button py-1 px-2 rounded small cursor-pointer mb-1 ${isSubActive ? 'text-white fw-bold bg-white bg-opacity-10' : 'text-white-50'}`}
                        aria-current={isSubActive ? 'page' : undefined}
                        onClick={(e) => { e.stopPropagation(); handleMobileNav(sub.path); }}
                        style={{
                          transition: '0.2s',
                          fontSize: '0.85rem'
                        }}
                      >
                        {sub.name}
                      </button>
                    )
                  })}
                </div>
              )}

              {/* Hover Popover (Collapsed Mode) */}
              {collapsed && hoveredMenu === menu.title && (
                <div
                  style={{
                    position: 'fixed',
                    left: '64px',
                    top: document.querySelector(`div[title="${menu.title}"]`) ? 'auto' : undefined, // simple hack, better via ref
                    backgroundColor: '#1e293b',
                    borderRadius: '0 8px 8px 0',
                    padding: '8px 0',
                    boxShadow: '4px 0 15px rgba(0,0,0,0.3)',
                    zIndex: 9999,
                    minWidth: '180px'
                  }}
                >
                  <div className="px-3 py-2 fw-bold border-bottom border-light border-opacity-10 text-info">
                    {menu.title}
                  </div>
                  {menu.submenus.map((sub, sIdx) => (
                    <button
                      type="button"
                      key={sIdx}
                      className="sidebar-navigation-button px-3 py-2 text-white-50 hover-text-white cursor-pointer small"
                      onClick={() => handleMobileNav(sub.path)}
                    >
                      {sub.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer / Logout Area (Optional) */}
      {!collapsed && (
        <div className="p-3 text-center text-white-50 small border-top border-white-10">
          © 2024 Maruka ERP
        </div>
      )}
    </nav>
  );
}

export default NewSideBar;
