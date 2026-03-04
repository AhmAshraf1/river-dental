import { useState } from "react";                                          // ✅ added
import { useNavigate } from "react-router";
import { ArrowRight, BarChart2, Users, FileText, Building2, TrendingUp } from "lucide-react"; // removed CheckCircle2 
import DSOConsultationModal from "./ForDSOsApply";

const DSO_BENEFITS = [
  { icon: Users, title: "Cohort Booking", desc: "Book entire associate cohorts with volume pricing. Coordinate multiple associates across multiple programs under one DSO account." },
  { icon: BarChart2, title: "Completion Reporting", desc: "Real-time dashboard showing each associate's program status, case volume completed, and certificate issuance — shareable with clinical directors." },
  { icon: FileText, title: "Downloadable Reports", desc: "Generate PDF completion reports per associate or by cohort for internal compliance, credentialing, and performance tracking." },
  { icon: Building2, title: "Dedicated Account Manager", desc: "DSO clients receive a dedicated River Dental account manager for scheduling, invoicing, and compliance coordination." },
  { icon: TrendingUp, title: "ROI in Procedure Revenue", desc: "Associates completing full-arch programs typically increase implant revenue by $15K–40K/month within 90 days of return." },
];

const PROCESS_STEPS = [
  { step: "01", title: "Initial Consultation", desc: "We understand your DSO's clinical training gaps, associate levels, and timelines." },
  { step: "02", title: "Custom Program Proposal", desc: "River Dental proposes a tailored training plan: programs, destinations, dates, and per-seat pricing." },
  { step: "03", title: "Associate Registration", desc: "Associates are registered under your DSO account. You receive one consolidated invoice." },
  { step: "04", title: "DSO Dashboard Access", desc: "Track real-time status for each associate: Booked → Active → Completed → Certified." },
  { step: "05", title: "Completion Reports", desc: "Download individual or cohort-level PDF reports for credentialing, HR records, and performance tracking." },
];

export default function ForDSOs() {
  // const navigate = useNavigate();
  const [showModal, setShowModal] = useState(false);

  return (
    <div>
      {showModal && <DSOConsultationModal onClose={() => setShowModal(false)} />}
      
      {/* Hero */}
      {/* <section className="py-24 px-6" style={{ background: "linear-gradient(135deg, #0C1B33 0%, #1A3A5C 100%)" }}> */}
      <section className="py-24 px-6" style={{ background: "#F5F7FA" }}>
        <div className="max-w-5xl mx-auto text-center">
          <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "#1A3A6B" }}>For DSOs & Group Practices</p>
          <h1 className="text-white mb-5" style={{ fontSize: "clamp(1.8rem, 4vw, 3rem)", fontWeight: 700, lineHeight: 1.2, color: "#0A1628" }}>
            Scale Clinical Excellence{" "}
            <span style={{ color: "#1A3A6B" }}>Across Your Entire Organization</span>
          </h1>
          <p className="text-base mb-8 max-w-2xl mx-auto leading-relaxed" style={{ color: "#0A1628" }}>
            River Dental gives DSOs a structured, trackable, and repeatable way to elevate associate clinical skills — with the reporting tools your leadership team needs.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <button
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-2 px-8 py-3 rounded-lg font-semibold transition-all hover:opacity-90"
              style={{ background: "#1A3A6B", color: "white" }}
            >
              Book a DSO Consultation <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {/* Stats bar */}
      <div style={{ background: "#F5F7FA" }} className="py-8 px-6">
        <div className="max-w-5xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {[
            { val: "50+", label: "DSO-sponsored dentists trained" },
            { val: "5",   label: "Active DSO partnerships" },
            { val: "100%",label: "Certificate issuance rate" },
            { val: "48h", label: "Report generation time" },
          ].map((s) => (
            <div key={s.label}>
              <p className="text-2xl font-bold" style={{ color: "#0C1B33" }}>{s.val}</p>
              <p className="text-xs mt-1" style={{ color: "rgba(12,27,51,0.65)" }}>{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Benefits */}
      <section className="py-20 px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#1A3A6B" }}>Platform Benefits</p>
            <h2 style={{ color: "#0C1B33", fontSize: "1.75rem", fontWeight: 700 }}>
              Everything Your Clinical Training Program Needs
            </h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {DSO_BENEFITS.map((b) => {
              const Icon = b.icon;
              return (
                <div key={b.title} className="p-7 rounded-2xl border" style={{ background: "#F8F9FB", borderColor: "#E8EAED" }}>
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4" style={{ background: "#EEF2FF" }}>
                    <Icon size={20} style={{ color: "#1A3A6B" }} />
                  </div>
                  <h3 className="mb-2 text-base" style={{ color: "#0C1B33", fontWeight: 700 }}>{b.title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: "#6B7280" }}>{b.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Dashboard Preview */}
      <section className="py-20 px-6" style={{ background: "#F5F7FA" }}>
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#1A3A6B" }}>DSO Dashboard</p>
            <h2 style={{ color: "#0C1B33", fontSize: "1.75rem", fontWeight: 700 }}>
              Full Visibility Into Your Team's Progress
            </h2>
            <p className="text-sm mt-2" style={{ color: "#6B7280" }}>
              After enrolling associates, you get access to a real-time DSO portal showing cohort status, case completions, and certificates.
            </p>
          </div>
          <div className="bg-white rounded-2xl border overflow-hidden shadow-sm" style={{ borderColor: "#E8EAED" }}>
            <div className="p-5 border-b flex items-center justify-between" style={{ borderColor: "#E8EAED", background: "#0C1B33" }}>
              <p className="text-white text-sm font-semibold">Bright Smile Group — Associate Tracker</p>
              <span className="text-xs px-3 py-1 rounded-full" style={{ background: "#EEF2FF", color: "#1A3A6B" }}>Live Demo</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ background: "#F8F9FB" }}>
                    {["Associate", "Program", "Destination", "Dates", "Cases", "Status"].map((h) => (
                      <th key={h} className="text-left px-5 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    { name: "Dr. Alex Rivera", prog: "Implant Placement", dest: "Medellín", dates: "Jan 20–23", cases: 8,   status: "Certified", color: "#16A34A" },
                    { name: "Dr. Priya Nair",  prog: "Implant Placement", dest: "Medellín", dates: "Jan 20–23", cases: 7,   status: "Certified", color: "#16A34A" },
                    { name: "Dr. Sarah Chen",  prog: "Full Arch Rehab",   dest: "Monterrey", dates: "Mar 10–14", cases: "—", status: "Booked",    color: "#C9A84C" },
                    { name: "Dr. Kevin Park",  prog: "Full Arch Rehab",   dest: "Monterrey", dates: "Mar 10–14", cases: "—", status: "Booked",    color: "#C9A84C" },
                  ].map((row) => (
                    <tr key={row.name} className="border-t" style={{ borderColor: "#F3F4F6" }}>
                      <td className="px-5 py-3.5 font-medium" style={{ color: "#0C1B33" }}>{row.name}</td>
                      <td className="px-5 py-3.5" style={{ color: "#6B7280" }}>{row.prog}</td>
                      <td className="px-5 py-3.5" style={{ color: "#6B7280" }}>{row.dest}</td>
                      <td className="px-5 py-3.5" style={{ color: "#6B7280" }}>{row.dates}</td>
                      <td className="px-5 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>{row.cases}</td>
                      <td className="px-5 py-3.5">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold" style={{ background: `${row.color}15`, color: row.color }}>
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Process */}
      <section className="py-20 px-6 bg-white">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#1A3A6B" }}>Process</p>
            <h2 style={{ color: "#0C1B33", fontSize: "1.75rem", fontWeight: 700 }}>How DSO Enrollment Works</h2>
          </div>
          <div className="space-y-4">
            {PROCESS_STEPS.map((s) => (
              <div key={s.step} className="flex gap-5 items-start p-5 rounded-xl border" style={{ borderColor: "#E8EAED", background: "#F8F9FB" }}>
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0" style={{ background: "#1A3A6B", color: "white" }}>
                  {s.step}
                </div>
                <div>
                  <p className="font-semibold mb-1" style={{ color: "#0C1B33" }}>{s.title}</p>
                  <p className="text-sm" style={{ color: "#6B7280" }}>{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="text-center mt-10">
            <button
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-2 px-8 py-3 rounded-lg font-semibold transition-all hover:opacity-90"
              style={{ background: "#1A3A6B", color: "white" }}
            >
              Request DSO Consultation <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}