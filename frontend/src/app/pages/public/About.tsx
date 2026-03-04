import { Section } from "../../components/ui/Section";
import { FadeIn } from "../../components/ui/FadeIn";
import { Link } from "react-router";

const Label = ({ children }: { children: React.ReactNode }) => (
  <div style={{
    display: "inline-flex", alignItems: "center",
    padding: "5px 12px", borderRadius: 100,
    background: "#EEF2FF", border: "1px solid #C7D2FE",
    fontSize: 12, fontWeight: 600, color: "#1A3A6B", marginBottom: 16,
  }}>{children}</div>
);

export function About() {
  return (
    <div>
      {/* <div style={{ background: "white", borderBottom: "1px solid #C7D2FE", padding: "72px 24px 56px" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <Label>About Us</Label>
          <h1 style={{ maxWidth: 560, marginBottom: 16 }}>Institutional authority<br />in global clinical education.</h1>
          <p style={{ fontSize: 17, color: "#6B7280", maxWidth: 520, lineHeight: 1.7 }}>
            We are not a booking agent. We are the educators, the insurers, and the guarantors of your clinical experience.
          </p>
        </div>
      </div> */}

      <Section bg="white">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 80, maxWidth: 1100, margin: "0 auto", alignItems: "start" }} className="grid-r2">
          <FadeIn>
            <Label>Who We Are</Label>
            <h2 style={{ marginBottom: 20, fontSize: "clamp(1.5rem, 2.5vw, 2rem)" }}>A Principal-Led Education Provider</h2>
            <p style={{ fontSize: 15, color: "#6B7280", lineHeight: 1.8, marginBottom: 20 }}>
              RIVER Dental is a Egypt-based principal education provider, not a travel agency or marketplace. We were founded by surgeons who identified a critical gap in dental education: the "volume void." Most dentists can learn the theory in a weekend, but it takes years of private practice to see enough cases to become truly competent.
            </p>
            <p style={{ fontSize: 15, color: "#6B7280", lineHeight: 1.8, marginBottom: 36 }}>
              We exist to compress that timeline. By partnering with university hospitals and large-scale public clinics globally, we provide ethical, supervised environments where dentists acquire skills rapidly while providing high-quality care to underserved populations.
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 36 }}>
              {[
                { title: "Governance Model", desc: "All programs run on strict clinical governance protocols derived from UK NHS standards. Every patient screened, every procedure supervised." },
                { title: "Ethical Framework", desc: "Patient welfare is paramount. Trainees are only permitted procedures commensurate with their skill level as assessed by our faculty." },
              ].map(item => (
                <div key={item.title} style={{ background: "#F9FAFB", padding: 24, borderRadius: 12, border: "1px solid #E5E7EB" }}>
                  <h4 style={{ marginBottom: 8, fontSize: 14 }}>{item.title}</h4>
                  <p style={{ fontSize: 13, color: "#6B7280", lineHeight: 1.65 }}>{item.desc}</p>
                </div>
              ))}
            </div>

            <Link to="/apply" style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              padding: "13px 24px", borderRadius: 8, background: "#1A3A6B",
              color: "white", fontSize: 15, fontWeight: 600,
            }}>Get In Touch →</Link>
          </FadeIn>

          <FadeIn delay={0.15}>
            {/* Stats card */}
            <div style={{ background: "#1A3A6B", borderRadius: 16, padding: 36, marginBottom: 20 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#EEF2FF", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 24 }}>By the numbers</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
                {[
                  { value: "200+", label: "Dentists Trained" },
                  { value: "5", label: "Global Destinations" },
                  { value: "40", label: "Max CE Credits" },
                  { value: "98%", label: "Satisfaction Rate" },
                ].map(s => (
                  <div key={s.label}>
                    <div style={{ fontSize: 36, fontWeight: 900, color: "white", letterSpacing: "-0.04em" }}>{s.value}</div>
                    <div style={{ fontSize: 13, color: "white", marginTop: 4 }}>{s.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Team values */}
            {[
              { emoji: "🔬", title: "Evidence-Based Programs", desc: "Every curriculum is built on measurable clinical outcomes, not marketing claims." },
              { emoji: "🤝", title: "Principal Accountability", desc: "You contract directly with a UK legal entity. Full transparency on pricing, outcomes, and governance." },
              { emoji: "🛡", title: "Patient-First Ethics", desc: "Our clinical ethics board reviews every program location and patient selection protocol." },
            ].map(item => (
              <div key={item.title} style={{ display: "flex", gap: 14, marginBottom: 20 }}>
                <div style={{ fontSize: 22, flexShrink: 0, width: 44, height: 44, background: "#EEF2FF", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center" }}>{item.emoji}</div>
                <div>
                  <h4 style={{ marginBottom: 4, fontSize: 14 }}>{item.title}</h4>
                  <p style={{ fontSize: 13, color: "#6B7280", lineHeight: 1.6 }}>{item.desc}</p>
                </div>
              </div>
            ))}
          </FadeIn>
        </div>
      </Section>
    </div>
  );
}
export default About;