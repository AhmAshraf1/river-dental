import { useState, useEffect, lazy, Suspense } from "react";
import { Outlet, Link, useLocation, useNavigate } from "react-router";
import { Menu, X, Facebook, Instagram, Youtube } from "lucide-react";
import { importWithReload } from "../../../lib/lazyWithReload";
// Lazy: the modal pulls in libphonenumber-js and Radix Dialog, which the first page does not need.
const ContactFormModal = lazy(() => importWithReload(() => import("../../pages/public/Contact")));
import {TiktokIcon, XLogoIcon} from "./SocialIcons"
import { ROLE_HOME } from "../../../lib/roles";
import { useAuth } from "../../../context/AuthContext"

const NAV_LINKS = [
  { label: "For Dentists", href: "/for-dentists" },
  { label: "For DSOs", href: "/for-dsos" },
  { label: "For Providers", href: "/provider-apply" },
  { label: "Destinations", href: "/destinations" },
  // { label: "Suppliers", href: "/suppliers"},
  // { label: "About", href: "/about" },
];

const SOCIAL_LINKS = [
  {
    id: "facebook",
    Icon: Facebook,
    href: "https://www.facebook.com/profile.php?id=61577457095265",
    hoverColor: "#1877F2",
    label: "Facebook",
  },
  {
    id: "instagram",
    Icon: Instagram,
    href: "https://www.instagram.com/river_dental_education?igsh=MTcwY3ZzMHFtemRsYQ%3D%3D&utm_source=qr",
    hoverColor: "#E1306C",
    label: "Instagram",
  },
  {
    id: "tiktok",
    Icon: TiktokIcon,
    href: "https://www.tiktok.com/@riverdentaleducation?is_from_webapp=1&sender_device=pc",
    hoverColor: "#FE2C55",
    label: "TikTok",
  },
  {
    id: "twitter",
    Icon: XLogoIcon,
    href: "https://x.com/river_dent_edu",
    hoverColor: "#000000",
    label: "X (Twitter)",
  },
  {
    id: "youtube",
    Icon: Youtube,
    href: "https://www.youtube.com/@RiverDentalEducation",
    hoverColor: "#FF0000",
    label: "YouTube",
  },
];

const COMPANY_LINKS = [
  { label: "About Us",         href: "/about"           },
  { label: "User Agreement",   href: "/user-agreement"  },
  // { label: "Partners",         href: "/suppliers"       },
  { label: "Contact Us",       href: null               },
];

export function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hoveredSocial,     setHoveredSocial    ] = useState<string | null>(null);
  const [showContactModal,  setShowContactModal ] = useState(false);
  const { user } = useAuth();
  const location = useLocation();

  // Remember a rep referral code (?ref=CODE) so it survives navigation to /apply
  useEffect(() => {
    const ref = new URLSearchParams(location.search).get("ref");
    if (ref && /^[A-Za-z0-9-]{1,20}$/.test(ref)) {
      try { sessionStorage.setItem("rd_ref", ref); } catch { /* ignore */ }
    }
  }, [location.search]);
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const portalHref = user ? (ROLE_HOME[user.role] ?? "/") : "/login";

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#FFFFFF" }}>
      {/* Announcement Bar */}
      {/* <div style={{ background: "#0A1628", color: "#E8B84B" }} className="py-2 px-4 text-center text-xs font-medium">
        🎓 Q2 2026 Programs Now Open — Limited Spots Available &nbsp;
        <Link to="/apply" className="underline opacity-80 hover:opacity-100">Apply Now →</Link>
      </div> */}

      {/* ── Contact Modal ── */}
      {showContactModal && (
        <Suspense fallback={null}>
          <ContactFormModal onClose={() => setShowContactModal(false)} />
        </Suspense>
      )}

      {/* Navbar */}
      <header
        className="sticky top-0 z-50 transition-all"
        style={{
          background: "white",
          borderBottom: "1px solid #EAECF0",
          boxShadow: scrolled ? "0 2px 20px rgba(0,0,0,0.06)" : "none",
        }}
      >
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div
              className="w-32 h-16 flex items-center justify-center text-white font-bold text-sm"
            >
              <div className="flex items-center flex-1">
              <img 
                src="/River-trans.png" 
                alt="River Logo" 
                className="h-auto w-auto object-contain group-hover:scale-105 transition-transform drop-shadow-lg"
              />
          </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((l) => (
              <Link
                key={l.href}
                to={l.href}
                className="px-4 py-2 text-sm rounded-lg transition-all"
                style={{
                  color: location.pathname === l.href ? "#1A3A6B" : "#4B5563",
                  fontWeight: location.pathname === l.href ? 600 : 450,
                  background: location.pathname === l.href ? "#EEF2FF" : "transparent",
                }}
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2">
            {user ? (
              <>
              {/* ── Logged-in: Go to Portal ── */}
              <Link
                to={portalHref}
                className="text-sm px-5 py-2.5 rounded-xl font-semibold transition-all hover:opacity-90 active:scale-95"
                style={{ background: "#EEF2FF", color: "4B5563" }}
              >
                Go to Portal
              </Link>
              <button
              onClick={() => navigate("/apply")}
              className="text-sm px-5 py-2.5 rounded-xl font-semibold transition-all hover:opacity-90 active:scale-95"
              style={{ background: "#1A3A6B", color: "white" }}
            >
              Apply Now
            </button>
            </>
            ) : (
              /* ── Logged-out: Sign In + Apply Now ── */
              <>
                <Link
                  to="/login"
                  className="text-sm px-4 py-2 rounded-lg hover:bg-gray-50 transition-all"
                  style={{ color: "#4B5563", fontWeight: 500, borderColor:"1A3A6B" }}
                >
                  Sign In
                </Link>
                <button
                  onClick={() => navigate("/apply")}
                  className="text-sm px-5 py-2.5 rounded-xl font-semibold transition-all hover:opacity-90 active:scale-95"
                  style={{ background: "#1A3A6B", color: "white" }}
                >
                  Apply Now
                </button>
              </>
            )}
          </div>

          <button className="md:hidden p-2" aria-label={mobileOpen ? "Close menu" : "Open menu"} aria-expanded={mobileOpen} onClick={() => setMobileOpen(!mobileOpen)} style={{ color: "#0A1628" }}>
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        
        {/* Mobile Menu */}
        {mobileOpen && (
          <div className="md:hidden border-t px-6 py-5 flex flex-col gap-1 bg-white" style={{ borderColor: "#EAECF0" }}>
            {NAV_LINKS.map((l) => (
              <Link key={l.href} to={l.href} className="text-sm py-2.5 px-3 rounded-lg" style={{ color: "#374151" }} onClick={() => setMobileOpen(false)}>
                {l.label}
              </Link>
            ))}
            <div className="flex flex-col gap-2 pt-3 mt-2 border-t" style={{ borderColor: "#EAECF0" }}>
              {user ? (
                <Link
                  to={portalHref}
                  className="text-sm px-5 py-2.5 rounded-xl font-semibold text-center"
                  style={{ background: "#1A3A6B", color: "white" }}
                  onClick={() => setMobileOpen(false)}
                >
                  Go to Portal
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="text-sm py-2 px-3 rounded-lg text-center border"
                    style={{ color: "#4B5563", borderColor: "#E5E7EB" }}
                    onClick={() => setMobileOpen(false)}
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/apply"
                    className="text-sm px-5 py-2.5 rounded-xl font-semibold text-center"
                    style={{ background: "#1A3A6B", color: "white" }}
                    onClick={() => setMobileOpen(false)}
                  >
                    Apply Now
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1"><Outlet /></main>

      {/* Footer */}
      <footer style={{ background: "#0A1628" }} className="text-white">
        <div className="max-w-7xl mx-auto px-6 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">

          {/* Brand column */}
          <div className="md:col-span-2">
            <div className="flex items-center flex-1 mb-4">
              <img
                src="/River-white.png"
                alt="River Logo"
                className="h-42 w-42 object-contain transition-transform drop-shadow-lg"
              />
            </div>

            <p
              className="text-sm leading-relaxed mb-6"
              style={{ color: "rgba(255,255,255,0.5)", maxWidth: "300px" }}
            >
              The premium dental training platform built on three pillars: Clinical
              Immersion · Concierge Experience · Certified Quality
            </p>

            {/* Social icons */}
            <div className="flex items-center gap-3">
              {SOCIAL_LINKS.map(({ id, Icon, href, hoverColor, label }) => (
                <a
                  key={id}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  onMouseEnter={() => setHoveredSocial(id)}
                  onMouseLeave={() => setHoveredSocial(null)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 36,
                    height: 36,
                    borderRadius: 8,
                    background:
                      hoveredSocial === id
                        ? "rgba(255,255,255,0.12)"
                        : "rgba(255,255,255,0.07)",
                    border: "1px solid #E5E7EB",
                    transition: "background 0.2s, transform 0.15s",
                    transform: hoveredSocial === id ? "translateY(-2px)" : "none",
                    textDecoration: "none",
                  }}
                >
                  <Icon
                    size={16}
                    style={{
                      color:
                        hoveredSocial === id
                          ? hoverColor
                          : "#E5E7EB",
                      transition: "color 0.2s",
                    }}
                  />
                </a>
              ))}
            </div>
          </div>

          {/* Platform links */}
          <div>
            <p
              className="text-xs font-semibold uppercase tracking-wider mb-4"
              style={{ color: "rgba(255,255,255,0.35)" }}
            >
              Platform
            </p>
            {NAV_LINKS.map((l) => (
              <Link
                key={l.href}
                to={l.href}
                className="block text-sm py-1.5 transition-colors hover:text-white"
                style={{ color: "rgba(255,255,255,0.55)" }}
              >
                {l.label}
              </Link>
            ))}
          </div>

          {/* Company links */}
          <div>
            <p
              className="text-xs font-semibold uppercase tracking-wider mb-4"
              style={{ color: "rgba(255,255,255,0.35)" }}
            >
              Company
            </p>
            {COMPANY_LINKS.map((item) =>
              item.href ? (
                <Link
                  key={item.label}
                  to={item.href}
                  className="block text-sm py-1.5 transition-colors hover:text-white"
                  style={{ color: "rgba(255,255,255,0.55)" }}
                >
                  {item.label}
                </Link>
              ) : (
                <button
                  key={item.label}
                  onClick={() => setShowContactModal(true)}
                  className="block w-full text-left text-sm py-1.5 transition-colors hover:text-white"
                  style={{
                    color: "rgba(255,255,255,0.55)",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    padding: "6px 0",
                  }}
                >
                  {item.label}
                </button>
              )
            )}
          </div>
        </div>

        {/* Bottom bar */}
        <div
          className="border-t px-6 py-4 text-center text-xs"
          style={{
            borderColor: "rgba(255,255,255,0.08)",
            color: "rgba(255,255,255,0.3)",
          }}
        >
          © 2026 River Dental. All rights reserved. · CE credits through accredited partners.
        </div>
      </footer>
    </div>
  );
}
