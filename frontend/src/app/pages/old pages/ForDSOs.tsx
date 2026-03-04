import { useState } from "react";
import { useNavigate } from "react-router";
import { ArrowRight, BarChart2, Users, FileText, CheckCircle2, Building2, TrendingUp, X, ArrowLeft } from "lucide-react";

// ── DSO CONSULTATION MODAL ──────────────────────────────────────────────────

const DSO_STEPS = ["Organization Info", "Training Needs", "Logistics", "Review"];

interface DSOForm {
  // Step 0
  orgName: string;
  contactName: string;
  contactRole: string;
  email: string;
  phone: string;
  locationCount: string;
  // Step 1
  associateCount: string;
  specialtyFocus: string;
  currentTraining: string;
  trainingGoal: string;
  // Step 2
  timeline: string;
  budget: string;
  preferredDestination: string;
  additionalNotes: string;
}

const DSO_INITIAL: DSOForm = {
  orgName: "", contactName: "", contactRole: "", email: "", phone: "", locationCount: "",
  associateCount: "", specialtyFocus: "", currentTraining: "", trainingGoal: "",
  timeline: "", budget: "", preferredDestination: "", additionalNotes: "",
};

function DSOModal({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<DSOForm>(DSO_INITIAL);
  const [submitted, setSubmitted] = useState(false);

  const set = (field: keyof DSOForm, val: string) =>
    setForm(p => ({ ...p, [field]: val }));

  const inputClass = "w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all focus:border-[#C9A84C]";
  const inputStyle = { borderColor: "#E8EAED", background: "white", color: "#0C1B33" };
  const labelClass = "block text-sm font-semibold mb-1.5";
  const labelColor = { color: "#374151" };

  const OptionBtn = ({ field, val, label }: { field: keyof DSOForm; val: string; label: string }) => (
    <button
      onClick={() => set(field, val)}
      className="w-full text-left px-4 py-3 rounded-xl border text-sm transition-all"
      style={{
        borderColor: form[field] === val ? "#C9A84C" : "#E8EAED",
        background: form[field] === val ? "#C9A84C10" : "white",
        color: form[field] === val ? "#0C1B33" : "#374151",
        fontWeight: form[field] === val ? 600 : 400,
      }}
    >
      {form[field] === val ? "✓ " : ""}{label}
    </button>
  );

  if (submitted) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center px-4" style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}>
        <div className="bg-white rounded-2xl p-10 max-w-md w-full text-center shadow-2xl">
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5" style={{ background: "#16A34A15" }}>
            <CheckCircle2 size={32} style={{ color: "#16A34A" }} />
          </div>
          <h2 className="mb-2" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.4rem" }}>Request Received!</h2>
          <p className="text-sm mb-2" style={{ color: "#6B7280" }}>
            Thank you, <strong>{form.contactName}</strong>. A River Dental DSO specialist will contact you at{" "}
            <span style={{ color: "#0C1B33" }}>{form.email}</span> within <strong>24 hours</strong>.
          </p>
          <p className="text-xs mb-6" style={{ color: "#9CA3AF" }}>
            Organization: {form.orgName} · Associates: {form.associateCount}
          </p>
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-lg text-sm font-semibold"
            style={{ background: "#0C1B33", color: "white" }}
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">

        {/* Modal Header */}
        <div className="flex items-center justify-between px-7 py-5 border-b sticky top-0 bg-white z-10" style={{ borderColor: "#E8EAED" }}>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest mb-0.5" style={{ color: "#C9A84C" }}>DSO Consultation</p>
            <h2 style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.1rem" }}>Request a DSO Consultation</h2>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "#9CA3AF" }}>
            <X size={20} />
          </button>
        </div>

        {/* Progress bar */}
        <div className="px-7 pt-4 pb-2">
          <div className="flex gap-1.5">
            {DSO_STEPS.map((s, i) => (
              <div key={s} style={{ flex: 1 }}>
                <div style={{
                  height: 4, borderRadius: 999,
                  background: i <= step ? "#C9A84C" : "#E8EAED",
                  transition: "background 0.3s",
                }} />
                <p className="text-xs mt-1.5 text-center hidden sm:block" style={{ color: i === step ? "#0C1B33" : "#9CA3AF", fontWeight: i === step ? 600 : 400 }}>
                  {s}
                </p>
              </div>
            ))}
          </div>
          <p className="text-xs mt-2" style={{ color: "#9CA3AF" }}>Step {step + 1} of {DSO_STEPS.length} — {DSO_STEPS[step]}</p>
        </div>

        {/* Form Body */}
        <div className="px-7 py-5 space-y-4">

          {/* Step 0: Organization Info */}
          {step === 0 && (
            <>
              <div>
                <label className={labelClass} style={labelColor}>Organization Name *</label>
                <input className={inputClass} style={inputStyle} value={form.orgName}
                  onChange={e => set("orgName", e.target.value)} placeholder="Bright Smile Group" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass} style={labelColor}>Your Name *</label>
                  <input className={inputClass} style={inputStyle} value={form.contactName}
                    onChange={e => set("contactName", e.target.value)} placeholder="Full Name" />
                </div>
                <div>
                  <label className={labelClass} style={labelColor}>Your Role *</label>
                  <input className={inputClass} style={inputStyle} value={form.contactRole}
                    onChange={e => set("contactRole", e.target.value)} placeholder="e.g. Chief Clinical Officer" />
                </div>
              </div>
              <div>
                <label className={labelClass} style={labelColor}>Work Email *</label>
                <input type="email" className={inputClass} style={inputStyle} value={form.email}
                  onChange={e => set("email", e.target.value)} placeholder="you@organization.com" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass} style={labelColor}>Phone</label>
                  <input className={inputClass} style={inputStyle} value={form.phone}
                    onChange={e => set("phone", e.target.value)} placeholder="+1 555 000 0000" />
                </div>
                <div>
                  <label className={labelClass} style={labelColor}>No. of Locations</label>
                  <input type="number" min={1} className={inputClass} style={inputStyle} value={form.locationCount}
                    onChange={e => set("locationCount", e.target.value)} placeholder="e.g. 12" />
                </div>
              </div>
            </>
          )}

          {/* Step 1: Training Needs */}
          {step === 1 && (
            <>
              <div>
                <label className={labelClass} style={labelColor}>Number of Associates to Train *</label>
                <div className="space-y-2 mt-1">
                  {["1–3 associates", "4–10 associates", "11–25 associates", "25+ associates"].map(o => (
                    <OptionBtn key={o} field="associateCount" val={o} label={o} />
                  ))}
                </div>
              </div>
              <div>
                <label className={labelClass} style={labelColor}>Primary Clinical Specialty Focus *</label>
                <div className="space-y-2 mt-1">
                  {["Implantology", "Full-Arch Rehabilitation", "Periodontal Surgery", "Endodontics", "Mixed / Multiple Specialties"].map(o => (
                    <OptionBtn key={o} field="specialtyFocus" val={o} label={o} />
                  ))}
                </div>
              </div>
              <div>
                <label className={labelClass} style={labelColor}>Current Training Setup</label>
                <div className="space-y-2 mt-1">
                  {["No formal training program", "In-house mentorship only", "External CE courses (non-clinical)", "Mix of internal & external"].map(o => (
                    <OptionBtn key={o} field="currentTraining" val={o} label={o} />
                  ))}
                </div>
              </div>
              <div>
                <label className={labelClass} style={labelColor}>Primary Training Goal</label>
                <textarea
                  className={inputClass} style={{ ...inputStyle, resize: "none" }} rows={3}
                  value={form.trainingGoal}
                  onChange={e => set("trainingGoal", e.target.value)}
                  placeholder="e.g. Bring all associates to independent implant placement within 6 months..."
                />
              </div>
            </>
          )}

          {/* Step 2: Logistics */}
          {step === 2 && (
            <>
              <div>
                <label className={labelClass} style={labelColor}>Preferred Timeline *</label>
                <div className="space-y-2 mt-1">
                  {["Within 1 month", "1–3 months", "3–6 months", "6–12 months", "Flexible / Planning stage"].map(o => (
                    <OptionBtn key={o} field="timeline" val={o} label={o} />
                  ))}
                </div>
              </div>
              <div>
                <label className={labelClass} style={labelColor}>Estimated Budget per Associate</label>
                <div className="space-y-2 mt-1">
                  {["Under $3,000", "$3,000–$6,000", "$6,000–$10,000", "$10,000+", "To be determined"].map(o => (
                    <OptionBtn key={o} field="budget" val={o} label={o} />
                  ))}
                </div>
              </div>
              <div>
                <label className={labelClass} style={labelColor}>Preferred Destination</label>
                <select
                  className={`${inputClass} appearance-none`} style={inputStyle}
                  value={form.preferredDestination}
                  onChange={e => set("preferredDestination", e.target.value)}
                >
                  <option value="">Select destination...</option>
                  {["Cairo, Egypt", "Dubai, UAE", "Marrakech, Morocco", "Istanbul, Turkey", "Kuala Lumpur, Malaysia", "No preference"].map(o => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass} style={labelColor}>Additional Notes</label>
                <textarea
                  className={inputClass} style={{ ...inputStyle, resize: "none" }} rows={3}
                  value={form.additionalNotes}
                  onChange={e => set("additionalNotes", e.target.value)}
                  placeholder="Any scheduling constraints, compliance requirements, or specific goals..."
                />
              </div>
            </>
          )}

          {/* Step 3: Review */}
          {step === 3 && (
            <>
              <p className="text-sm" style={{ color: "#6B7280" }}>
                Please review your consultation request. A River Dental DSO specialist will reach out at{" "}
                <strong style={{ color: "#0C1B33" }}>{form.email}</strong> within 24 hours.
              </p>
              <div className="rounded-xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
                {[
                  { label: "Organization", val: form.orgName },
                  { label: "Contact", val: `${form.contactName} — ${form.contactRole}` },
                  { label: "Email", val: form.email },
                  { label: "Locations", val: form.locationCount },
                  { label: "Associates to Train", val: form.associateCount },
                  { label: "Specialty Focus", val: form.specialtyFocus },
                  { label: "Timeline", val: form.timeline },
                  { label: "Budget / Associate", val: form.budget },
                  { label: "Destination", val: form.preferredDestination },
                ].map((r, i) => (
                  <div key={r.label} className="flex justify-between px-5 py-2.5 text-sm"
                    style={{ background: i % 2 === 0 ? "white" : "#F8F9FB", borderBottom: "1px solid #F3F4F6" }}>
                    <span style={{ color: "#9CA3AF" }}>{r.label}</span>
                    <span style={{ color: "#0C1B33", fontWeight: 500 }}>{r.val || "—"}</span>
                  </div>
                ))}
              </div>
              <div className="p-4 rounded-xl text-xs" style={{ background: "#F8F9FB", color: "#6B7280" }}>
                By submitting, you confirm this information is accurate. River Dental will contact you within 24 hours. Your data is handled securely.
              </div>
            </>
          )}
        </div>

        {/* Navigation */}
        <div className="flex justify-between px-7 py-5 border-t sticky bottom-0 bg-white" style={{ borderColor: "#F3F4F6" }}>
          {step > 0 ? (
            <button
              onClick={() => setStep(s => s - 1)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold border transition-all hover:bg-gray-50"
              style={{ color: "#6B7280", borderColor: "#E8EAED" }}
            >
              <ArrowLeft size={14} /> Back
            </button>
          ) : <div />}
          {step < DSO_STEPS.length - 1 ? (
            <button
              onClick={() => setStep(s => s + 1)}
              className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
              style={{ background: "#C9A84C", color: "#0C1B33" }}
            >
              Continue <ArrowRight size={14} />
            </button>
          ) : (
            <button
              onClick={() => setSubmitted(true)}
              className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
              style={{ background: "#16A34A", color: "white" }}
            >
              Submit Request <CheckCircle2 size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── DSO BENEFITS & PAGE DATA ────────────────────────────────────────────────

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

// ── MAIN PAGE ───────────────────────────────────────────────────────────────

export default function ForDSOs() {
  const navigate = useNavigate();
  const [showModal, setShowModal] = useState(false);

  return (
    <div>
      {showModal && <DSOModal onClose={() => setShowModal(false)} />}

      {/* Hero */}
      <section className="py-24 px-6" style={{ background: "linear-gradient(135deg, #0C1B33 0%, #1A3A5C 100%)" }}>
        <div className="max-w-5xl mx-auto text-center">
          <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "#C9A84C" }}>For DSOs & Group Practices</p>
          <h1 className="text-white mb-5" style={{ fontSize: "clamp(1.8rem, 4vw, 3rem)", fontWeight: 700, lineHeight: 1.2 }}>
            Scale Clinical Excellence{" "}
            <span style={{ color: "#C9A84C" }}>Across Your Entire Organization</span>
          </h1>
          <p className="text-base mb-8 max-w-2xl mx-auto leading-relaxed" style={{ color: "rgba(255,255,255,0.7)" }}>
            River Dental gives DSOs a structured, trackable, and repeatable way to elevate associate clinical skills — with the reporting tools your leadership team needs.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <button
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-2 px-8 py-3 rounded-lg font-semibold transition-all hover:opacity-90"
              style={{ background: "#C9A84C", color: "#0C1B33" }}
            >
              Book a DSO Consultation <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {/* Stats bar */}
      <div style={{ background: "#C9A84C" }} className="py-8 px-6">
        <div className="max-w-5xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {[
            { val: "50+", label: "DSO-sponsored dentists trained" },
            { val: "5", label: "Active DSO partnerships" },
            { val: "100%", label: "Certificate issuance rate" },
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
            <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#C9A84C" }}>Platform Benefits</p>
            <h2 style={{ color: "#0C1B33", fontSize: "1.75rem", fontWeight: 700 }}>
              Everything Your Clinical Training Program Needs
            </h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {DSO_BENEFITS.map((b) => {
              const Icon = b.icon;
              return (
                <div key={b.title} className="p-7 rounded-2xl border" style={{ background: "#F8F9FB", borderColor: "#E8EAED" }}>
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4" style={{ background: "#0C1B3315" }}>
                    <Icon size={20} style={{ color: "#0C1B33" }} />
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
            <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#C9A84C" }}>DSO Dashboard</p>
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
              <span className="text-xs px-3 py-1 rounded-full" style={{ background: "rgba(201,168,76,0.2)", color: "#C9A84C" }}>Live Demo</span>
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
                    { name: "Dr. Alex Rivera", prog: "Implant Placement", dest: "Medellín", dates: "Jan 20–23", cases: 8, status: "Certified", color: "#16A34A" },
                    { name: "Dr. Priya Nair", prog: "Implant Placement", dest: "Medellín", dates: "Jan 20–23", cases: 7, status: "Certified", color: "#16A34A" },
                    { name: "Dr. Sarah Chen", prog: "Full Arch Rehab", dest: "Monterrey", dates: "Mar 10–14", cases: "—", status: "Booked", color: "#C9A84C" },
                    { name: "Dr. Kevin Park", prog: "Full Arch Rehab", dest: "Monterrey", dates: "Mar 10–14", cases: "—", status: "Booked", color: "#C9A84C" },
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
            <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#C9A84C" }}>Process</p>
            <h2 style={{ color: "#0C1B33", fontSize: "1.75rem", fontWeight: 700 }}>How DSO Enrollment Works</h2>
          </div>
          <div className="space-y-4">
            {PROCESS_STEPS.map((s) => (
              <div key={s.step} className="flex gap-5 items-start p-5 rounded-xl border" style={{ borderColor: "#E8EAED", background: "#F8F9FB" }}>
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0" style={{ background: "#0C1B33", color: "#C9A84C" }}>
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
              style={{ background: "#C9A84C", color: "#0C1B33" }}
            >
              Request DSO Consultation <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}