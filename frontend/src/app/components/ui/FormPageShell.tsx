import { ReactNode } from "react";

interface Props {
  eyebrow: string;
  title: string;
  subtitle: string;
  steps: string[];
  step: number;
  onStepClick?: (index: number) => void;
  /** Heading inside the card; defaults to the current step name. */
  cardTitle?: string;
  children: ReactNode;
}

/**
 * Common layout for the Dentist, DSO and Provider application pages:
 * hero band, step tracker (no scrollbar) and a white card for the form.
 */
export default function FormPageShell({
  eyebrow, title, subtitle, steps, step, onStepClick, cardTitle, children,
}: Props) {
  return (
    <div style={{ background: "#F5F7FA" }}>
      {/* Header */}
      <section className="py-16 px-6" style={{ background: "#F5F7FA" }}>
        <div className="max-w-2xl mx-auto text-center">
          <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#1A3A5C" }}>{eyebrow}</p>
          <h1 className="mb-2" style={{ fontSize: "2rem", fontWeight: 700, color: "black" }}>{title}</h1>
          <p className="text-sm" style={{ color: "black" }}>{subtitle}</p>
        </div>
      </section>

      {/* Step tracker */}
      <div className="bg-white border-b px-6 py-4" style={{ borderColor: "#E8EAED" }}>
        <div className="max-w-6xl mx-auto overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex items-start min-w-max mx-auto justify-center">
            {steps.map((s, i) => (
              <div key={s} className="flex items-start">
                <button type="button" onClick={() => onStepClick?.(i)} className="flex flex-col items-center gap-1.5" style={{ minWidth: 64 }}>
                  <span className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold"
                    style={{
                      background: i < step ? "#16A34A" : i === step ? "#0C1B33" : "#E8EAED",
                      color: i <= step ? "white" : "#9CA3AF",
                    }}>
                    {i < step ? "✓" : i + 1}
                  </span>
                  <span className="text-xs hidden md:block text-center leading-tight"
                    style={{ maxWidth: 78, color: i === step ? "#0C1B33" : "#9CA3AF", fontWeight: i === step ? 600 : 400 }}>
                    {s}
                  </span>
                </button>
                {i < steps.length - 1 && (
                  <div className="h-0.5 mt-3.5" style={{ width: 20, background: i < step ? "#16A34A" : "#E8EAED" }} />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Form card */}
      <div className="py-12 px-6">
        <div className="max-w-2xl mx-auto">
          <div className="bg-white rounded-2xl border p-8" style={{ borderColor: "#E8EAED" }}>
            <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>{cardTitle ?? steps[step]}</h2>
            <p className="text-sm mb-6" style={{ color: "#9CA3AF" }}>Step {step + 1} of {steps.length}</p>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
