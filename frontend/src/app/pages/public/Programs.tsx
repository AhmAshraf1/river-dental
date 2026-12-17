import { useState } from "react";
import { useNavigate } from "react-router";
import { ArrowRight, MapPin, Clock, Award, Users, ChevronDown, ChevronUp } from "lucide-react";
import { usePrograms } from "../../../hooks/usePrograms";

export default function Programs() {
  const navigate = useNavigate();
  const { programs: PROGRAMS, loading: programsLoading } = usePrograms();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [filterLevel, setFilterLevel] = useState("All");

  const levels = ["All", "All Levels", "Intermediate", "Advanced"];
  const filtered = filterLevel === "All" ? PROGRAMS : PROGRAMS.filter((p) => p.level === filterLevel);

  return (
    <div>
      {/* Hero */}
      <section className="py-20 px-6" style={{ background: "linear-gradient(135deg, #0C1B33 0%, #1A3A5C 100%)" }}>
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "#C9A84C" }}>Programs</p>
          <h1 className="text-white mb-4" style={{ fontSize: "clamp(1.8rem, 4vw, 2.75rem)", fontWeight: 700 }}>
            Clinical Training Programs
          </h1>
          <p className="text-base" style={{ color: "rgba(255,255,255,0.7)" }}>
            Every program is structured around real patient cases, expert instructors, and verifiable CE certification.
          </p>
        </div>
      </section>

      {/* Filters */}
      <section className="py-8 px-6 bg-white border-b" style={{ borderColor: "#E8EAED" }}>
        <div className="max-w-6xl mx-auto flex items-center gap-3 flex-wrap">
          <span className="text-sm font-semibold" style={{ color: "#0C1B33" }}>Filter by level:</span>
          {levels.map((l) => (
            <button
              key={l}
              onClick={() => setFilterLevel(l)}
              className="text-sm px-4 py-1.5 rounded-full transition-all font-medium"
              style={{
                background: filterLevel === l ? "#0C1B33" : "#F3F4F6",
                color: filterLevel === l ? "white" : "#6B7280",
              }}
            >
              {l}
            </button>
          ))}
          <span className="ml-auto text-sm" style={{ color: "#9CA3AF" }}>{filtered.length} programs</span>
        </div>
      </section>

      {/* Programs List */}
      <section className="py-16 px-6" style={{ background: "#F5F7FA" }}>
        <div className="max-w-6xl mx-auto space-y-5">
          {programsLoading && <p className="text-center text-sm" style={{ color: "#9CA3AF" }}>Loading programs…</p>}
          {!programsLoading && filtered.length === 0 && (
            <p className="text-center text-sm" style={{ color: "#9CA3AF" }}>No programs available right now. Please check back soon.</p>
          )}
          {filtered.map((p) => {
            const isExp = expanded === p.id;
            return (
              <div key={p.id} className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
                <div className="p-6">
                  <div className="flex flex-col md:flex-row md:items-start gap-4">
                    {/* Left */}
                    <div className="flex-1">
                      <div className="flex items-start gap-3 mb-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <h2 className="text-base" style={{ color: "#0C1B33", fontWeight: 700 }}>{p.title}</h2>
                            {p.badge && (
                              <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: "#C9A84C20", color: "#C9A84C" }}>
                                {p.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-sm" style={{ color: "#9CA3AF" }}>{p.subtitle}</p>
                        </div>
                      </div>
                      <p className="text-sm leading-relaxed mt-2 mb-4" style={{ color: "#6B7280" }}>{p.description}</p>
                      <div className="flex flex-wrap gap-3">
                        {[
                          { icon: MapPin, val: p.destination },
                          { icon: Clock, val: p.duration },
                          { icon: Award, val: `${p.level}` },
                          { icon: Users, val: `Min. ${p.caseMinimum} cases` },
                        ].map((tag) => {
                          const Icon = tag.icon;
                          return (
                            <div key={tag.val} className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full" style={{ background: "#F3F4F6", color: "#6B7280" }}>
                              <Icon size={11} />
                              {tag.val}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Right */}
                    <div className="md:text-right md:min-w-[160px]">
                      <p className="text-2xl font-bold" style={{ color: "#0C1B33" }}>${p.price.toLocaleString()}</p>
                      <p className="text-xs mb-2" style={{ color: "#9CA3AF" }}>USD per seat</p>
                      <p className="text-xs mb-4" style={{ color: "#6B7280" }}>{p.nextDate}</p>
                      <button
                        onClick={() => navigate("/apply")}
                        className="w-full md:w-auto px-5 py-2 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
                        style={{ background: "#C9A84C", color: "#0C1B33" }}
                      >
                        Apply Now
                      </button>
                    </div>
                  </div>

                  {/* Expand Toggle */}
                  <button
                    type="button"
                    aria-expanded={isExp}
                    onClick={() => setExpanded(isExp ? null : p.id)}
                    className="flex items-center gap-1.5 mt-4 text-xs font-semibold"
                    style={{ color: "#0C1B33" }}
                  >
                    {isExp ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    {isExp ? "Hide details" : "Show program details"}
                  </button>
                </div>

                {/* Expanded */}
                {isExp && (
                  <div className="px-6 pb-6 border-t pt-5" style={{ borderColor: "#F3F4F6", background: "#F8F9FB" }}>
                    <div className="grid md:grid-cols-2 gap-6">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Program Includes</p>
                        <ul className="space-y-2">
                          {p.includes.map((inc) => (
                            <li key={inc} className="flex items-start gap-2 text-sm" style={{ color: "#374151" }}>
                              <span style={{ color: "#C9A84C" }}>✓</span>
                              {inc}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Lead Instructor</p>
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: "#0C1B33", color: "#C9A84C" }}>
                            {p.instructor.split(" ").slice(1, 3).map((n) => n[0]).join("")}
                          </div>
                          <div>
                            <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>{p.instructor}</p>
                            <p className="text-xs" style={{ color: "#9CA3AF" }}>{p.destination}</p>
                          </div>
                        </div>
                        <div className="mt-4 p-3 rounded-xl text-xs" style={{ background: "#0C1B3308", color: "#6B7280" }}>
                          <strong style={{ color: "#0C1B33" }}>Next date:</strong> {p.nextDate}<br />
                          <strong style={{ color: "#0C1B33" }}>Deposit:</strong> 25% to reserve seat<br />
                          <strong style={{ color: "#0C1B33" }}>Balance due:</strong> 30 days before program
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 px-6" style={{ background: "#0C1B33" }}>
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-white mb-3" style={{ fontSize: "1.75rem", fontWeight: 700 }}>Not Sure Which Program is Right for You?</h2>
          <p className="mb-6 text-sm" style={{ color: "rgba(255,255,255,0.6)" }}>Complete our application and our clinical team will recommend the best match.</p>
          <button
            onClick={() => navigate("/apply")}
            className="inline-flex items-center gap-2 px-8 py-3 rounded-lg font-semibold transition-all hover:opacity-90"
            style={{ background: "#C9A84C", color: "#0C1B33" }}
          >
            Start Application <ArrowRight size={16} />
          </button>
        </div>
      </section>
    </div>
  );
}
