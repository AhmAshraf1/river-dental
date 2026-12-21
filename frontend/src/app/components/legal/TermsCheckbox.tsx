import { ReactNode } from "react";

interface Props {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  termsHref: "/terms/dentists" | "/terms/providers";
  error?: string;
  /** Extra statement shown before the agreement sentence. */
  children?: ReactNode;
}

const linkStyle = { color: "#1A3A6B", fontWeight: 600 };

/** Required "I agree" checkbox for the Dentist, DSO and Provider application forms. */
export default function TermsCheckbox({ id, checked, onChange, termsHref, error, children }: Props) {
  return (
    <div>
      <label htmlFor={id} className="flex items-start gap-2.5 text-sm leading-relaxed cursor-pointer rounded-xl border p-4"
        style={{ color: "#374151", borderColor: error ? "#DC2626" : "#E8EAED", background: "white" }}>
        <input id={id} type="checkbox" required checked={checked} onChange={(e) => onChange(e.target.checked)}
          aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
          className="mt-1 flex-shrink-0" style={{ accentColor: "#1A3A6B", width: 16, height: 16 }} />
        <span>
          {children}
          I have read and agree to the{" "}
          <a href={termsHref} target="_blank" rel="noopener" className="underline" style={linkStyle}>Terms and Conditions</a>
          {" "}and I have read the{" "}
          <a href="/privacy-policy" target="_blank" rel="noopener" className="underline" style={linkStyle}>Privacy Policy</a>.
          <span style={{ color: "#DC2626" }}> *</span>
        </span>
      </label>
      {error && <p id={`${id}-err`} role="alert" className="text-xs mt-1" style={{ color: "#DC2626" }}>{error}</p>}
    </div>
  );
}

export const TERMS_REQUIRED_MSG = "Please accept the Terms and Conditions to submit.";
