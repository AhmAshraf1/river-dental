import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { CheckCircle2, ArrowRight, ArrowLeft, Camera, Paperclip, X } from "lucide-react";
import { supabase } from "../../../lib/supabase";
import { isRequired, isValidEmail } from "../../../lib/validation";
import { isValidPhone, normalizePhone, swapDialCode } from "../../../lib/phone";
import { API } from "../../../lib/api";
import FormPageShell from "../../components/ui/FormPageShell";
import { CountryPicker } from "../../components/ui/CountrySelect";
import TurnstileField, { isTurnstileEnabled, type TurnstileFieldHandle } from "../../components/ui/TurnstileField";

const DRAFT_KEY = "provider_draft_v1";
const DRAFT_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_PHOTOS = 12;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const STEPS = [
  "Legal Name", "Address & Location", "Commercial Registration", "Capacity", "Specialities",
  "Quotation Turnaround", "Media Gallery", "Accreditations", "Platform Agreement", "Contact & Operating Details",
];

const PROVIDER_TYPES = ["International Speaker", "Training Center"];

const SPECIALTIES = [
  "General Dentistry", "Orthodontics", "Endodontics", "Periodontics", "Oral Surgery", "Implantology",
  "Prosthodontics", "Pediatric Dentistry", "Cosmetic / Aesthetic", "Dental Lab / Prosthetics",
];

const ACCREDITATIONS = [
  { value: "ADA", label: "ADA (American Dental Association)" },
  { value: "EduQual", label: "EduQual" },
  { value: "Specialized dental training body", label: "Other specialized dental training accreditation body" },
  { value: "Local health authority", label: "Local health / education authority" },
  { value: "None yet", label: "None yet" },
];

const QUOTE_OPTIONS = [
  { value: "2h", label: "Within 2 hours" },
  { value: "24h", label: "Within 24 hours" },
  { value: "48h", label: "Within 48 hours" },
  { value: "3-5d", label: "3–5 business days" },
];

interface FormState {
  legalName: string; tradingName: string; providerType: string;
  street: string; city: string; country: string; countryCode: string; mapsLink: string; branches: string;
  crNumber: string; licenseNumber: string;
  chairs: string; traineeCapacity: string;
  specialties: string[]; specialtyOther: string;
  quoteTime: string;
  accreditations: string[]; accreditationOther: string;
  contactPerson: string; contactRole: string; agreeTerms: boolean;
  email: string; phone: string; website: string; hours: string; languages: string;
  yearsOperating: string; notes: string;
}

const INITIAL: FormState = {
  legalName: "", tradingName: "", providerType: "",
  street: "", city: "", country: "", countryCode: "", mapsLink: "", branches: "1",
  crNumber: "", licenseNumber: "",
  chairs: "", traineeCapacity: "",
  specialties: [], specialtyOther: "",
  quoteTime: "",
  accreditations: [], accreditationOther: "",
  contactPerson: "", contactRole: "", agreeTerms: false,
  email: "", phone: "", website: "", hours: "", languages: "",
  yearsOperating: "", notes: "",
};

type Errors = Partial<Record<keyof FormState, string>>;

export default function ProviderApply() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(INITIAL);
  const [errors, setErrors] = useState<Errors>({});
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
  const [agreementFile, setAgreementFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstileRef = useRef<TurnstileFieldHandle>(null);
  const needsVerification = isTurnstileEnabled() && !turnstileToken;
  const [reference, setReference] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const agreeInput = useRef<HTMLInputElement>(null);
  const [hydrated, setHydrated] = useState(false);

  // ── Draft: restore once, save on change (text fields only — files stay in memory) ──
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
      const fresh = !saved?.savedAt || Date.now() - saved.savedAt < DRAFT_TTL_MS; // drafts from before expiry existed count as fresh
      if (saved && !fresh) { localStorage.removeItem(DRAFT_KEY); }
      else if (saved?.form) {
        // Consent is never restored from a draft — it must be given on this visit
        setForm({ ...INITIAL, ...saved.form, agreeTerms: false });
        if (typeof saved?.step === "number") {
          const st = Math.min(Math.max(saved.step, 0), STEPS.length - 1);
          setStep(st);
          if (st >= 6) setDraftNotice("Photos and files aren't saved in drafts — please re-add them before submitting.");
        }
      }
    } catch { /* ignore */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const { agreeTerms: _consent, ...draftForm } = form;
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ form: draftForm, step, savedAt: Date.now() }));
      setSavedAt(new Date().toLocaleTimeString());
    } catch { /* storage unavailable */ }
  }, [form, step, hydrated]);

  // Revoke object URLs on unmount
  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((p) => ({ ...p, [field]: value }));
    if (errors[field]) setErrors((p) => ({ ...p, [field]: "" }));
  };

  const toggleIn = (field: "specialties" | "accreditations", value: string) => {
    const list = form[field];
    set(field, list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  };

  // ── Validation ──
  const stepErrors = (idx: number): Errors => {
    const e: Errors = {};
    if (idx === 0) {
      if (!isRequired(form.legalName)) e.legalName = "Please enter your legal registered name.";
      if (!form.providerType) e.providerType = "Select a provider type.";
    }
    if (idx === 1) {
      if (!isRequired(form.street)) e.street = "Street address is required.";
      if (!isRequired(form.city)) e.city = "City is required.";
      if (!isRequired(form.country)) e.country = "Country is required.";
      if (form.mapsLink && !/^https?:\/\/.+/i.test(form.mapsLink.trim())) e.mapsLink = "Enter a valid link starting with http(s)://";
      if (form.branches && (!/^\d+$/.test(form.branches) || Number(form.branches) < 1 || Number(form.branches) > 999)) e.branches = "Enter a whole number from 1 to 999.";
    }
    if (idx === 2) {
      if (!isRequired(form.crNumber)) e.crNumber = "Registration number is required.";
    }
    if (idx === 3) {
      if (!isRequired(form.chairs) || !/^\d+$/.test(form.chairs) || Number(form.chairs) < 1 || Number(form.chairs) > 999) e.chairs = "Enter a whole number of chairs (1–999).";
      if (form.traineeCapacity && (!/^\d+$/.test(form.traineeCapacity) || Number(form.traineeCapacity) > 999)) e.traineeCapacity = "Enter a whole number from 0 to 999.";
    }
    if (idx === 4) {
      if (form.specialties.length === 0) e.specialties = "Select at least one speciality.";
    }
    if (idx === 5) {
      if (!form.quoteTime) e.quoteTime = "Please select a turnaround time.";
    }
    if (idx === 8) {
      if (!form.agreeTerms) e.agreeTerms = "You must accept the terms to submit.";
    }
    if (idx === 9) {
      if (!isRequired(form.email)) e.email = "Contact email is required.";
      else if (!isValidEmail(form.email)) e.email = "Valid email required.";
      if (!isRequired(form.phone)) e.phone = "Phone number is required.";
      else if (!isValidPhone(form.phone)) e.phone = "Enter a valid phone number.";
      if (form.website && !/^https?:\/\/.+/i.test(form.website.trim())) e.website = "Enter a valid URL starting with http(s)://";
    }
    return e;
  };

  const validateStep = (idx: number): boolean => {
    const e = stepErrors(idx);
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const firstInvalidStep = (): number => {
    for (let i = 0; i < STEPS.length; i++) if (Object.keys(stepErrors(i)).length) return i;
    return -1;
  };

  const goTo = (idx: number) => {
    setStep(Math.max(0, Math.min(idx, STEPS.length - 1)));
    setErrors({});
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleStepClick = (i: number) => {
    if (i <= step) { goTo(i); return; }
    for (let s = step; s < i; s++) {
      if (!validateStep(s)) { setStep(s); return; }
    }
    goTo(i);
  };

  // ── Files ──
  const addPhotos = (files: FileList | File[]) => {
    setFileError(null);
    const incoming = Array.from(files);
    const accepted: { file: File; url: string }[] = [];
    for (const f of incoming) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) { setFileError("Photos must be JPG, PNG or WebP."); continue; }
      if (f.size > MAX_FILE_BYTES) { setFileError(`"${f.name}" is larger than 5MB.`); continue; }
      if (photos.length + accepted.length >= MAX_PHOTOS) { setFileError(`Maximum ${MAX_PHOTOS} photos.`); break; }
      accepted.push({ file: f, url: URL.createObjectURL(f) });
    }
    if (accepted.length) setPhotos((p) => [...p, ...accepted]);
  };

  const removePhoto = (idx: number) => {
    setPhotos((p) => { URL.revokeObjectURL(p[idx].url); return p.filter((_, i) => i !== idx); });
  };

  const pickAgreement = (f: File | undefined) => {
    setFileError(null);
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) { setFileError("Agreement document must be 5MB or smaller."); return; }
    setAgreementFile(f);
  };

  // ── Submit ──
  const handleSubmit = async () => {
    const bad = firstInvalidStep();
    if (bad !== -1) { setStep(bad); setErrors(stepErrors(bad)); window.scrollTo({ top: 0, behavior: "smooth" }); return; }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const mediaPaths: string[] = [];
      let agreementPath: string | undefined;

      const filesToUpload = [
        ...photos.map((p) => ({ kind: "photo" as const, file: p.file })),
        ...(agreementFile ? [{ kind: "agreement" as const, file: agreementFile }] : []),
      ];

      if (filesToUpload.length > 0) {
        const urlRes = await fetch(`${API}/provider-applications/upload-url`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            files: filesToUpload.map((f) => ({ kind: f.kind, name: f.file.name, type: f.file.type, size: f.file.size })),
          }),
        });
        const urlData = await urlRes.json();
        if (!urlRes.ok) { setSubmitError(urlData.error ?? "Could not prepare file upload."); return; }

        for (const u of urlData.uploads as { index: number; path: string; token: string }[]) {
          const target = filesToUpload[u.index];
          const { error } = await supabase.storage.from("provider-media").uploadToSignedUrl(u.path, u.token, target.file);
          if (error) { setSubmitError(`Upload failed for "${target.file.name}". Please try again.`); return; }
          if (target.kind === "photo") mediaPaths.push(u.path);
          else agreementPath = u.path;
        }
      }

      const res = await fetch(`${API}/provider-applications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, email: form.email.trim().toLowerCase(), phone: normalizePhone(form.phone), mediaPaths, agreementPath, turnstileToken }),
      });
      const data = await res.json();

      if (!res.ok) {
        turnstileRef.current?.reset(); // Turnstile tokens are single-use: the server may already have consumed it
        const detail = data.details ? Object.values(data.details).flat().join(" ") : "";
        setSubmitError(data.error === "Validation failed" && detail ? detail : data.error ?? "Something went wrong. Please try again.");
        return;
      }

      try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
      setReference(data.reference);
    } catch {
      setSubmitError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const clearDraft = () => {
    if (!window.confirm("Clear all entered data for this draft?")) return;
    try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
    photos.forEach((p) => URL.revokeObjectURL(p.url));
    setForm(INITIAL); setPhotos([]); setAgreementFile(null); setErrors({}); setFileError(null); setStep(0);
  };

  // ── Styles (same tokens as Apply.tsx) ──
  const inputClass = "w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all focus:border-[#1A3A6B]";
  const inputStyle = (hasError?: string) => ({ borderColor: hasError ? "#DC2626" : "#E8EAED", background: "white", color: "#0C1B33" });
  const labelClass = "block text-sm font-semibold mb-1.5";
  const labelColor = { color: "#374151" };
  const Err = ({ msg }: { msg?: string }) => (msg ? <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{msg}</p> : null);
  const Req = () => <span style={{ color: "#DC2626" }}> *</span>;

  const Chip = ({ label, checked, onClick }: { label: string; checked: boolean; onClick: () => void }) => (
    <button type="button" onClick={onClick}
      className="px-4 py-2 rounded-full border text-sm transition-all"
      style={{
        borderColor: checked ? "#1A3A6B" : "#E8EAED",
        background: checked ? "#EEF2FF" : "white",
        color: checked ? "#1A3A6B" : "#374151",
        fontWeight: checked ? 600 : 500,
      }}>
      {checked ? "✓ " : ""}{label}
    </button>
  );

  // ── Success view ──
  if (reference) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-6 py-20" style={{ background: "#F5F7FA" }}>
        <div className="max-w-lg text-center">
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6" style={{ background: "#16A34A15" }}>
            <CheckCircle2 size={32} style={{ color: "#16A34A" }} />
          </div>
          <h2 className="mb-3" style={{ color: "#0C1B33", fontSize: "1.75rem", fontWeight: 700 }}>Application received</h2>
          <p className="mb-2 text-base" style={{ color: "#6B7280" }}>
            Thanks — our partnerships team will review your details and reach out at <strong style={{ color: "#0C1B33" }}>{form.email}</strong>, usually within 2 business days.
          </p>
          <div className="inline-block mt-3 mb-8 px-5 py-2 rounded-full text-sm font-bold" style={{ background: "#EEF2FF", color: "#1A3A6B" }}>
            Reference: {reference}
          </div>
          <div>
            <button onClick={() => navigate("/")} className="px-6 py-2.5 rounded-lg text-sm font-semibold" style={{ background: "#0C1B33", color: "white" }}>
              Return to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isLast = step === STEPS.length - 1;

  return (
    <FormPageShell eyebrow="Provider Application" title="Partner Provider Application" subtitle="Applications are reviewed within 48 hours." steps={STEPS} step={step} onStepClick={handleStepClick}>

            {/* Step 1 */}
            {step === 0 && (
              <div className="space-y-4">
                <p className="text-sm mb-2" style={{ color: "#9CA3AF" }}>The registered legal entity name of your practice or lab</p>
                <div>
                  <label htmlFor="provider-legal-name" className={labelClass} style={labelColor}>Legal / registered name<Req /></label>
                  <input id="provider-legal-name" className={inputClass} style={inputStyle(errors.legalName)} value={form.legalName}
                    onChange={(e) => set("legalName", e.target.value)} placeholder="e.g. Riverside Dental Clinic LLC" />
                  <Err msg={errors.legalName} />
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="provider-trading-name" className={labelClass} style={labelColor}>Trading / display name (if different)</label>
                    <input id="provider-trading-name" className={inputClass} style={inputStyle()} value={form.tradingName}
                      onChange={(e) => set("tradingName", e.target.value)} placeholder="e.g. Riverside Smile Studio" />
                  </div>
                  <div>
                    <label htmlFor="provider-type" className={labelClass} style={labelColor}>Provider type<Req /></label>
                    <select id="provider-type" className={`${inputClass} appearance-none`} style={inputStyle(errors.providerType)} value={form.providerType}
                      onChange={(e) => set("providerType", e.target.value)}>
                      <option value="">Select type</option>
                      {PROVIDER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <Err msg={errors.providerType} />
                  </div>
                </div>
              </div>
            )}

            {/* Step 2 */}
            {step === 1 && (
              <div className="space-y-4">
                <p className="text-sm mb-2" style={{ color: "#9CA3AF" }}>Where patients and trainees will find you</p>
                <div>
                  <label htmlFor="provider-street" className={labelClass} style={labelColor}>Street address<Req /></label>
                  <input id="provider-street" className={inputClass} style={inputStyle(errors.street)} value={form.street}
                    onChange={(e) => set("street", e.target.value)} placeholder="Building, street, district" />
                  <Err msg={errors.street} />
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="provider-city" className={labelClass} style={labelColor}>City<Req /></label>
                    <input id="provider-city" className={inputClass} style={inputStyle(errors.city)} value={form.city} onChange={(e) => set("city", e.target.value)} />
                    <Err msg={errors.city} />
                  </div>
                  <div>
                    <label htmlFor="provider-country" className={labelClass} style={labelColor}>Country<Req /></label>
                    <CountryPicker
                      id="provider-country"
                      value={form.country}
                      onChange={(name, code) => {
                        // also swaps the dial code in the contact phone (step 10)
                        setForm((p) => ({ ...p, country: name, countryCode: code, phone: swapDialCode(p.phone, p.countryCode, code) }));
                        if (errors.country) setErrors((p) => ({ ...p, country: "" }));
                      }}
                      hasError={!!errors.country}
                    />
                    <Err msg={errors.country} />
                  </div>
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="provider-maps-link" className={labelClass} style={labelColor}>Google Maps link (optional)</label>
                    <input id="provider-maps-link" className={inputClass} style={inputStyle(errors.mapsLink)} value={form.mapsLink}
                      onChange={(e) => set("mapsLink", e.target.value)} placeholder="https://maps.google.com/..." />
                    <Err msg={errors.mapsLink} />
                  </div>
                  <div>
                    <label htmlFor="provider-branches" className={labelClass} style={labelColor}>Number of branch locations</label>
                    <input id="provider-branches" type="number" inputMode="numeric" step={1} min={1} max={999} className={inputClass} style={inputStyle(errors.branches)} value={form.branches}
                      onChange={(e) => set("branches", e.target.value)} />
                    <Err msg={errors.branches} />
                  </div>
                </div>
              </div>
            )}

            {/* Step 3 */}
            {step === 2 && (
              <div className="space-y-4">
                <p className="text-sm mb-2" style={{ color: "#9CA3AF" }}>Legal proof you're authorized to operate</p>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="provider-cr-number" className={labelClass} style={labelColor}>Commercial registration number<Req /></label>
                    <input id="provider-cr-number" className={inputClass} style={inputStyle(errors.crNumber)} value={form.crNumber}
                      onChange={(e) => set("crNumber", e.target.value)} placeholder="e.g. CR-0012345" />
                    <Err msg={errors.crNumber} />
                  </div>
                  <div>
                    <label htmlFor="provider-license" className={labelClass} style={labelColor}>Medical / health ministry license no.</label>
                    <input id="provider-license" className={inputClass} style={inputStyle()} value={form.licenseNumber}
                      onChange={(e) => set("licenseNumber", e.target.value)} placeholder="If applicable" />
                  </div>
                </div>
                <p className="text-xs" style={{ color: "#9CA3AF" }}>
                  During review, our team will request a scanned copy of your registration certificate.
                </p>
              </div>
            )}

            {/* Step 4 */}
            {step === 3 && (
              <div className="space-y-4">
                <p className="text-sm mb-2" style={{ color: "#9CA3AF" }}>Chairs available and room for trainees</p>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="provider-chairs" className={labelClass} style={labelColor}>Number of dental chairs<Req /></label>
                    <input id="provider-chairs" type="number" inputMode="numeric" step={1} min={1} max={999} className={inputClass} style={inputStyle(errors.chairs)} value={form.chairs}
                      onChange={(e) => set("chairs", e.target.value)} />
                    <Err msg={errors.chairs} />
                  </div>
                  <div>
                    <label htmlFor="provider-trainee-capacity" className={labelClass} style={labelColor}>Trainee capacity (seats)</label>
                    <input id="provider-trainee-capacity" type="number" inputMode="numeric" step={1} min={0} max={999} className={inputClass} style={inputStyle(errors.traineeCapacity)} value={form.traineeCapacity}
                      onChange={(e) => set("traineeCapacity", e.target.value)} placeholder="0 if not applicable" />
                    <Err msg={errors.traineeCapacity} />
                  </div>
                </div>
              </div>
            )}

            {/* Step 5 */}
            {step === 4 && (
              <div className="space-y-4">
                <p className="text-sm mb-2" style={{ color: "#9CA3AF" }}>Select every treatment area you offer</p>
                <div className="flex flex-wrap gap-2">
                  {SPECIALTIES.map((s) => (
                    <Chip key={s} label={s} checked={form.specialties.includes(s)} onClick={() => toggleIn("specialties", s)} />
                  ))}
                </div>
                <Err msg={errors.specialties} />
                <div>
                  <label htmlFor="provider-specialty-other" className={labelClass} style={labelColor}>Other specialities (free text)</label>
                  <input id="provider-specialty-other" className={inputClass} style={inputStyle()} value={form.specialtyOther}
                    onChange={(e) => set("specialtyOther", e.target.value)} placeholder="Separate with commas" />
                </div>
              </div>
            )}

            {/* Step 6 */}
            {step === 5 && (
              <div className="space-y-3">
                <p className="text-sm mb-2" style={{ color: "#9CA3AF" }}>How quickly you respond after a request is received</p>
                {QUOTE_OPTIONS.map((o) => (
                  <button key={o.value} type="button" onClick={() => set("quoteTime", o.value)}
                    className="w-full text-left px-4 py-3.5 rounded-xl border text-sm transition-all"
                    style={{
                      borderColor: form.quoteTime === o.value ? "#1A3A6B" : "#E8EAED",
                      background: form.quoteTime === o.value ? "#EEF2FF" : "white",
                      color: form.quoteTime === o.value ? "#1A3A6B" : "#374151",
                      fontWeight: form.quoteTime === o.value ? 600 : 400,
                    }}>
                    {form.quoteTime === o.value ? "✓ " : ""}{o.label}
                  </button>
                ))}
                <Err msg={errors.quoteTime} />
              </div>
            )}

            {/* Step 7 */}
            {step === 6 && (
              <div className="space-y-4">
                <p className="text-sm mb-2" style={{ color: "#9CA3AF" }}>Photos of your clinic, equipment and team build trust with dentists</p>
                <div
                  onClick={() => photoInput.current?.click()}
                  onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                  onDragLeave={(e) => { e.preventDefault(); setDragging(false); }}
                  onDrop={(e) => { e.preventDefault(); setDragging(false); addPhotos(e.dataTransfer.files); }}
                  className="rounded-xl p-8 text-center text-sm cursor-pointer transition-all"
                  style={{
                    border: `2px dashed ${dragging ? "#1A3A6B" : "#E8EAED"}`,
                    background: dragging ? "#EEF2FF" : "#F8F9FB",
                    color: "#6B7280",
                  }}>
                  <Camera size={22} className="mx-auto mb-2" style={{ color: "#9CA3AF" }} />
                  Click or drag photos here to upload (clinic, equipment, team)
                  <input ref={photoInput} type="file" aria-label="Upload clinic photos" accept="image/jpeg,image/png,image/webp" multiple style={{ display: "none" }}
                    onChange={(e) => { if (e.target.files) addPhotos(e.target.files); e.target.value = ""; }} />
                </div>
                {photos.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {photos.map((p, i) => (
                      <div key={p.url} className="relative rounded-lg overflow-hidden border" style={{ width: 72, height: 72, borderColor: "#E8EAED" }}>
                        <img src={p.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        <button type="button" onClick={() => removePhoto(i)} aria-label="Remove photo"
                          className="absolute top-1 right-1 w-4 h-4 rounded-full flex items-center justify-center"
                          style={{ background: "rgba(0,0,0,0.55)", color: "white" }}>
                          <X size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {fileError && <p className="text-xs" style={{ color: "#DC2626" }}>{fileError}</p>}
                <p className="text-xs" style={{ color: "#9CA3AF" }}>
                  Minimum 3 photos recommended · JPG/PNG/WebP · up to {MAX_PHOTOS} photos, 5MB each · {photos.length} selected. Photos are uploaded when you submit.
                </p>
              </div>
            )}

            {/* Step 8 */}
            {step === 7 && (
              <div className="space-y-4">
                <p className="text-sm mb-2" style={{ color: "#9CA3AF" }}>Certifications and quality standards you hold</p>
                <div className="flex flex-wrap gap-2">
                  {ACCREDITATIONS.map((a) => (
                    <Chip key={a.value} label={a.label} checked={form.accreditations.includes(a.value)} onClick={() => toggleIn("accreditations", a.value)} />
                  ))}
                </div>
                <div>
                  <label htmlFor="provider-accreditation-other" className={labelClass} style={labelColor}>Name the accreditation body / certificate number</label>
                  <input id="provider-accreditation-other" className={inputClass} style={inputStyle()} value={form.accreditationOther}
                    onChange={(e) => set("accreditationOther", e.target.value)} placeholder="e.g. EduQual Level 5 Diploma, Cert #12345" />
                </div>
              </div>
            )}

            {/* Step 9 */}
            {step === 8 && (
              <div className="space-y-4">
                <p className="text-sm mb-2" style={{ color: "#9CA3AF" }}>Terms for operating as a RIVER Dental partner provider</p>
                <div className="rounded-xl p-4 text-sm leading-relaxed" style={{ background: "#EEF2FF", border: "1px solid #C7D2FE", color: "#0C1B33" }}>
                  By joining the network you agree to:
                  <ul className="mt-2 space-y-1 pl-5" style={{ listStyle: "disc" }}>
                    <li>Respond to incoming requests within your selected quotation window.</li>
                    <li>Honor the pricing and treatment details quoted to the patient/dentist.</li>
                    <li>Keep your profile, capacity and specialities up to date.</li>
                    <li>Pay the platform's agreed referral / commission fee on completed cases.</li>
                    <li>Maintain valid licensing and accreditation documents on file.</li>
                  </ul>
                </div>
                <div className="rounded-xl p-4 text-sm leading-relaxed" style={{ background: "#F8F9FB", border: "1px solid #E8EAED", color: "#0C1B33" }}>
                  <strong>Commission &amp; pricing policy (fixed, non-negotiable):</strong>
                  <ul className="mt-2 space-y-1 pl-5" style={{ listStyle: "disc" }}>
                    <li>RIVER Dental takes a 20% cut of your fees on every case booked through the platform.</li>
                    <li>You must offer the same pricing to platform-referred patients as you would to anyone contacting you directly — no markup and no discount to bypass the commission.</li>
                    <li>Quoting different prices to a platform patient than to a direct patient, or redirecting a platform lead to pay you directly, is a violation of this agreement.</li>
                    <li><strong>Any confirmed violation results in permanent, irreversible removal from the platform.</strong></li>
                  </ul>
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="provider-contact-person" className={labelClass} style={labelColor}>Contract contact person</label>
                    <input id="provider-contact-person" className={inputClass} style={inputStyle()} value={form.contactPerson}
                      onChange={(e) => set("contactPerson", e.target.value)} placeholder="Full name" />
                  </div>
                  <div>
                    <label htmlFor="provider-contact-role" className={labelClass} style={labelColor}>Role / title</label>
                    <input id="provider-contact-role" className={inputClass} style={inputStyle()} value={form.contactRole}
                      onChange={(e) => set("contactRole", e.target.value)} placeholder="e.g. Practice Manager" />
                  </div>
                </div>
                <div>
                  <label className={labelClass} style={labelColor}>Attach signed agreement / terms document (optional)</label>
                  <div onClick={() => agreeInput.current?.click()}
                    className="rounded-xl p-5 text-center text-sm cursor-pointer"
                    style={{ border: "2px dashed #E8EAED", background: "#F8F9FB", color: "#6B7280" }}>
                    <Paperclip size={16} className="inline mr-1.5" style={{ color: "#9CA3AF" }} />
                    {agreementFile ? `Attached: ${agreementFile.name}` : "Click to attach the agreement document, or leave blank — our team will share one during review"}
                    <input ref={agreeInput} type="file" aria-label="Upload signed agreement" accept=".pdf,.doc,.docx,image/*" style={{ display: "none" }}
                      onChange={(e) => { pickAgreement(e.target.files?.[0]); e.target.value = ""; }} />
                  </div>
                  {agreementFile && (
                    <button type="button" onClick={() => setAgreementFile(null)} className="text-xs mt-1.5" style={{ color: "#9CA3AF" }}>Remove attachment</button>
                  )}
                  {fileError && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{fileError}</p>}
                </div>
                <label className="flex items-start gap-2.5 text-sm cursor-pointer" style={{ color: "#374151" }}>
                  <input type="checkbox" checked={form.agreeTerms} onChange={(e) => set("agreeTerms", e.target.checked)}
                    className="mt-1" style={{ accentColor: "#1A3A6B", width: 16, height: 16 }} />
                  <span>
                    I confirm the information above is accurate and I agree to RIVER Dental's partner terms &amp; conditions, including the 20% commission and pricing-parity policy above.<Req />
                  </span>
                </label>
                <Err msg={errors.agreeTerms} />
              </div>
            )}

            {/* Step 10 */}
            {step === 9 && (
              <div className="space-y-4">
                <p className="text-sm mb-2" style={{ color: "#9CA3AF" }}>Helps dentists reach the right person quickly</p>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="provider-email" className={labelClass} style={labelColor}>Contact email<Req /></label>
                    <input id="provider-email" type="email" className={inputClass} style={inputStyle(errors.email)} value={form.email} onChange={(e) => set("email", e.target.value)} />
                    <Err msg={errors.email} />
                  </div>
                  <div>
                    <label htmlFor="provider-phone" className={labelClass} style={labelColor}>Contact phone<Req /></label>
                    <input id="provider-phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={25} className={inputClass} style={inputStyle(errors.phone)} value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+1 555 000 0000" />
                    <Err msg={errors.phone} />
                  </div>
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="provider-website" className={labelClass} style={labelColor}>Website</label>
                    <input id="provider-website" className={inputClass} style={inputStyle(errors.website)} value={form.website} onChange={(e) => set("website", e.target.value)} placeholder="https://" />
                    <Err msg={errors.website} />
                  </div>
                  <div>
                    <label htmlFor="provider-hours" className={labelClass} style={labelColor}>Operating hours</label>
                    <input id="provider-hours" className={inputClass} style={inputStyle()} value={form.hours} onChange={(e) => set("hours", e.target.value)} placeholder="e.g. Sun–Thu, 9am–7pm" />
                  </div>
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="provider-languages" className={labelClass} style={labelColor}>Languages spoken</label>
                    <input id="provider-languages" className={inputClass} style={inputStyle()} value={form.languages} onChange={(e) => set("languages", e.target.value)} placeholder="e.g. Arabic, English, French" />
                  </div>
                  <div>
                    <label htmlFor="provider-years" className={labelClass} style={labelColor}>Years in operation</label>
                    <input id="provider-years" type="number" inputMode="numeric" step={1} min={0} max={200} className={inputClass} style={inputStyle()} value={form.yearsOperating} onChange={(e) => set("yearsOperating", e.target.value)} />
                  </div>
                </div>
                <div>
                  <label htmlFor="provider-notes" className={labelClass} style={labelColor}>Anything else dentists should know?</label>
                  <textarea id="provider-notes" className={inputClass} style={{ ...inputStyle(), resize: "none" }} rows={3} value={form.notes}
                    onChange={(e) => set("notes", e.target.value)} placeholder="Equipment highlights, lab turnaround, insurance partners, etc." />
                </div>
              </div>
            )}

            {isLast && (
              <div className="mt-5">
                <TurnstileField ref={turnstileRef} onToken={setTurnstileToken} />
                {needsVerification && <p className="mt-2" style={{ fontSize: 12, color: "#9CA3AF" }}>Please complete the verification check to submit.</p>}
              </div>
            )}

            {submitError && (
              <div className="mt-5 p-3 rounded-lg text-sm" style={{ background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" }}>
                {submitError}
              </div>
            )}

            {/* Navigation */}
            <div className="flex items-center justify-between mt-8 pt-6 border-t gap-3 flex-wrap" style={{ borderColor: "#F3F4F6" }}>
              <div className="flex flex-col items-start">
                <button type="button" onClick={clearDraft} className="text-xs" style={{ color: "#9CA3AF" }}>Clear draft</button>
                {draftNotice && <span role="status" className="text-xs mr-2" style={{ color: "#B45309" }}>{draftNotice}</span>}
                {savedAt && <span className="text-xs" style={{ color: "#9CA3AF" }}>Draft saved · {savedAt}</span>}
              </div>
              <div className="flex items-center gap-3">
                {step > 0 && (
                  <button type="button" onClick={() => goTo(step - 1)}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold border transition-all hover:bg-gray-50"
                    style={{ color: "#6B7280", borderColor: "#E8EAED" }}>
                    <ArrowLeft size={14} /> Back
                  </button>
                )}
                {!isLast ? (
                  <button type="button" onClick={() => { if (validateStep(step)) goTo(step + 1); }}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
                    style={{ background: "#1A3A5C", color: "white" }}>
                    Continue <ArrowRight size={14} />
                  </button>
                ) : (
                  <button type="button" onClick={handleSubmit} disabled={submitting || needsVerification}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
                    style={{ background: (submitting || needsVerification) ? "#9CA3AF" : "#16A34A", color: "white" }}>
                    {submitting ? "Submitting..." : "Submit Application"}
                    {!submitting && <CheckCircle2 size={14} />}
                  </button>
                )}
              </div>
            </div>
    </FormPageShell>
  );
}
