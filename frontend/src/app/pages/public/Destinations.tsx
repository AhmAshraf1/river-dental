import { Section } from "../../components/ui/Section";
import { FadeIn } from "../../components/ui/FadeIn";
import { Shield, Users } from "lucide-react";
// import React from "react";

// const Label = ({ children }: { children: React.ReactNode }) => (
//   <div style={{
//     display: "inline-flex", alignItems: "center",
//     padding: "5px 12px", borderRadius: 100,
//     background: "#EEF2FF", border: "1px solid #C7D2FE",
//     fontSize: 12, fontWeight: 600, color: "#1A3A6B", marginBottom: 16,
//   }}>{children}</div>
// );

export function Destinations() {
  const destinations = [
    { country: "Egypt", city: "Cairo", flag: "🇪🇬", focus: "High Volume Implantology", desc: "Our primary hub for volume. The regulatory framework allows for extensive patient treatment, making it ideal for foundational immersion weeks.", img: "https://images.unsplash.com/photo-1667765460178-db9eae077f00?q=80&w=800", programs: ["Implant Immersion", "Perio Certification"] },
    { country: "Morocco", city: "Marrakech", flag: "🇲🇦", focus: "Advanced Esthetics & Zygomatics", desc: "Home to some of the world's finest cosmetic dentists. Focuses on full-arch rehabilitation, zygomatic implants, and advanced bone grafting.", img: "https://images.unsplash.com/photo-1714268752727-2b93526ece94?q=80&w=800", programs: ["Full-Arch Rehabilitation", "Sinus Lift Intensive", "Implant Immersion"] },
    { country: "Turkey", city: "Istanbul", flag: "🇹🇷", focus: "Sinus Lift & Soft Tissue", desc: "A bridge between Europe and Asia. Our Istanbul facility is state-of-the-art and focuses on sinus lifts and soft tissue management.", img: "https://images.unsplash.com/photo-1682599655712-bd7d7dd45699?q=80&w=800", programs: ["Sinus Lift Intensive", "Soft Tissue Management"] },
    { country: "UAE", city: "Dubai", flag: "🇦🇪", focus: "Digital Dentistry & Planning", desc: "Our center of excellence for digital workflows. Learn exocad, photogrammetry, and 3D printing in a futuristic clinical setting.", img: "https://images.unsplash.com/photo-1689074016328-c5449fb50764?q=80&w=800", programs: ["Digital Workflow Mastery", "Custom Programs"] },
    { country: "Malaysia", city: "Kuala Lumpur", flag: "🇲🇾", focus: "Digital Dentistry & Planning", desc: "Our center of excellence for digital workflows. Learn exocad, photogrammetry, and 3D printing in a futuristic clinical setting.", img: "https://images.unsplash.com/photo-1596422846543-75c6fc197f07?q=80&w=800", programs: ["Digital Workflow Mastery", "Custom Programs"] },
  ];

  return (
    <div>
      <Section bg="white">
        <div style={{ display: "flex", flexDirection: "column", gap: 72 }}>
          {destinations.map((dest, idx) => (
            <FadeIn key={idx}>
              <div style={{
                display: "grid", gridTemplateColumns: "1fr 1fr", gap: 64, alignItems: "center",
                direction: idx % 2 !== 0 ? "rtl" : "ltr",
              }} className="grid-r2">
                <div style={{ direction: "ltr" }}>
                  <div style={{ borderRadius: 14, overflow: "hidden", boxShadow: "0 12px 40px rgba(0,0,0,0.1)", aspectRatio: "16/9", position: "relative" }}>
                    <img src={dest.img} alt={dest.country} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    <div style={{ position: "absolute", top: 14, left: 14, background: "white", borderRadius: 8, padding: "6px 14px", display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700, color: "#111827", boxShadow: "0 2px 8px rgba(0,0,0,0.1)" }}>
                      <span style={{ fontSize: 18 }}>{dest.flag}</span> {dest.city}
                    </div>
                  </div>
                </div>
                <div style={{ direction: "ltr" }}>
                  {/* Focus label */}
                  <div style={{
                    display: "inline-flex", alignItems: "center", padding: "5px 12px", borderRadius: 100,
                    background: "#EEF2FF", border: "1px solid #C7D2FE", fontSize: 12, fontWeight: 600, color: "#1A3A6B", marginBottom: 16,
                  }}>{dest.focus}</div>
                  <h2 style={{ marginBottom: 14 }}>{dest.country}</h2>
                  <p style={{ fontSize: 15, color: "#6B7280", lineHeight: 1.75, marginBottom: 24 }}>{dest.desc}</p>

                  {/* Programs offered */}
                  <div style={{ marginBottom: 24 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "#9CA3AF", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>Programs Available</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {dest.programs.map(p => (
                        <span key={p} style={{
                          fontSize: 12, padding: "5px 12px", borderRadius: 6,
                          background: "#EEF2FF", color: "#1A3A6B", fontWeight: 500,
                          border: "1px solid #C7D2FE",
                        }}>{p}</span>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", background: "#F9FAFB", borderRadius: 8, border: "1px solid #E5E7EB", fontSize: 13, color: "#374151" }}>
                      <Shield size={15} color="#1A3A6B" /> Regulated Facility
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", background: "#F9FAFB", borderRadius: 8, border: "1px solid #E5E7EB", fontSize: 13, color: "#374151" }}>
                      <Users size={15} color="#1A3A6B" /> University Affiliated
                    </div>
                  </div>
                </div>
              </div>
            </FadeIn>
          ))}
        </div>
      </Section>
    </div>
  );
}

export default Destinations;