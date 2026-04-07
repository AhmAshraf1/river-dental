import { useState } from "react";
import { X, CheckCircle2, Send } from "lucide-react";
import { isRequired, isValidEmail, isValidName, isValidPhone } from "../../../lib/validation";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

interface ContactForm {
  fullName: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}

const INITIAL: ContactForm = {
  fullName: "",
  email: "",
  phone: "",
  subject: "",
  message: "",
};

const SUBJECTS = [
  "General Enquiry",
  "Program Information",
  "DSO / Group Training",
  "Partnership Opportunity",
  "Technical Support",
  "Other",
];

interface Props {
  onClose: () => void;
}

export default function ContactFormModal({ onClose }: Props) {
  const [form, setForm] = useState<ContactForm>(INITIAL);
  const [errors, setErrors] = useState<Partial<ContactForm>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const set = (field: keyof ContactForm, val: string) => {
    setForm(p => ({ ...p, [field]: val }));
    // Clear error on change
    if (errors[field]) setErrors(p => ({ ...p, [field]: "" }));
  };

  const validate = (): boolean => {
    const e: Partial<ContactForm> = {};
    if (!isRequired(form.fullName)) e.fullName = "Full name is required.";
    else if (!isValidName(form.fullName)) e.fullName = "Name must contain letters only.";
    if (!isRequired(form.email)) e.email = "Email address is required.";
    else if (!isValidEmail(form.email)) e.email = "Please enter a valid email address.";
    if (!isRequired(form.phone)) e.phone = "Phone number is required.";
    else if (!isValidPhone(form.phone)) e.phone = "Please enter a valid phone number.";
    if (!form.subject)                  e.subject  = "Please select a subject.";
    if (!isRequired(form.message))      e.message  = "Message is required.";
    else if (form.message.trim().length < 10)
                                        e.message  = "Message must be at least 10 characters.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`${API}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error ?? "Something went wrong. Please try again.");
        return;
      }
      setSubmitted(true);
    } catch {
      setSubmitError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = "w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all focus:border-[#1A3A6B]";
  const inputStyle = (hasError: boolean) => ({
    borderColor: hasError ? "#EF4444" : "#E8EAED",
    background: "white",
    color: "#0C1B33",
  });
  const labelClass = "block text-sm font-semibold mb-1.5";
  const labelStyle = { color: "#374151" };
  const errorStyle = { color: "#EF4444", fontSize: 12, marginTop: 4 };

  // ── Success screen ──────────────────────────────────────────────
  if (submitted) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center px-4"
        style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
      >
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
          {/* Top accent bar */}
          <div style={{ height: 5, background: "linear-gradient(90deg, #1A3A6B, #4a90e2)" }} />

          <div className="px-8 py-10 text-center">
            {/* Animated checkmark area */}
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"
              style={{ background: "#EEF2FF", border: "2px solid #C7D2FE" }}
            >
              <CheckCircle2 size={40} style={{ color: "#1A3A6B" }} />
            </div>

            <h2 style={{ color: "#0C1B33", fontWeight: 800, fontSize: "1.45rem", marginBottom: 8, letterSpacing: "-0.03em" }}>
              Message Received!
            </h2>
            <p style={{ color: "#6B7280", fontSize: 14, lineHeight: 1.7, marginBottom: 4 }}>
              Thank you, <strong style={{ color: "#0C1B33" }}>{form.fullName}</strong>. Your message has been sent successfully.
            </p>
            <p style={{ color: "#6B7280", fontSize: 14, lineHeight: 1.7, marginBottom: 28 }}>
              Our team will review your enquiry and get back to you at{" "}
              <strong style={{ color: "#1A3A6B" }}>{form.email}</strong> within{" "}
              <strong style={{ color: "#0C1B33" }}>24 hours</strong>.
            </p>

            {/* What to expect */}
            <div
              className="text-left rounded-xl p-4 mb-7"
              style={{ background: "#F8F9FB", border: "1px solid #E8EAED" }}
            >
              <p style={{ color: "#9CA3AF", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>
                What happens next
              </p>
              {[
                "Our team reviews your message",
                "You receive a personalised reply within 24 hrs",
                "We connect you with the right specialist",
              ].map((step, i) => (
                <div key={i} className="flex items-start gap-2.5 mb-2 last:mb-0">
                  <div
                    className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold mt-0.5"
                    style={{ background: "#1A3A6B", color: "white" }}
                  >
                    {i + 1}
                  </div>
                  <p style={{ fontSize: 13, color: "#374151", lineHeight: 1.5 }}>{step}</p>
                </div>
              ))}
            </div>

            <button
              onClick={onClose}
              className="w-full py-3 rounded-xl text-sm font-bold transition-all hover:opacity-90 active:scale-95"
              style={{ background: "#1A3A6B", color: "white" }}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Contact form ──────────────────────────────────────────────
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">

        {/* Top accent bar */}
        <div style={{ height: 5, background: "linear-gradient(90deg, #1A3A6B, #4a90e2)", flexShrink: 0 }} />

        {/* Header */}
        <div
          className="flex items-center justify-between px-7 py-5 border-b sticky top-0 bg-white z-10"
          style={{ borderColor: "#E8EAED" }}
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest mb-0.5" style={{ color: "#1A3A6B" }}>
              Get In Touch
            </p>
            <h2 style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.1rem" }}>
              Contact RIVER Dental
            </h2>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "#9CA3AF" }}>
            <X size={20} />
          </button>
        </div>

        {/* Form body */}
        <div className="px-7 py-6 space-y-4">

          {/* Full Name */}
          <div>
            <label className={labelClass} style={labelStyle}>
              Full Name <span style={{ color: "#EF4444" }}>*</span>
            </label>
            <input
              className={inputClass}
              style={inputStyle(!!errors.fullName)}
              value={form.fullName}
              onChange={e => set("fullName", e.target.value)}
              placeholder="Dr. Jane Smith"
            />
            {errors.fullName && <p style={errorStyle}>{errors.fullName}</p>}
          </div>

          {/* Email + Phone */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass} style={labelStyle}>
                Email <span style={{ color: "#EF4444" }}>*</span>
              </label>
              <input
                type="email"
                className={inputClass}
                style={inputStyle(!!errors.email)}
                value={form.email}
                onChange={e => set("email", e.target.value)}
                placeholder="you@example.com"
              />
              {errors.email && <p style={errorStyle}>{errors.email}</p>}
            </div>
            <div>
              <label className={labelClass} style={labelStyle}>
                Phone <span style={{ color: "#EF4444" }}>*</span>
              </label>
              <input
                className={inputClass}
                style={inputStyle(!!errors.phone)}
                value={form.phone}
                onChange={e => set("phone", e.target.value)}
                placeholder="+1 555 000 0000"
              />
              {errors.phone && <p style={errorStyle}>{errors.phone}</p>}
            </div>
          </div>

          {/* Subject */}
          <div>
            <label className={labelClass} style={labelStyle}>
              Subject <span style={{ color: "#EF4444" }}>*</span>
            </label>
            <select
              className={`${inputClass} appearance-none`}
              style={inputStyle(!!errors.subject)}
              value={form.subject}
              onChange={e => set("subject", e.target.value)}
            >
              <option value="">Select a subject...</option>
              {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            {errors.subject && <p style={errorStyle}>{errors.subject}</p>}
          </div>

          {/* Message */}
          <div>
            <label className={labelClass} style={labelStyle}>
              Message <span style={{ color: "#EF4444" }}>*</span>
            </label>
            <textarea
              className={inputClass}
              style={{ ...inputStyle(!!errors.message), resize: "none" }}
              rows={5}
              value={form.message}
              onChange={e => set("message", e.target.value)}
              placeholder="Tell us how we can help you..."
            />
            <div className="flex justify-between items-start mt-1">
              {errors.message
                ? <p style={errorStyle}>{errors.message}</p>
                : <span />
              }
              <p style={{ fontSize: 11, color: "#9CA3AF", flexShrink: 0, marginLeft: 8 }}>
                {form.message.length} chars
              </p>
            </div>
          </div>

          {/* Server error */}
          {submitError && (
            <div
              className="px-4 py-3 rounded-xl text-sm"
              style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#DC2626" }}
            >
              {submitError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between px-7 py-5 border-t sticky bottom-0 bg-white"
          style={{ borderColor: "#F3F4F6" }}
        >
          <p style={{ fontSize: 12, color: "#9CA3AF" }}>
            We reply within 24 hours
          </p>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90 active:scale-95"
            style={{ background: submitting ? "#9CA3AF" : "#1A3A6B", color: "white" }}
          >
            {submitting ? "Sending..." : "Send Message"}
            {!submitting && <Send size={14} />}
          </button>
        </div>
      </div>
    </div>
  );
}