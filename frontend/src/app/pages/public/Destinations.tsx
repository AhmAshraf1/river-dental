import { Section } from "../../components/ui/Section";
import { FadeIn } from "../../components/ui/FadeIn";

export const destinations = [
  { country: "Egypt", city: "Cairo", flag: "🇪🇬", focus: "High Volume Implantology", desc: "Our primary clinical training hub offering comprehensive dental education for both individual dentists and groups. Access to the latest facilities and expert supervision from leading dental specialists. ADA CE Certification - All programs accredited. Our Primary Hub - Dedicated clinical infrastructure. All Specialities Available - Complete clinical program portfolio. Flexible Options - Individual or group training at your convenience.", img: "https://images.unsplash.com/photo-1667765460178-db9eae077f00?q=80&w=800", programs: ["Implant Immersion", "Perio Certification"] },
  { country: "Brazil", city: "Rio de Janeiro", flag: "🇧🇷", focus: "Advanced Esthetics & Zygomatics", desc: "Access to vibrant clinical community with state-of-the-art training infrastructure and renowned specialists.", img: "https://images.unsplash.com/photo-1700677866571-43199bcbc593?q=80&w=1930&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D", programs: ["Full-Arch Rehabilitation", "Sinus Lift Intensive", "Implant Immersion"] },
  { country: "Turkey", city: "Istanbul", flag: "🇹🇷", focus: "Sinus Lift & Soft Tissue", desc: "Strategic location bridging continents with modern clinical facilities and expert instructor support.", img: "https://images.unsplash.com/photo-1682599655712-bd7d7dd45699?q=80&w=800", programs: ["Sinus Lift Intensive", "Soft Tissue Management"] },
  { country: "UAE", city: "Dubai", flag: "🇦🇪", focus: "Digital Dentistry & Planning", desc: "Premium training destination featuring world-class infrastructure and internationally recognized clinical specialists.", img: "https://images.unsplash.com/photo-1689074016328-c5449fb50764?q=80&w=800", programs: ["Digital Workflow Mastery", "Custom Programs"] },
  { country: "Malaysia", city: "Kuala Lumpur", flag: "🇲🇾", focus: "Digital Dentistry & Planning", desc: "Cutting-edge clinical facilities with multicultural learning environment and experienced dental professionals.", img: "https://images.unsplash.com/photo-1596422846543-75c6fc197f07?q=80&w=800", programs: ["Digital Workflow Mastery", "Custom Programs"] },
];

export function Destinations() {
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
                    <div style={{ position: "absolute", top: 14, left: 14, background: "white", borderRadius: 8, padding: "6px 14px", display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700, color: "#111827", boxShadow: "0 2px 8px rgb(0,0,0,0.1)" }}>
                      <span style={{ fontSize: 18 }}>{dest.flag}</span> {dest.city}
                    </div>
                  </div>
                </div>
                <div style={{ direction: "ltr" }}>
                  {/* Focus label */}
                  {/* <div style={{
                    display: "inline-flex", alignItems: "center", padding: "5px 12px", borderRadius: 100,
                    background: "#EEF2FF", border: "1px solid #C7D2FE", fontSize: 12, fontWeight: 600, color: "#1A3A6B", marginBottom: 16,
                  }}>{dest.focus}</div> */}
                  <h2 style={{ marginBottom: 14 }}>{dest.country}</h2>
                  <p style={{ fontSize: 15, color: "#6B7280", lineHeight: 1.75, marginBottom: 24 }}>{dest.desc}</p>

                  {/* Programs offered */}
                  {/* <div style={{ marginBottom: 24 }}>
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
                  </div> */}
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