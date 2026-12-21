import { createBrowserRouter, redirect } from "react-router";
import React from "react";

// src/components/ — one level UP from src/app/
import { ProtectedRoute }  from "../components/ProtectedRoute";

// src/app/components/layout/ — same level as routes.ts
import { PublicLayout }    from "./components/layout/PublicLayout";
import { DashboardLayout } from "./components/layout/DashboardLayout";

// src/app/pages/ — same level as routes.ts
import Home         from "./pages/public/Home";






import RouteError, { NotFoundPage } from "./components/RouteError";
import PageLoader from "./components/PageLoader";
import { importWithReload } from "../lib/lazyWithReload";

// Route-level code splitting: every page except Home loads on demand.
const lazyPage = (load: () => Promise<{ default: React.ComponentType }>) => async () => ({
  Component: (await importWithReload(load)).default,
});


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
    HydrateFallback: PageLoader,
    ErrorBoundary: RouteError,
    children: [
      { index: true,          Component: Home },
      { path: "for-dentists", lazy: lazyPage(() => import("./pages/public/ForDentists")) },
      { path: "for-dsos",     lazy: lazyPage(() => import("./pages/public/ForDSOs")) },
      { path: "for-dsos/apply", lazy: lazyPage(() => import("./pages/public/ForDSOsApply")) },
      { path: "provider-apply", lazy: lazyPage(() => import("./pages/public/ProviderApply")) },
      { path: "programs",     lazy: lazyPage(() => import("./pages/public/Programs")) },
      { path: "about",        lazy: lazyPage(() => import("./pages/public/About")) },
      { path: "suppliers",    lazy: lazyPage(() => import("./pages/public/Suppliers")) },
      { path: "destinations", lazy: lazyPage(() => import("./pages/public/Destinations")) },
      { path: "apply",        lazy: lazyPage(() => import("./pages/public/Apply")) },
      { path: "terms/dentists",  lazy: lazyPage(() => import("./pages/public/DentistTerms")) },
      { path: "terms/providers", lazy: lazyPage(() => import("./pages/public/ProviderTerms")) },
      { path: "privacy-policy",  lazy: lazyPage(() => import("./pages/public/PrivacyPolicy")) },
      // The old User Agreement is replaced by the dentist terms; UserAgreement.tsx is kept but hidden.
      { path: "user-agreement",  loader: () => redirect("/terms/dentists") },
      { path: "*",               Component: NotFoundPage },
    ],
  },
  { path: "/login", HydrateFallback: PageLoader, lazy: lazyPage(() => import("./pages/auth/Login")), ErrorBoundary: RouteError },
  { path: "/signup", HydrateFallback: PageLoader, lazy: lazyPage(() => import("./pages/auth/SignUp")), ErrorBoundary: RouteError },
  { path: "/forgot-password", HydrateFallback: PageLoader, lazy: lazyPage(() => import("./pages/auth/ForgotPassword")), ErrorBoundary: RouteError },
  { path: "/reset-password", HydrateFallback: PageLoader, lazy: lazyPage(() => import("./pages/auth/ResetPassword")), ErrorBoundary: RouteError },

  {
    path: "/dentist",
    HydrateFallback: PageLoader,
    ErrorBoundary: RouteError,
    element: protect(["dentist"], React.createElement(DentistLayout)),
    children: [
      { index: true,        lazy: lazyPage(() => import("./pages/dentist/DentistDashboard")) },
      { path: "program",    lazy: lazyPage(() => import("./pages/dentist/DentistDashboard")) },
      { path: "commitment", lazy: lazyPage(() => import("./pages/dentist/DentistDashboard")) },
      { path: "payment",    lazy: lazyPage(() => import("./pages/dentist/DentistDashboard")) },
      { path: "concierge",  lazy: lazyPage(() => import("./pages/dentist/DentistDashboard")) },
      { path: "materials",  lazy: lazyPage(() => import("./pages/dentist/DentistDashboard")) },
      { path: "report",     lazy: lazyPage(() => import("./pages/dentist/DentistDashboard")) },
      { path: "programs",   lazy: lazyPage(() => import("./pages/dentist/DentistDashboard")) },
      { path: "account",     lazy: lazyPage(() => import("./pages/shared/AccountSettings")) },
    ],
  },
  {
    path: "/dso",
    HydrateFallback: PageLoader,
    ErrorBoundary: RouteError,
    element: protect(["dso"], React.createElement(DSOLayout)),
    children: [
      { index: true,         lazy: lazyPage(() => import("./pages/dso/DSODashboard")) },
      { path: "cohorts",     lazy: lazyPage(() => import("./pages/dso/DSODashboard")) },
      { path: "completions", lazy: lazyPage(() => import("./pages/dso/DSODashboard")) },
      { path: "reports",     lazy: lazyPage(() => import("./pages/dso/DSODashboard")) },
      { path: "requests",    lazy: lazyPage(() => import("./pages/dso/DSODashboard")) },
      { path: "account",     lazy: lazyPage(() => import("./pages/shared/AccountSettings")) },
    ],
  },
  {
    path: "/admin",
    HydrateFallback: PageLoader,
    ErrorBoundary: RouteError,
    element: protect(["admin"], React.createElement(AdminLayout)),
    children: [
      { index: true,         lazy: lazyPage(() => import("./pages/admin/AdminOverview")) },
      { path: "leads",       lazy: lazyPage(() => import("./pages/admin/AdminLeads")) },
      { path: "programs",    lazy: lazyPage(() => import("./pages/admin/AdminPrograms")) },
      { path: "destinations", lazy: lazyPage(() => import("./pages/admin/AdminDestinations")) },
      { path: "bookings",    lazy: lazyPage(() => import("./pages/admin/AdminBookings")) },
      { path: "cases",       lazy: lazyPage(() => import("./pages/admin/AdminCases")) },
      { path: "refunds",     lazy: lazyPage(() => import("./pages/admin/AdminRefunds")) },
      { path: "commissions", lazy: lazyPage(() => import("./pages/admin/AdminCommissions")) },
      { path: "reps",        lazy: lazyPage(() => import("./pages/admin/AdminReps")) },
      { path: "provider-applications", lazy: lazyPage(() => import("./pages/admin/AdminProviderApplications")) },
      { path: "provider-pipeline", lazy: lazyPage(() => import("./pages/admin/AdminProviderPipeline")) },
      { path: "dsos",        lazy: lazyPage(() => import("./pages/admin/AdminDSOs")) },
      { path: "users",       lazy: lazyPage(() => import("./pages/admin/AdminUsers")) },
      { path: "enquiries",   lazy: lazyPage(() => import("./pages/admin/AdminEnquiries")) },
      { path: "audit-log",   lazy: lazyPage(() => import("./pages/admin/AdminAuditLog")) },
      { path: "account",     lazy: lazyPage(() => import("./pages/shared/AccountSettings")) },
    ],
  },
  {
    path: "/provider",
    HydrateFallback: PageLoader,
    ErrorBoundary: RouteError,
    element: protect(["provider"], React.createElement(ProviderLayout)),
    children: [
      { index: true,       lazy: lazyPage(() => import("./pages/provider/ProviderDashboard")) },
      { path: "requests",  lazy: lazyPage(() => import("./pages/provider/ProviderDashboard")) },
      { path: "projects",  lazy: lazyPage(() => import("./pages/provider/ProviderDashboard")) },
      { path: "history",   lazy: lazyPage(() => import("./pages/provider/ProviderDashboard")) },
      { path: "earnings",  lazy: lazyPage(() => import("./pages/provider/ProviderDashboard")) },
      { path: "profile",   lazy: lazyPage(() => import("./pages/provider/ProviderDashboard")) },
      { path: "account",   lazy: lazyPage(() => import("./pages/shared/AccountSettings")) },
    ],
  },
]);