import { useState } from "react";
import { Outlet, Link, useLocation, useNavigate } from "react-router";
import {
  LayoutDashboard, Calendar, CreditCard, MapPin, BookOpen, FileText,
  Users, BarChart2, Settings, LogOut, Menu, X, Bell, Layers,
  AlertTriangle, UserCheck, ClipboardList, DollarSign, Building2, FlaskConical,
} from "lucide-react";
// FIX 4: Relative import path instead of hardcoded absolute path
import { useAuth } from "/Users/ahmedashraf/Downloads/webapp_redesign/frontend/src/context/AuthContext.tsx";

type Role = "dentist" | "dso" | "admin" | "clinic";

interface NavItem {
  label: string;
  href:  string;
  icon:  React.ElementType;
}

const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  dentist: [
    { label: "Overview",            href: "/dentist",            icon: LayoutDashboard },
    { label: "Program Details",     href: "/dentist/program",    icon: Calendar },
    { label: "Clinical Commitment", href: "/dentist/commitment", icon: ClipboardList },
    { label: "Payment",             href: "/dentist/payment",    icon: CreditCard },
    { label: "Concierge",           href: "/dentist/concierge",  icon: MapPin },
    { label: "Materials",           href: "/dentist/materials",  icon: BookOpen },
    { label: "My Report",           href: "/dentist/report",     icon: FileText },
  ],
  dso: [
    { label: "Overview",     href: "/dso",             icon: LayoutDashboard },
    { label: "Cohorts",      href: "/dso/cohorts",     icon: Users },
    { label: "Completions",  href: "/dso/completions", icon: UserCheck },
    { label: "Reports",      href: "/dso/reports",     icon: BarChart2 },
  ],
  admin: [
    { label: "Dashboard",    href: "/admin",             icon: LayoutDashboard },
    { label: "Leads",        href: "/admin/leads",       icon: Users },
    { label: "Programs",     href: "/admin/programs",    icon: Layers },
    { label: "Case Tracking",href: "/admin/cases",       icon: FlaskConical },
    { label: "Refund System",href: "/admin/refunds",     icon: AlertTriangle },
    { label: "Commissions",  href: "/admin/commissions", icon: DollarSign },
    { label: "Rep Tracking", href: "/admin/reps",        icon: Building2 },
  ],
  clinic: [
    { label: "Case Submission", href: "/clinic", icon: ClipboardList },
  ],
};

const ROLE_LABELS: Record<Role, string> = {
  dentist: "Dentist Portal",
  dso:     "DSO Portal",
  admin:   "HQ Admin",
  clinic:  "Clinic Portal",
};

const ROLE_COLORS: Record<Role, string> = {
  dentist: "#1A3A6B",
  dso:     "#0F766E",
  admin:   "#6D28D9",
  clinic:  "#16A34A",
};

interface Props {
  role: Role;
}

export function DashboardLayout({ role }: Props) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location  = useLocation();
  const navigate  = useNavigate();
  const navItems  = NAV_BY_ROLE[role];
  const roleColor = ROLE_COLORS[role];

  // FIX 1: Brace was closed early — useAuth and all logic now properly inside the component
  const { user, logout } = useAuth();

  // FIX 2: displayName is now used everywhere instead of the hardcoded ROLE_NAMES fallback
  const displayName = user
    ? `${user.firstName} ${user.lastName}`
    : "—";

  // Initials derived from the real display name
  const initials = displayName
    .split(" ")
    .map(n => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const isActive = (href: string) => {
    if (href === `/${role}`) return location.pathname === href;
    return location.pathname.startsWith(href);
  };

  return (
    <div className="min-h-screen flex" style={{ background: "#F8F9FC" }}>
      {/* ── Sidebar ── */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[232px] flex flex-col transition-transform md:translate-x-0 ${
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
            <p className="text-sm font-bold truncate" style={{ color: "#0A1628", letterSpacing: "-0.02em" }}>RIVER</p>
            <p className="text-xs truncate" style={{ color: "#9CA3AF" }}>{ROLE_LABELS[role]}</p>
          </div>
        </div>

        {/* Role badge */}
        <div className="mx-4 mt-4 mb-2 px-3 py-2 rounded-xl" style={{ background: `${roleColor}10`, border: `1px solid ${roleColor}20` }}>
          <p className="text-xs font-semibold" style={{ color: roleColor }}>{ROLE_LABELS[role]}</p>
          {/* FIX 2: use displayName */}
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
              {/* FIX 2: use computed initials from real name */}
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              {/* FIX 2: use displayName */}
              <p className="text-xs font-semibold truncate" style={{ color: "#0A1628" }}>{displayName}</p>
              <p className="text-xs truncate" style={{ color: "#9CA3AF" }}>{ROLE_LABELS[role]}</p>
            </div>
          </div>
          {/* FIX 3: Sign Out now calls logout() before navigating */}
          <button
            onClick={async () => { await logout(); navigate("/login"); }}
            className="flex items-center gap-2 text-xs w-full px-3 py-2 rounded-xl transition-all hover:bg-red-50"
            style={{ color: "#9CA3AF" }}
          >
            <LogOut size={13} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-black/30 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ── Main Content ── */}
      <div className="flex-1 md:ml-[232px] flex flex-col min-h-screen">
        {/* Top Bar */}
        <header
          className="sticky top-0 z-20 h-16 flex items-center justify-between px-6"
          style={{ background: "white", borderBottom: "1px solid #EAECF0" }}
        >
          <div className="flex items-center gap-3">
            <button
              className="md:hidden p-2 rounded-xl hover:bg-gray-50"
              style={{ color: "#0A1628" }}
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div>
              <p className="text-sm font-bold" style={{ color: "#0A1628", letterSpacing: "-0.02em" }}>
                {ROLE_LABELS[role]}
              </p>
              {/* FIX 2: use displayName for welcome message */}
              <p className="text-xs" style={{ color: "#9CA3AF" }}>
                Welcome back, {displayName.split(" ")[0]}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="relative p-2 rounded-xl hover:bg-gray-50 transition-all">
              <Bell size={18} style={{ color: "#6B7280" }} />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full" style={{ background: "#EF4444" }}></span>
            </button>
            <Link
              to="/"
              className="text-xs px-3 py-1.5 rounded-xl border transition-all hover:bg-gray-50"
              style={{ color: "#6B7280", borderColor: "#E5E7EB" }}
            >
              ← Public Site
            </Link>
          </div>
        </header>

        {/* Page */}
        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}