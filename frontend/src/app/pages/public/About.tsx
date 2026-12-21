import { Section } from "../../components/ui/Section";
import { FadeIn } from "../../components/ui/FadeIn";
import { useState } from "react";                                          // ✅ added
import { Link, useNavigate} from "react-router";
import { ArrowRight} from "lucide-react";
import ContactFormModal from "./Contact";

const Label = ({ children }: { children: React.ReactNode }) => (
  <div style={{
    display: "inline-flex", alignItems: "center",
    padding: "5px 12px", borderRadius: 100,
    background: "#EEF2FF", border: "1px solid #C7D2FE",
    fontSize: 12, fontWeight: 600, color: "#1A3A6B", marginBottom: 16,
  }}>{children}</div>
);

export function About() {
  const navigate = useNavigate();
  const [showModal, setShowModal] = useState(false);

  return (
    <div>
    {showModal && <ContactFormModal onClose={() => setShowModal(false)} />}

      <Section bg="white">
        <div className="flex-wrap gap-3 mb-10">
          <FadeIn>
            <Label>Who We Are</Label>
            <h2 style={{ marginBottom: 20, fontSize: "clamp(1.5rem, 2.5vw, 2rem)" }}>
              Trusted Clinical Education Provider
            </h2>
            <p style={{ fontSize: 15, color: "#6B7280", lineHeight: 1.8, marginBottom: 20 }}>
              Founded by dental surgeons, River Dental Training addresses a critical gap in modern dental education: the clinical volume void. While theory can be learned in short courses, true clinical proficiency requires exposure to high numbers of real patient cases—something many dentists take years to achieve in private practice.
            </p>
            <p style={{ fontSize: 15, color: "#6B7280", lineHeight: 1.8, marginBottom: 36 }}>
              We exist to compress that learning curve through customized clinical training programs delivered at our hubs in Cairo, Istanbul, São Paulo, Kuala Lumpur, and virtually worldwide.
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 36 }}>
              {[
                { title: "Our Mission", desc: "To compress the clinical learning curve by offering hands-on, specialist-supervised training programs that enable dentists worldwide to gain real procedural experience and clinical mastery at their convenience." },
                { title: "Our Vision", desc: "A world where dentists and DSOs can design customized clinical training programs tailored to their educational goals, with the guarantee of achieving genuine clinical competence through real patient exposure." },
              ].map(item => (
                <div key={item.title} style={{ background: "#F9FAFB", padding: 24, borderRadius: 12, border: "1px solid #E5E7EB" }}>
                  <h4 style={{ marginBottom: 8, fontSize: 14 }}>{item.title}</h4>
                  <p style={{ fontSize: 13, color: "#6B7280", lineHeight: 1.65 }}>{item.desc}</p>
                </div>
              ))}
            </div>
          </FadeIn>

          <FadeIn delay={0.15}>
            {/* Value cards */}
            {[
              { emoji: "🎓", title: "ADA Certified", desc: "All programs are ADA certified, ensuring the highest standard of continuing education recognized across the profession." },
              { emoji: "✅", title: "100% Satisfaction Guaranteed", desc: "Every agreed clinical case is completed. We stand behind our programs with a full satisfaction guarantee." },
              { emoji: "🤝", title: "One-on-One Mentoring", desc: "Every trainee works directly with a specialist mentor—no large groups, no shared supervision." },
              { emoji: "🔬", title: "Evidence-Based Programs", desc: "Every curriculum is built on measurable clinical outcomes and real patient exposure, not marketing claims." },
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
                  onClick={() => setShowModal(true)}
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl font-semibold border transition-all hover:bg-gray-50 active:scale-95"
                  style={{ color: "#374151", borderColor: "#D1D5DB", fontSize: "0.95rem" }}
                >
                  Contact Us
                </button>
              </div>
        </div>
      </Section>
    </div>
  );
}

export default About;