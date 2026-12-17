import { createBrowserRouter } from "react-router";
import React from "react";

// src/components/ — one level UP from src/app/
import { ProtectedRoute }  from "../components/ProtectedRoute";

// src/app/components/layout/ — same level as routes.ts
import { PublicLayout }    from "./components/layout/PublicLayout";
import { DashboardLayout } from "./components/layout/DashboardLayout";

// src/app/pages/ — same level as routes.ts
import Home         from "./pages/public/Home";
import ForDentists  from "./pages/public/ForDentists";
import ForDSOs      from "./pages/public/ForDSOs";
import ForDSOsApply from "./pages/public/ForDSOsApply";
import About        from "./pages/public/About";
import Programs     from "./pages/public/Programs";
import Destinations from "./pages/public/Destinations";
import Apply        from "./pages/public/Apply";
import ProviderApply from "./pages/public/ProviderApply";
import Suppliers    from "./pages/public/Suppliers";
import UserAgreement  from "./pages/public/UserAgreement"; 

import Login from "./pages/auth/Login";
import SignUp from "./pages/auth/SignUp";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword  from "./pages/auth/ResetPassword";

import DentistDashboard from "./pages/dentist/DentistDashboard";

import DSODashboard from "./pages/dso/DSODashboard";

import AdminOverview    from "./pages/admin/AdminOverview";
import AdminLeads       from "./pages/admin/AdminLeads";
import AdminPrograms    from "./pages/admin/AdminPrograms";
import AdminCases       from "./pages/admin/AdminCases";
import AdminRefunds     from "./pages/admin/AdminRefunds";
import AdminCommissions from "./pages/admin/AdminCommissions";
import AdminReps        from "./pages/admin/AdminReps";
import AdminProviderApplications from "./pages/admin/AdminProviderApplications";
import AdminBookings from "./pages/admin/AdminBookings";
import AdminProviderPipeline from "./pages/admin/AdminProviderPipeline";


import AdminAuditLog from "./pages/admin/AdminAuditLog";
import RouteError, { NotFoundPage } from "./components/RouteError";

import ProviderDashboard from "./pages/provider/ProviderDashboard";

// Role-specific layout wrappers — React.createElement used instead of JSX (file is .ts not .tsx)
function DentistLayout() { return React.createElement(DashboardLayout, { role: "dentist" }); }
function DSOLayout()     { return React.createElement(DashboardLayout, { role: "dso" });     }
function AdminLayout()   { return React.createElement(DashboardLayout, { role: "admin" });   }
function ProviderLayout() { return React.createElement(DashboardLayout, { role: "provider" }); }

// Helper to wrap a layout in ProtectedRoute without JSX
function protect(roles: string[], layout: React.ReactElement) {
  return React.createElement(ProtectedRoute, { allowedRoles: roles, children: layout });
}

// Catch-all inside the public layout (header/footer stay). Rendered directly: a Response
// thrown during render is NOT a route error response (isRouteErrorResponse() would be false),
// so it would show "Something went wrong" and be reported to Sentry as an error.

export const router = createBrowserRouter([
  {
    path: "/",
    Component: PublicLayout,
    ErrorBoundary: RouteError,
    children: [
      { index: true,          Component: Home },
      { path: "for-dentists", Component: ForDentists },
      { path: "for-dsos",     Component: ForDSOs },
      { path: "for-dsos/apply", Component: ForDSOsApply },
      { path: "provider-apply", Component: ProviderApply },
      { path: "programs",     Component: Programs },
      { path: "about",        Component: About },
      { path: "suppliers",    Component: Suppliers },
      { path: "destinations", Component: Destinations },
      { path: "apply",        Component: Apply },
      { path: "user-agreement",  Component: UserAgreement },
      { path: "*",               Component: NotFoundPage },
    ],
  },
  { path: "/login", Component: Login, ErrorBoundary: RouteError },
  { path: "/signup", Component: SignUp, ErrorBoundary: RouteError },
  { path: "/forgot-password", Component: ForgotPassword },
  { path: "/reset-password",  Component: ResetPassword },

  {
    path: "/dentist",
    ErrorBoundary: RouteError,
    element: protect(["dentist"], React.createElement(DentistLayout)),
    children: [
      { index: true,        Component: DentistDashboard },
      { path: "program",    Component: DentistDashboard },
      { path: "commitment", Component: DentistDashboard },
      { path: "payment",    Component: DentistDashboard },
      { path: "concierge",  Component: DentistDashboard },
      { path: "materials",  Component: DentistDashboard },
      { path: "report",     Component: DentistDashboard },
    ],
  },
  {
    path: "/dso",
    ErrorBoundary: RouteError,
    element: protect(["dso"], React.createElement(DSOLayout)),
    children: [
      { index: true,         Component: DSODashboard },
      { path: "cohorts",     Component: DSODashboard },
      { path: "completions", Component: DSODashboard },
      { path: "reports",     Component: DSODashboard },
    ],
  },
  {
    path: "/admin",
    ErrorBoundary: RouteError,
    element: protect(["admin"], React.createElement(AdminLayout)),
    children: [
      { index: true,         Component: AdminOverview },
      { path: "leads",       Component: AdminLeads },
      { path: "programs",    Component: AdminPrograms },
      { path: "bookings",    Component: AdminBookings },
      { path: "cases",       Component: AdminCases },
      { path: "refunds",     Component: AdminRefunds },
      { path: "commissions", Component: AdminCommissions },
      { path: "reps",        Component: AdminReps },
      { path: "provider-applications", Component: AdminProviderApplications },
      { path: "provider-pipeline", Component: AdminProviderPipeline },
      { path: "audit-log",   Component: AdminAuditLog },
    ],
  },
  {
    path: "/provider",
    ErrorBoundary: RouteError,
    element: protect(["provider"], React.createElement(ProviderLayout)),
    children: [
      { index: true,       Component: ProviderDashboard },
      { path: "requests",  Component: ProviderDashboard },
      { path: "projects",  Component: ProviderDashboard },
      { path: "history",   Component: ProviderDashboard },
      { path: "earnings",  Component: ProviderDashboard },
      { path: "profile",   Component: ProviderDashboard },
    ],
  },
]);