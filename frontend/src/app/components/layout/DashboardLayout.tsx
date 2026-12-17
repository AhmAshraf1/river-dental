import { useEffect, useRef, useState } from "react";
import { Outlet, Link, useLocation, useNavigate } from "react-router";
import {
  LayoutDashboard, Calendar, CreditCard, MapPin, BookOpen, FileText,
  Users, BarChart2, LogOut, Menu, X, Layers,
  AlertTriangle, UserCheck, ClipboardList, DollarSign, Building2, FlaskConical,
  Inbox, UserCog, Briefcase, History, TrendingUp, ShieldCheck,
  UserCircle, ListChecks, UserPlus,
} from "lucide-react";
import { useAuth } from "../../../context/AuthContext.tsx";

type Role = "dentist" | "dso" | "admin" | "provider";

interface NavItem {
  label: string;
  href:  string;
  icon:  React.ElementType;
}

const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  dentist: [
    { label: "Overview",            href: "/dentist",            icon: LayoutDashboard },
    { label: "My Programs",         href: "/dentist/programs",   icon: ListChecks },
    { label: "Program Details",     href: "/dentist/program",    icon: Calendar },
    { label: "Clinical Commitment", href: "/dentist/commitment", icon: ClipboardList },
    { label: "Payment",             href: "/dentist/payment",    icon: CreditCard },
    { label: "Concierge",           href: "/dentist/concierge",  icon: MapPin },
    { label: "Materials",           href: "/dentist/materials",  icon: BookOpen },
    { label: "My Report",           href: "/dentist/report",     icon: FileText },
    { label: "Account", href: "/dentist/account", icon: UserCircle },
  ],
  dso: [
    { label: "Overview",     href: "/dso",             icon: LayoutDashboard },
    { label: "Cohorts",      href: "/dso/cohorts",     icon: Users },
    { label: "Requests",     href: "/dso/requests",    icon: UserPlus },
    { label: "Completions",  href: "/dso/completions", icon: UserCheck },
    { label: "Reports",      href: "/dso/reports",     icon: BarChart2 },
    { label: "Account", href: "/dso/account", icon: UserCircle },
  ],
  admin: [
    { label: "Dashboard",    href: "/admin",             icon: LayoutDashboard },
    { label: "Leads",        href: "/admin/leads",       icon: Users },
    { label: "Enquiries",    href: "/admin/enquiries",   icon: Inbox },
    { label: "Programs",     href: "/admin/programs",    icon: Layers },
    { label: "Destinations", href: "/admin/destinations", icon: MapPin },
    { label: "Bookings",     href: "/admin/bookings",    icon: ClipboardList },
    { label: "DSOs",         href: "/admin/dsos",        icon: Building2 },
    { label: "Case Tracking",href: "/admin/cases",       icon: FlaskConical },
    { label: "Refund System",href: "/admin/refunds",     icon: AlertTriangle },
    { label: "Commissions",  href: "/admin/commissions", icon: DollarSign },
    { label: "Rep Tracking", href: "/admin/reps",        icon: Building2 },
    { label: "Provider Apps",href: "/admin/provider-applications", icon: Briefcase },
    { label: "Provider Pipeline", href: "/admin/provider-pipeline", icon: Briefcase },
    { label: "Users",        href: "/admin/users",       icon: UserCog },
    { label: "Audit Log",    href: "/admin/audit-log",   icon: ShieldCheck },
    { label: "Account", href: "/admin/account", icon: UserCircle },
  ],
  provider: [
    { label: "Overview",         href: "/provider",             icon: LayoutDashboard },
    { label: "New Requests",     href: "/provider/requests",    icon: Inbox },
    { label: "Active Projects",  href: "/provider/projects",    icon: Briefcase },
    { label: "History",          href: "/provider/history",     icon: History },
    { label: "Earnings",         href: "/provider/earnings",    icon: TrendingUp },
    { label: "Profile Status",   href: "/provider/profile",     icon: ShieldCheck },
    { label: "Account", href: "/provider/account", icon: UserCircle },
  ],
};

const ROLE_LABELS: Record<Role, string> = {
  dentist: "Dentist Portal",
  dso:     "DSO Portal",
  admin:   "HQ Admin",
  provider: "Provider Portal",
};

const ROLE_COLORS: Record<Role, string> = {
  dentist: "#1A3A6B",
  dso:     "#0F766E",
  admin:   "#6D28D9",
  provider: "#B45309"
};

interface Props {
  role: Role;
}

export function DashboardLayout({ role }: Props) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const location  = useLocation();
  const navigate  = useNavigate();
  const navItems  = NAV_BY_ROLE[role];
  const roleColor = ROLE_COLORS[role];

  const { user, logout } = useAuth();

  const displayName = user
    ? `${user.firstName} ${user.lastName}`
    : "—";

  const initials = displayName
    .split(" ")
    .map(n => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  // Close drawer on route change
  useEffect(() => { setSidebarOpen(false); }, [location.pathname]);

  // Escape to close + body scroll lock while the drawer is open (mobile only matters visually)
  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSidebarOpen(false); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [sidebarOpen]);

  // Return focus to the menu button after the drawer closes
  useEffect(() => {
    if (wasOpen.current && !sidebarOpen) menuBtnRef.current?.focus();
    wasOpen.current = sidebarOpen;
  }, [sidebarOpen]);

  const isActive = (href: string) => {
    if (href === `/${role}`) return location.pathname === href;
    return location.pathname === href || location.pathname.startsWith(href + "/");
  };

  return (
    <div className="min-h-screen flex" style={{ background: "#F8F9FC" }}>
      {/* ── Sidebar ── */}
      <aside
        id="dashboard-sidebar"
        aria-label="Sidebar navigation"
        className={`fixed inset-y-0 left-0 z-40 w-[232px] max-w-[85vw] flex flex-col transition-transform md:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{ background: "white", borderRight: "1px solid #EAECF0" }}
      >
        {/* Logo */}
        <div className="h-16 flex items-center px-5 gap-2.5 border-b" style={{ borderColor: "#EAECF0" }}>
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-bold flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #1A3A6B 0%, #0A1628 100%)" }}
          >
            A
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold truncate" style={{ color: "#0A1628", letterSpacing: "-0.02em" }}>RIVER Dental</p>
            <p className="text-xs truncate" style={{ color: "#9CA3AF" }}>{ROLE_LABELS[role]}</p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="md:hidden ml-auto min-w-10 min-h-10 inline-flex items-center justify-center rounded-xl hover:bg-gray-50"
            style={{ color: "#0A1628" }}
            aria-label="Close navigation menu"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        {/* Role badge */}
        <div className="mx-4 mt-4 mb-2 px-3 py-2 rounded-xl" style={{ background: `${roleColor}10`, border: `1px solid ${roleColor}20` }}>
          <p className="text-xs font-semibold" style={{ color: roleColor }}>{ROLE_LABELS[role]}</p>
          <p className="text-xs mt-0.5 truncate" style={{ color: "#6B7280" }}>{displayName}</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-3 px-3">
          {navItems.map((item) => {
            const Icon   = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                to={item.href}
                onClick={() => setSidebarOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl mb-0.5 text-sm transition-all"
                style={{
                  background: active ? `${roleColor}12` : "transparent",
                  color:      active ? roleColor : "#4B5563",
                  fontWeight: active ? 600 : 400,
                }}
              >
                <Icon size={16} style={{ flexShrink: 0 }} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Bottom */}
        <div className="p-4 border-t" style={{ borderColor: "#EAECF0" }}>
          <div className="flex items-center gap-2.5 mb-3 p-2.5 rounded-xl" style={{ background: "#F9FAFB" }}>
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
              style={{ background: roleColor, color: "white" }}
            >
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold truncate" style={{ color: "#0A1628" }}>{displayName}</p>
              <p className="text-xs truncate" style={{ color: "#9CA3AF" }}>{ROLE_LABELS[role]}</p>
            </div>
          </div>
          <button
            onClick={async () => { await logout(); navigate("/login"); }}
            className="flex items-center gap-2 text-sm w-full px-5 py-2.5 rounded-xl transition-all hover:bg-red-50"
            style={{ color: "white", background:"#1A3A6B" }}
          >
            <LogOut size={13} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && (
        <div aria-hidden="true" className="fixed inset-0 z-30 bg-black/30 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ── Main Content ── */}
      <div className="flex-1 min-w-0 md:ml-[232px] flex flex-col min-h-screen">
        {/* Top Bar */}
        <header
          className="sticky top-0 z-20 h-16 flex items-center justify-between gap-2 px-4 sm:px-6"
          style={{ background: "white", borderBottom: "1px solid #EAECF0" }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              ref={menuBtnRef}
              type="button"
              aria-expanded={sidebarOpen}
              aria-controls="dashboard-sidebar"
              className="md:hidden shrink-0 min-w-10 min-h-10 inline-flex items-center justify-center rounded-xl hover:bg-gray-50"
              style={{ color: "#0A1628" }}
              aria-label="Open navigation menu"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-bold truncate" style={{ color: "#0A1628", letterSpacing: "-0.02em" }}>
                {ROLE_LABELS[role]}
              </p>
              <p className="text-xs truncate" style={{ color: "#9CA3AF" }}>
                Welcome back, {displayName.split(" ")[0]}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="text-sm px-4 sm:px-5 py-2.5 min-h-10 inline-flex items-center rounded-xl font-semibold border transition-all hover:bg-gray-50"
              style={{ color: "white", background: "#1A3A6B" }}
            >
              Home
            </Link>
          </div>
        </header>

        {/* Page */}
        <main className="flex-1 min-w-0 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}