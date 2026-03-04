//import { useNavigate, Link } from "react-router";
import { useNavigate } from "react-router";
import { useState } from "react";
import { ArrowRight, CheckCircle2, Star, Shield, Globe, Award, Users } from "lucide-react";
//import { ArrowRight, CheckCircle2, Star, ChevronRight, Shield, Globe, Award, Users } from "lucide-react";
// import { BRAND, PROGRAMS, DESTINATIONS } from "../../data/mockData";
import {DESTINATIONS } from "../../data/mockData";

const PILLAR_DATA = [
  {
    icon: "🔬",
    title: "Clinical Immersion",
    color: "#1A3A6B",
    bg: "#EEF2FF",
    description: "Guaranteed minimum case exposure. Every program includes live, supervised patient cases — not mannequins.",
    points: [
      "Minimum case guarantees in writing",
      "Supervised participation (not observation)",
      "Real patients in accredited facilities",
      "Case log completed and issued at completion",
      // "Case logbook completed and issued at program completion"
    ],
  },
  {
    icon: "✈️",
    title: "Concierge Experience",
    color: "#0F766E",
    bg: "#F0FDFA",
    description: "We handle everything. From visa guidance to VIP airport transfers, boutique hotels, and 24/7 WhatsApp support.",
    points: [
      "VIP airport transfers at every destination",
      "Pre-negotiated hotel blocks (4–5 star)",
      "Visa & travel checklist per country",
      "24/7 concierge WhatsApp line",
      "Curated 1–2 day cultural experience",
      // "Curated 1–2 day cultural experience in selected destinations"
    ],
  },
  {
    icon: "🏅",
    title: "Certified Quality",
    color: "#B45309",
    bg: "#FFFBEB",
    description: "Every program is accredited, structured, and documented. CE credits, certificates, and verifiable case logs.",
    points: [
      // "24–40 CE credits per program",
      "ADA-recognized CE documentation",
      "Digital certificate + case summary",
      // "Instructor credentialing on file",
    ],
  },
];

const TESTIMONIALS = [
  {
    name: "Dr. Michael Torres",
    title: "Implantologist, Texas",
    quote: "I did 6 full-arch cases in 5 days. Nothing in the US comes close to this level of supervised hands-on exposure. River Dental is the real deal.",
    stars: 5,
    program: "Full Arch Rehabilitation",
    initials: "MT",
  },
  {
    name: "Dr. Priya Nair",
    title: "General Dentist, Ontario",
    quote: "The concierge team handled every detail. I showed up, placed 7 implants, and came home with 32 CE credits and total confidence. Life-changing.",
    stars: 5,
    program: "Implant Placement Intensive",
    initials: "PN",
  },
  {
    name: "Lisa Huang",
    title: "VP Clinical Training, Bright Smile Group",
    quote: "We sent 5 associates this year. The structured reporting and completion documentation made it easy to track ROI. We're booking a second cohort.",
    stars: 5,
    program: "DSO Cohort Program",
    initials: "LH",
  },
];

const STATS = [
  { value: "200+", label: "Dentists Trained", icon: Users },
  { value: "4", label: "Global Destinations", icon: Globe },
  { value: "40", label: "Max CE Credits", icon: Award },
  { value: "98%", label: "Satisfaction Rate", icon: Star },
];

const TRUST_ITEMS = [
  "ADA CE Provider",
  "ADA CERP"
  // "PACE Accredited",
  // "Live Case Guarantee",
  // "HIPAA Compliant",
  // "SOC 2 Certified",
];

export default function Home() {
  const navigate = useNavigate();
  const [destIndex, setDestIndex] = useState(0);
  return (
    <div style={{ fontFamily: "'DM Sans', 'Helvetica Neue', sans-serif" }}>

      {/* ── HERO ── */}
      <section className="relative overflow-hidden" style={{ background: "#FAFBFF", borderBottom: "1px solid #EAECF0" }}>
        {/* Background grid pattern */}
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, #D1D5DB 1px, transparent 0)`,
            backgroundSize: "32px 32px",
          }}
        />
        {/* Blue gradient blob */}
        <div
          className="absolute top-0 right-0 w-1/2 h-full opacity-10"
          style={{ background: "radial-gradient(ellipse at right top, #1A3A6B 0%, transparent 70%)" }}
        />

        <div className="relative z-10 max-w-7xl mx-auto px-6 py-20 md:py-28">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div>
              {/* Badge */}
              <div
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold mb-6"
                style={{ background: "#EEF2FF", color: "#1A3A6B", border: "1px solid #C7D2FE" }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                Accepting Applications — Q2 2026
              </div>

              <h1
                className="mb-5"
                style={{
                  fontSize: "clamp(2.2rem, 5vw, 3.5rem)",
                  fontWeight: 800,
                  lineHeight: 1.1,
                  color: "#0A1628",
                  letterSpacing: "-0.04em",
                }}
              >
                {/* Advance Your Skills{" "} */}
                Customized Clinical Training for Dentists {" "}
                <span
                  style={{
                    background: "linear-gradient(135deg, #1A3A6B, #3B5EA8)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                  }}
                >
                  {/* Where Volume Meets Excellence */}
                  Across Europe, North America & Asia
                </span>
              </h1>

              <p className="text-lg mb-8 leading-relaxed" style={{ color: "#4B5563", maxWidth: "480px" }}>
                {/* RIVER places elite dentists in accredited international training centers for immersive, high-volume, supervised clinical programs — with every detail handled for you. */}
                River Dental Education provides fully customized, short-duration clinical programs in accredited centers worldwide. Built for dentists serious about clinical excellence.
                </p>

              <div className="flex flex-wrap gap-3 mb-10">
                <button
                  onClick={() => navigate("/apply")}
                  className="flex items-center gap-2 px-7 py-3.5 rounded-xl font-semibold transition-all hover:opacity-90 active:scale-95"
                  style={{ background: "#1A3A6B", color: "white", fontSize: "0.95rem" }}
                >
                  Design My Training
                  <ArrowRight size={16} />
                </button>
                <button
                  onClick={() => navigate("/destinations")}
                  className="flex items-center gap-2 px-7 py-3.5 rounded-xl font-semibold border transition-all hover:bg-gray-50 active:scale-95"
                  style={{ color: "#374151", borderColor: "#D1D5DB", fontSize: "0.95rem" }}
                >
                  Explore Destinations
                </button>
              </div>

              {/* Trust badges */}
              <div className="flex flex-wrap gap-2">
              <p className="text-xs font-semibold capital text-center mb-6" style={{ color: "#9CA3AF" }}>
            Trusted by Dentists &amp; DSOs
              </p>
              </div>
              <div className="flex flex-wrap gap-2">
              {TRUST_ITEMS.map((item) => (
                  <span key={item} className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg" style={{ background: "white", color: "#374151", border: "1px solid #E5E7EB" }}>
                    <Shield size={11} style={{ color: "#1A3A6B" }} /> {item}
                  </span>
                ))}
              </div>
            </div>

            {/* Right: Cards */}
            <div className="hidden md:flex flex-col gap-3">
              {/* Stats row */}
              <div className="grid grid-cols-4 gap-3 mb-1">
                {STATS.map((s) => {
                  const Icon = s.icon;
                  return (
                    <div key={s.label} className="rounded-2xl p-4 text-center" style={{ background: "white", border: "1px solid #EAECF0", boxShadow: "0 1px 8px rgba(0,0,0,0.04)" }}>
                      <p className="text-2xl font-extrabold mb-0.5" style={{ color: "#0A1628", letterSpacing: "-0.04em" }}>{s.value}</p>
                      <p className="text-xs" style={{ color: "#9CA3AF" }}>{s.label}</p>
                    </div>
                  );
                })}
              </div>

              {/* Program cards */}
              { /* {PROGRAMS.slice(0, 3).map((p, i) => (
                <div
                  key={p.id}
                  className="rounded-2xl p-5 flex items-start justify-between cursor-pointer transition-all hover:-translate-y-0.5"
                  style={{ background: "white", border: "1px solid #EAECF0", boxShadow: "0 2px 12px rgba(0,0,0,0.04)" }}
                  onClick={() => navigate("/programs")}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ background: i === 0 ? "#EEF2FF" : i === 1 ? "#F0FDFA" : "#FFF7ED" }}
                    >
                      <span style={{ fontSize: "1rem" }}>🦷</span>
                    </div>
                    <div>
                      <p className="text-sm font-semibold" style={{ color: "#0A1628" }}>{p.title}</p>
                      <p className="text-xs mt-0.5" style={{ color: "#9CA3AF" }}>{p.destination} · {p.duration}</p>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0 ml-4">
                    <p className="font-bold text-sm" style={{ color: "#1A3A6B" }}>${p.price.toLocaleString()}</p>
                    {p.badge && (
                      <span className="text-xs px-2 py-0.5 rounded-full mt-1 inline-block" style={{ background: "#EEF2FF", color: "#1A3A6B" }}>
                        {p.badge}
                      </span>
                    )}
                  </div>
                </div>
              ))}

              <button
                onClick={() => navigate("/programs")}
                className="text-sm text-center py-2.5 rounded-xl transition-all hover:bg-gray-50"
                style={{ color: "#6B7280", border: "1px solid #E5E7EB" }}
              >
                View all {PROGRAMS.length} programs →
              </button>  */}
            </div>
          </div>
        </div>
      </section>

      {/* ── PARTNER LOGOS / TRUST STRIP ── */}
      {/* <section className="py-10 px-6 border-b" style={{ borderColor: "#EAECF0", background: "white" }}>
        <div className="max-w-7xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-center mb-6" style={{ color: "#9CA3AF" }}>
            Trusted by Dentists &amp; DSOs Across North America
          </p>
          <div className="flex flex-wrap items-center justify-center gap-8">
            // {["Bright Smile Group", "ADA CERP", "PACE Accredited", "OSHA Certified", "CE Broker Partner"].map((name) => ( 
            {["ADA CERP"].map((name) => (
              <div key={name} className="flex items-center gap-2 px-5 py-2.5 rounded-xl" style={{ background: "#F9FAFB", border: "1px solid #E5E7EB" }}>
                <div className="w-5 h-5 rounded-full" style={{ background: "#1A3A6B", opacity: 0.15 }} />
                <span className="text-sm font-semibold" style={{ color: "#374151" }}>{name}</span>
              </div>
            ))}
          </div>
        </div>
      </section> */}

      {/* ── 3 PILLARS ── */}
      <section className="py-20 px-6" style={{ background: "white" }}>
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-4" style={{ background: "#EEF2FF", color: "#1A3A6B" }}>
              Our Three Pillars
            </div>
            <h2 style={{ color: "#0A1628", fontSize: "clamp(1.6rem,3.5vw,2.4rem)", fontWeight: 800, letterSpacing: "-0.03em" }}>
              Built Around What Actually Matters
            </h2>
            <p className="mt-3 text-base max-w-lg mx-auto" style={{ color: "#6B7280" }}>
              Every program, every destination, and every detail at River Dental is designed around three non-negotiables.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {PILLAR_DATA.map((p) => (
              <div
                key={p.title}
                className="rounded-2xl p-8 border transition-all hover:-translate-y-1 hover:shadow-lg"
                style={{ background: "white", borderColor: "#EAECF0" }}
              >
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl mb-5"
                  style={{ background: p.bg }}
                >
                  {p.icon}
                </div>
                <h3 className="mb-3" style={{ color: "#0A1628", fontWeight: 700, fontSize: "1.15rem", letterSpacing: "-0.02em" }}>
                  {p.title}
                </h3>
                <p className="text-sm leading-relaxed mb-5" style={{ color: "#6B7280" }}>
                  {p.description}
                </p>
                <ul className="space-y-2">
                  {p.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2 text-sm" style={{ color: "#374151" }}>
                      <CheckCircle2 size={14} className="mt-0.5 flex-shrink-0" style={{ color: p.color }} />
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS / TIME SAVINGS ── */}
      <section className="py-20 px-6" style={{ background: "#FAFBFF" }}>
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-4" style={{ background: "#EEF2FF", color: "#1A3A6B" }}>
              How It Works
            </div>
            <h2 style={{ color: "#0A1628", fontSize: "clamp(1.6rem,3.5vw,2.4rem)", fontWeight: 800, letterSpacing: "-0.03em" }}>
              From Application to Certification
            </h2>
          </div>
          <div className="grid md:grid-cols-4 gap-6">
            {[
              { step: "01", title: "Apply Online", desc: "Submit your application. Our team reviews within 48 hours.", icon: "📋" },
              { step: "02", title: "Choose Program", desc: "Select a program, destination, and dates that fit your schedule.", icon: "🗓️" },
              { step: "03", title: "Concierge Prep", desc: "We handle travel, hotels, visas, and pre-program materials.", icon: "✈️" },
              { step: "04", title: "Earn & Return", desc: "Complete live cases, earn CE credits, and receive your certificate.", icon: "🏅" },
            ].map((item, i) => (
              <div key={item.step} className="relative">
                {i < 3 && (
                  <div className="hidden md:block absolute top-8 left-full w-full h-px z-0" style={{ background: "linear-gradient(to right, #C7D2FE, transparent)", transform: "translateX(-8px)" }} />
                )}
                <div className="rounded-2xl p-7 border relative z-10 bg-white" style={{ borderColor: "#EAECF0", boxShadow: "0 1px 10px rgba(0,0,0,0.04)" }}>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-3xl">{item.icon}</span>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full" style={{ background: "#EEF2FF", color: "#1A3A6B" }}>
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mb-2 font-bold" style={{ color: "#0A1628", letterSpacing: "-0.02em" }}>{item.title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: "#6B7280" }}>{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PROGRAMS PREVIEW ── */}
      {/* <section className="py-20 px-6" style={{ background: "white" }}>
        <div className="max-w-7xl mx-auto">
          <div className="flex items-end justify-between mb-10">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-3" style={{ background: "#EEF2FF", color: "#1A3A6B" }}>
                Programs
              </div>
              <h2 style={{ color: "#0A1628", fontSize: "clamp(1.5rem,3vw,2rem)", fontWeight: 800, letterSpacing: "-0.03em" }}>
                Choose Your Clinical Focus
              </h2>
            </div>
            <Link to="/programs" className="text-sm font-semibold flex items-center gap-1" style={{ color: "#1A3A6B" }}>
              View All <ChevronRight size={15} />
            </Link>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {PROGRAMS.map((p, i) => (
              <div
                key={p.id}
                className="rounded-2xl border overflow-hidden transition-all hover:-translate-y-1 hover:shadow-lg cursor-pointer"
                style={{ borderColor: "#EAECF0", background: "white" }}
                onClick={() => navigate("/programs")}
              >
                // {/* Top color bar
                <div className="h-1.5" style={{ background: i % 3 === 0 ? "#1A3A6B" : i % 3 === 1 ? "#0F766E" : "#B45309" }} />
                <div className="p-6">
                  {p.badge && (
                    <span
                      className="inline-block text-xs px-2.5 py-1 rounded-full mb-3 font-semibold"
                      style={{ background: "#EEF2FF", color: "#1A3A6B" }}
                    >
                      {p.badge}
                    </span>
                  )}
                  <h3 className="mb-1 font-bold" style={{ color: "#0A1628", fontSize: "1.05rem", letterSpacing: "-0.02em" }}>{p.title}</h3>
                  <p className="text-sm mb-4" style={{ color: "#9CA3AF" }}>{p.subtitle}</p>
                  <div className="flex flex-wrap gap-2 mb-5">
                    {[
                      // { emoji: "📍", val: p.destination },
                      { emoji: "⏱", val: p.duration },
                      { emoji: "🎓", val: p.level },
                    ].map((tag) => (
                      <span key={tag.val} className="text-xs px-2.5 py-1 rounded-lg" style={{ background: "#F9FAFB", color: "#4B5563", border: "1px solid #E5E7EB" }}>
                        {tag.emoji} {tag.val}
                      </span>
                    ))}
                  </div>
                  // {/* <div className="flex items-center justify-between pt-4 border-t" style={{ borderColor: "#F3F4F6" }}>
                  //  <div>
                  //    <span className="text-xl font-extrabold" style={{ color: "#0A1628", letterSpacing: "-0.04em" }}>${p.price.toLocaleString()}</span>
                  //    <span className="text-xs ml-1" style={{ color: "#9CA3AF" }}>USD</span>
                  //  </div>
                  //  <span className="text-xs px-2.5 py-1 rounded-lg" style={{ background: "#F0FDF4", color: "#16A34A", fontWeight: 600 }}>
                  //    Min. {p.caseMinimum} cases
                  //  </span>
                  // </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section> */}

      {/* ── DESTINATIONS ── */}
<section className="py-20 px-6" style={{ background: "white" }}> {/* #FAFBFF */}
  <div className="max-w-7xl mx-auto">
    <div className="text-center mb-12">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-4"
        style={{ background: "#EEF2FF", color: "#1A3A6B" }}>
        Destinations
      </div>
      <h2 style={{ color: "#0A1628", fontSize: "clamp(1.5rem,3vw,2rem)", fontWeight: 800, letterSpacing: "-0.03em" }}>
        World-Class Facilities in Premier Locations
      </h2>
    </div>

    <div style={{ position: "relative" }}>
      {/* Cards — 4 visible at a time */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
        {Array.from({ length: 4 }, (_, i) => DESTINATIONS[(destIndex + i) % DESTINATIONS.length]).map((d, idx) => (
          <div
            key={`${d.id}-${destIndex}-${idx}`}
            className="relative rounded-2xl overflow-hidden cursor-pointer group h-52"
            style={{
              border: "1px solid rgba(255,255,255,0.08)",
              transition: "transform 0.3s ease, box-shadow 0.3s ease",
            }}
            onClick={() => navigate("/destinations")}
            onMouseEnter={e => {
              (e.currentTarget as HTMLElement).style.transform = "translateY(-4px)";
              (e.currentTarget as HTMLElement).style.boxShadow = "0 20px 40px rgba(0,0,0,0.5)";
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
              (e.currentTarget as HTMLElement).style.boxShadow = "none";
            }}
          >
            {/* Background image */}
            <img
              src={d.img}
              alt={d.city}
              style={{
                position: "absolute", inset: 0,
                width: "100%", height: "100%",
                objectFit: "cover",
                transition: "filter 0.3s ease",
              }}
              className="group-hover:brightness-75"
            />

            {/* Gradient overlay */}
            <div style={{
              position: "absolute", inset: 0,
              background: "linear-gradient(to top, rgba(0,0,0,0.85) 40%, rgba(0,0,0,0.1) 100%)",
            }} />

            {/* Text */}
            <div className="absolute bottom-0 left-0 right-0 p-5">
              <p className="text-2xl mb-1">{d.flag}</p>
              <p className="text-white font-bold text-base" style={{ letterSpacing: "-0.02em" }}>{d.city}</p>
              <p className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.5)" }}>
                {d.country} · {d.programs} Program{d.programs > 1 ? "s" : ""}
              </p>
            </div>

            {/* Hover badge */}
            <div
              className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity"
              style={{
                background: "rgba(255,255,255,0.15)", backdropFilter: "blur(8px)",
                borderRadius: "8px", padding: "4px 10px",
                color: "white", fontSize: "11px", fontWeight: 600,
              }}
            >
              View →
            </div>
          </div>
        ))}
      </div>

      {/* Prev arrow */}
      <button
        onClick={() => setDestIndex(i => (i - 1 + DESTINATIONS.length) % DESTINATIONS.length)}
        style={{
          position: "absolute", top: "50%", left: -20,
          transform: "translateY(-50%)",
          width: 40, height: 40, borderRadius: "50%",
          background: "rgba(255,255,255,0.1)",
          border: "1px solid rgba(255,255,255,0.15)",
          backdropFilter: "blur(8px)",
          color: "white", fontSize: 20, cursor: "pointer",
          display: "flex", alignItems: "center", justifyContent: "center",
          transition: "background 0.2s", zIndex: 10,
        }}
        onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.25)")}
        onMouseLeave={e => (e.currentTarget.style.background = "rgba(255,255,255,0.1)")}
      >‹</button>

      {/* Next arrow */}
      <button
        onClick={() => setDestIndex(i => (i + 1) % DESTINATIONS.length)}
        style={{
          position: "absolute", top: "50%", right: -20,
          transform: "translateY(-50%)",
          width: 40, height: 40, borderRadius: "50%",
          background: "rgba(255,255,255,0.1)",
          border: "1px solid rgba(255,255,255,0.15)",
          backdropFilter: "blur(8px)",
          color: "white", fontSize: 20, cursor: "pointer",
          display: "flex", alignItems: "center", justifyContent: "center",
          transition: "background 0.2s", zIndex: 10,
        }}
        onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.25)")}
        onMouseLeave={e => (e.currentTarget.style.background = "rgba(255,255,255,0.1)")}
      >›</button>

      {/* Dot indicators */}
      <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 28 }}>
        {DESTINATIONS.map((_, i) => (
          <button
            key={i}
            onClick={() => setDestIndex(i)}
            style={{
              width: i === destIndex ? 24 : 8, height: 8,
              borderRadius: 999, border: "none", cursor: "pointer", padding: 0,
              background: i === destIndex ? "#1A3A6B" : "#1A3A6B",
              transition: "all 0.3s ease",
            }}
          />
        ))}
      </div>
    </div>
  </div>
</section>

      {/* ── TESTIMONIALS ── */}
      <section className="py-20 px-6" style={{ background: "#FAFBFF" }}>
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-4" style={{ background: "#EEF2FF", color: "#1A3A6B" }}>
              Testimonials
            </div>
            <h2 style={{ color: "#0A1628", fontSize: "clamp(1.5rem,3vw,2rem)", fontWeight: 800, letterSpacing: "-0.03em" }}>
              What Our Participants Say
            </h2>
            <div className="flex items-center justify-center gap-1 mt-3">
              {[...Array(5)].map((_, i) => <Star key={i} size={16} fill="#F59E0B" style={{ color: "#F59E0B" }} />)}
              <span className="text-sm ml-2" style={{ color: "#6B7280" }}>4.9 / 5 from 200+ participants</span>
            </div>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            {TESTIMONIALS.map((t) => (
              <div key={t.name} className="rounded-2xl p-7 bg-white border transition-all hover:shadow-md" style={{ borderColor: "#EAECF0" }}>
                <div className="flex gap-0.5 mb-4">
                  {Array.from({ length: t.stars }).map((_, i) => (
                    <Star key={i} size={14} fill="#F59E0B" style={{ color: "#F59E0B" }} />
                  ))}
                </div>
                <p className="text-sm leading-relaxed mb-5" style={{ color: "#374151" }}>
                  "{t.quote}"
                </p>
                <div className="flex items-center gap-3">
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                    style={{ background: "#EEF2FF", color: "#1A3A6B" }}
                  >
                    {t.initials}
                  </div>
                  <div>
                    <p className="text-sm font-semibold" style={{ color: "#0A1628" }}>{t.name}</p>
                    <p className="text-xs" style={{ color: "#9CA3AF" }}>{t.title}</p>
                  </div>
                </div>
                <span className="inline-block text-xs mt-3 px-2.5 py-1 rounded-lg" style={{ background: "#EEF2FF", color: "#1A3A6B", fontWeight: 500 }}>
                  {t.program}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="py-20 px-6" style={{ background: "white", borderTop: "1px solid #EAECF0" }}>
        <div className="max-w-2xl mx-auto text-center">
          <h2 style={{ color: "#0A1628", fontSize: "clamp(1.8rem,3.5vw,2.5rem)", fontWeight: 800, lineHeight: 1.15, letterSpacing: "-0.04em" }}>
            Ready to Elevate Your Clinical Practice?
          </h2>
          <p className="mt-4 mb-8 text-lg" style={{ color: "#6B7280" }}>
            Applications reviewed within 48 hours. Programs fill up fast — secure your spot today.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => navigate("/apply")}
              className="flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-semibold transition-all hover:opacity-90 active:scale-95"
              style={{ background: "#1A3A6B", color: "white", fontSize: "0.95rem" }}
            >
              Design My Training
              <ArrowRight size={16} />
            </button>
            <button
              onClick={() => navigate("/destinations")}
              className="flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-semibold border transition-all hover:bg-gray-50"
              style={{ color: "#374151", borderColor: "#D1D5DB", fontSize: "0.95rem" }}
            >
              Explore Destinations
            </button>
          </div>
          <p className="mt-5 text-xs" style={{ color: "#9CA3AF" }}>
            🔒 No payment until accepted · CE Certificate guaranteed · Money-back if case minimum not met
          </p>
        </div>
      </section>
    </div>
  );
}
