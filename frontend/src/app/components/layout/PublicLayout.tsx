import { useState, useEffect } from "react";
import { Outlet, Link, useLocation, useNavigate } from "react-router";
import { Menu, X } from "lucide-react";
// import { BRAND } from "../../data/mockData";

const NAV_LINKS = [
  { label: "For Dentists", href: "/for-dentists" },
  { label: "For DSOs", href: "/for-dsos" },
  { label: "Destinations", href: "/destinations" },
  { label: "Suppliers", href: "/suppliers"},
  { label: "About", href: "/about" },
];

export function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#FFFFFF" }}>
      {/* Announcement Bar */}
      {/* <div style={{ background: "#0A1628", color: "#E8B84B" }} className="py-2 px-4 text-center text-xs font-medium">
        🎓 Q2 2026 Programs Now Open — Limited Spots Available &nbsp;
        <Link to="/apply" className="underline opacity-80 hover:opacity-100">Apply Now →</Link>
      </div> */}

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
              // style={{ background: "linear-gradient(135deg, #1A3A6B 0%, #0A1628 100%)" }}
            >
              <div className="flex items-center flex-1">
              <img 
                src="/src/app/pages/public/River-trans.png" 
                alt="River Logo" 
                className="h-auto w-auto object-contain group-hover:scale-105 transition-transform drop-shadow-lg"
              />
          </div>
            </div>
            {/* <span style={{ color: "#0A1628", fontWeight: 700, fontSize: "1.05rem", letterSpacing: "-0.3px" }}>
              RIVER
            </span> */}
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
            <Link to="/login" className="text-sm px-4 py-2 rounded-lg hover:bg-gray-50 transition-all" style={{ color: "#4B5563", fontWeight: 500 }}>
              Sign In
            </Link>
            <button
              onClick={() => navigate("/apply")}
              className="text-sm px-5 py-2.5 rounded-xl font-semibold transition-all hover:opacity-90 active:scale-95"
              style={{ background: "#1A3A6B", color: "white" }}
            >
              Apply Now
            </button>
          </div>

          <button className="md:hidden p-2" onClick={() => setMobileOpen(!mobileOpen)} style={{ color: "#0A1628" }}>
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t px-6 py-5 flex flex-col gap-1 bg-white" style={{ borderColor: "#EAECF0" }}>
            {NAV_LINKS.map((l) => (
              <Link key={l.href} to={l.href} className="text-sm py-2.5 px-3 rounded-lg" style={{ color: "#374151" }} onClick={() => setMobileOpen(false)}>
                {l.label}
              </Link>
            ))}
            <div className="flex flex-col gap-2 pt-3 mt-2 border-t" style={{ borderColor: "#EAECF0" }}>
              <Link to="/login" className="text-sm py-2 px-3 rounded-lg text-center border" style={{ color: "#4B5563", borderColor: "#E5E7EB" }} onClick={() => setMobileOpen(false)}>Sign In</Link>
              <Link to="/apply" className="text-sm px-5 py-2.5 rounded-xl font-semibold text-center" style={{ background: "#1A3A6B", color: "white" }} onClick={() => setMobileOpen(false)}>Apply Now</Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1"><Outlet /></main>

      {/* Footer */}
      <footer style={{ background: "#0A1628" }} className="text-white">
        <div className="max-w-7xl mx-auto px-6 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2">
            <div className="flex items-center flex-1">
              <img 
                src="/src/app/pages/public/River-white.png" 
                alt="River Logo" 
                className="h-42 w-42 object-contain transition-transform drop-shadow-lg"
              />
          </div>
            {/* <span className="font-bold text-base">RIVER Dental</span> */}
            <p className="text-sm leading-relaxed mb-5" style={{ color: "rgba(255,255,255,0.5)", maxWidth: "300px" }}>
              The premium dental training platform built on three pillars: Clinical Immersion · Concierge Experience · Certified Quality
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "rgba(255,255,255,0.35)" }}>Platform</p>
            {NAV_LINKS.map((l) => (
              <Link key={l.href} to={l.href} className="block text-sm py-1.5" style={{ color: "rgba(255,255,255,0.55)" }}>{l.label}</Link>
            ))}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "rgba(255,255,255,0.35)" }}>Company</p>
            {["About Us", "Accreditation", "Partners", "Contact"].map((item) => (
              <span key={item} className="block text-sm py-1.5 cursor-pointer" style={{ color: "rgba(255,255,255,0.55)" }}>{item}</span>
            ))}
          </div>
        </div>
        <div className="border-t px-6 py-4 text-center text-xs" style={{ borderColor: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.3)" }}>
          © 2026 River Dental. All rights reserved. · CE credits through accredited partners.
        </div>
      </footer>
    </div>
  );
}
