import { useNavigate } from "react-router";
import { ArrowRight, MapPin, Building2, CheckCircle2 } from "lucide-react";
import { DESTINATIONS } from "../../data/mockData";
import { ImageWithFallback } from "../../components/figma/ImageWithFallback";

export default function Destinations() {
  const navigate = useNavigate();

  return (
    <div>
      {/* Hero */}
      <section className="py-20 px-6" style={{ background: "linear-gradient(135deg, #0C1B33 0%, #1A3A5C 100%)" }}>
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "#C9A84C" }}>Destinations</p>
          <h1 className="text-white mb-4" style={{ fontSize: "clamp(1.8rem, 4vw, 2.75rem)", fontWeight: 700 }}>
            World-Class Facilities. Premier Locations.
          </h1>
          <p className="text-base max-w-xl mx-auto" style={{ color: "rgba(255,255,255,0.7)" }}>
            Our clinical partner facilities are hand-selected for accreditation standards, case volume, equipment quality, and concierge-grade access.
          </p>
        </div>
      </section>

      {/* Destination Cards */}
      <section className="py-16 px-6" style={{ background: "#F5F7FA" }}>
        <div className="max-w-6xl mx-auto space-y-8">
          {DESTINATIONS.map((d, i) => (
            <div
              key={d.id}
              className="bg-white rounded-2xl border overflow-hidden"
              style={{ borderColor: "#E8EAED" }}
            >
              <div className={`flex flex-col ${i % 2 === 0 ? "md:flex-row" : "md:flex-row-reverse"}`}>
                {/* Image */}
                <div className="md:w-2/5 h-56 md:h-auto relative overflow-hidden flex-shrink-0">
                  <ImageWithFallback
                    src={d.image}
                    alt={d.city}
                    className="w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0"
                    style={{ background: "linear-gradient(to bottom, transparent 50%, rgba(12,27,51,0.6))" }}
                  />
                  <div className="absolute bottom-4 left-4">
                    <p className="text-3xl">{d.flag}</p>
                  </div>
                </div>

                {/* Content */}
                <div className="flex-1 p-8">
                  <div className="flex items-start justify-between mb-1">
                    <div>
                      <h2 className="mb-0.5" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.4rem" }}>
                        {d.city}, {d.country}
                      </h2>
                      <p className="text-sm italic" style={{ color: "#C9A84C" }}>{d.tagline}</p>
                    </div>
                    <div className="flex gap-3">
                      <div className="text-center">
                        <p className="font-bold text-lg" style={{ color: "#0C1B33" }}>{d.clinics}</p>
                        <p className="text-xs" style={{ color: "#9CA3AF" }}>Clinic{d.clinics > 1 ? "s" : ""}</p>
                      </div>
                      <div className="text-center">
                        <p className="font-bold text-lg" style={{ color: "#0C1B33" }}>{d.programs}</p>
                        <p className="text-xs" style={{ color: "#9CA3AF" }}>Program{d.programs > 1 ? "s" : ""}</p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 grid sm:grid-cols-2 gap-2">
                    {d.highlights.map((h) => (
                      <div key={h} className="flex items-start gap-2 text-sm" style={{ color: "#374151" }}>
                        <CheckCircle2 size={14} className="mt-0.5 flex-shrink-0" style={{ color: "#C9A84C" }} />
                        {h}
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 flex gap-3">
                    <button
                      onClick={() => navigate("/programs")}
                      className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-semibold transition-all hover:opacity-90"
                      style={{ background: "#0C1B33", color: "white" }}
                    >
                      <Building2 size={14} /> View Programs
                    </button>
                    <button
                      onClick={() => navigate("/apply")}
                      className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg font-semibold transition-all hover:opacity-90"
                      style={{ background: "#C9A84C", color: "#0C1B33" }}
                    >
                      Apply Now <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Standards section */}
      <section className="py-16 px-6 bg-white">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#C9A84C" }}>Our Standards</p>
          <h2 className="mb-6" style={{ color: "#0C1B33", fontSize: "1.75rem", fontWeight: 700 }}>
            How We Select Clinical Partners
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { icon: "🏥", title: "Accreditation", desc: "Every partner clinic must hold national or international accreditation. No exceptions." },
              { icon: "🦷", title: "Case Volume", desc: "We verify patient volume data. Partners must sustain enough cases to meet our program minimums." },
              { icon: "🔬", title: "Equipment Standards", desc: "Cone beam CT, digital planning, and fully equipped surgical suites are required." },
            ].map((s) => (
              <div key={s.title} className="p-6 rounded-2xl border" style={{ background: "#F8F9FB", borderColor: "#E8EAED" }}>
                <p className="text-3xl mb-3">{s.icon}</p>
                <p className="font-bold mb-2" style={{ color: "#0C1B33" }}>{s.title}</p>
                <p className="text-sm" style={{ color: "#6B7280" }}>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
