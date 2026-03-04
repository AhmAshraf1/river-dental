import { useNavigate } from "react-router";
import { CheckCircle2, ArrowRight, Star, Syringe, Clock, Shield, Award, TrendingUp } from "lucide-react";
import { PROGRAMS } from "../../data/mockData";

const BENEFITS = [
  { icon: Syringe, title: "Guaranteed Case Volume", desc: "Every program guarantees a written minimum number of supervised live cases — or a refund process begins. No vague promises." },
  { icon: Clock, title: "Immersive Format", desc: "Designed for busy practitioners. Maximize clinical exposure in a concentrated, structured 5-10 day program without sacrificing patient schedule." },
  { icon: Shield, title: "Accredited CE Credits", desc: "All programs earn CE credits recognized for licensure renewal. Full documentation included in your digital certificate pack." },
  { icon: Award, title: "Certified by Experts", desc: "Learn from instructors with advanced fellowship training, university appointments, and thousands of logged clinical cases." },
  { icon: TrendingUp, title: "Career-Changing Confidence", desc: "Expand into higher-revenue procedures. Dentists who complete implant programs report increasing case acceptance by 40% within 90 days." },
];

const EXPERIENCE_LEVELS = [
  {
    level: "Foundation",
    title: "Building Your Basic Experience",
    programs: ["Endodontics" , "Restorative" ," Pediatric ", "Extraction", "Digital Dentistry"],
    prereq: "General dentistry experience",
    color: "#0E7490",
  },
  {
    level: "Intermediate",
    title: "Dive Into New Specialities",
    programs: ["Implant Placement", "Biomimetic Dentistry","Periodontal Surgery"," GA & Sedation"],
    prereq: "Basic experience",
    color: "#C9A84C",
  },
  {
    level: "Advanced",
    title: "Full-Arch & Complex Rehabilitation",
    programs: ["Occlusion", "Smile Makeover"],
    // prereq: "Active implant placer",
    color: "#7C3AED",
  },
];

export default function ForDentists() {
  const navigate = useNavigate();

  return (
    <div>
      {/* Hero */}
      {/* <section className="py-24 px-6" style={{ background: "linear-gradient(135deg, #0C1B33 0%, #1A3A5C 100%)" }}> */}
      <section className="py-24 px-6" style={{ background: "#F5F7FA" }}>
      <div className="max-w-4xl mx-auto text-center">
          <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "#1A3A6B" }}>For Dentists</p>
          <h1 className="text-white mb-5" style={{ fontSize: "clamp(1.8rem, 4vw, 3rem)", fontWeight: 700, lineHeight: 1.2 , color:"#0A1628"}}>
            The Clinical Training Experience{" "}
            <span style={{ color: "#1A3A6B" }}>You've Been Looking For</span>
          </h1>
          <p className="text-base mb-8 max-w-2xl mx-auto leading-relaxed" style={{ color: "#0A1628" }}>
            Stop watching YouTube videos. Stop doing mannequin courses. River Dental places you chairside on real patients in accredited clinics — with expert instructors guiding every step.
          </p>
          <button
            onClick={() => navigate("/apply")}
            className="inline-flex items-center gap-2 px-8 py-3 rounded-lg font-semibold transition-all hover:opacity-90"
            style={{ background: "#1A3A6B", color: "white" }}
          >
            Apply for a Program <ArrowRight size={16} />
          </button>
        </div>
      </section>

      {/* Benefits */}
      <section className="py-20 px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#1A3A6B" }}>Why River Dental</p>
            <h2 style={{ color: "#0C1B33", fontSize: "1.75rem", fontWeight: 700 }}>Built for Practicing Dentists</h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {BENEFITS.map((b) => {
              const Icon = b.icon;
              return (
                <div key={b.title} className="p-6 rounded-2xl border" style={{ background: "#F8F9FB", borderColor: "#E8EAED" }}>
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4" style={{ background: "#EEF2FF" }}>
                    <Icon size={20} style={{ color: "#1A3A6B" }} />
                  </div>
                  <h3 className="mb-2 text-base" style={{ color: "#0C1B33", fontWeight: 700 }}>{b.title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: "#6B7280" }}>{b.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Experience Levels */}
      <section className="py-20 px-6" style={{ background: "#F5F7FA" }}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#1A3A6B" }}>Your Path</p>
            <h2 style={{ color: "#0C1B33", fontSize: "1.75rem", fontWeight: 700 }}>Programs for Every Experience Level</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {EXPERIENCE_LEVELS.map((e) => (
              <div key={e.level} className="bg-white rounded-2xl p-7 border" style={{ borderColor: "#E8EAED" }}>
                <span
                  className="inline-block text-xs px-3 py-1 rounded-full font-semibold mb-4"
                  style={{ background: `${e.color}15`, color: e.color }}
                >
                  {e.level}
                </span>
                <h3 className="mb-3 text-base" style={{ color: "#0C1B33", fontWeight: 700 }}>{e.title}</h3>
                <p className="text-xs mb-4" style={{ color: "#9CA3AF" }}>Prerequisite: {e.prereq}</p>
                <div className="space-y-2">
                  {e.programs.map((pr) => (
                    <div key={pr} className="flex items-center gap-2 text-sm" style={{ color: "#374151" }}>
                      <CheckCircle2 size={14} style={{ color: e.color }} />
                      {pr}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 px-6 bg-white">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#1A3A6B" }}>Process</p>
            <h2 style={{ color: "#0C1B33", fontSize: "1.75rem", fontWeight: 700 }}>From Application to Certificate in 6 Steps</h2>
          </div>
          <div className="space-y-4">
            {[
              { num: "01", title: "Submit Application", desc: "Complete our structured intake form. Tell us your experience, goals, and timeline." },
              { num: "02", title: "Application Review (48hrs)", desc: "Our clinical team reviews your request then reply with multiple proposals." },
              { num: "03", title: "Receive Approval + Booking Link", desc: "Upon approval on one proposal , you receive payment and deposit instructions." },
              { num: "04", title: "Access Your Dentist Portal", desc: "Log in to your private dashboard. Concierge checklist, materials, and program details go live." },
              { num: "05", title: "Attend Program", desc: "Arrive, complete your supervised cases, and receive real-time instructor feedback." },
              { num: "06", title: "Receive Certificate + Case Summary", desc: "Your CE certificate, case log, and completion report are issued within 72 hours of program end." },
            ].map((step, i) => (
              <div key={step.num} className="flex gap-5 items-start p-5 rounded-xl border" style={{ borderColor: "#E8EAED", background: "#F8F9FB" }}>
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0" style={{ background: "#1A3A6B", color: "white" }}>
                  {step.num}
                </div>
                <div>
                  <p className="font-semibold mb-1" style={{ color: "#0C1B33" }}>{step.title}</p>
                  <p className="text-sm" style={{ color: "#6B7280" }}>{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="text-center mt-10">
            <button
              onClick={() => navigate("/apply")}
              className="inline-flex items-center gap-2 px-8 py-3 rounded-lg font-semibold transition-all hover:opacity-90"
              style={{ background: "#1A3A6B", color: "white" }}
            >
              Start Application <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
