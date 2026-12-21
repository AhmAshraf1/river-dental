import { KeyboardEvent, useRef, useState } from "react";
import { Link } from "react-router";
import { Pause, Play } from "lucide-react";

// Photos: Unsplash (free licence), stored in /public/how-it-works.
const TABS = [
  {
    id: "dentists",
    label: "For dentists",
    startHref: "/apply",
    cards: [
      { title: "Post your training needs" },
      { title: "Get proposals", img: "/how-it-works/dentist-proposals.webp", alt: "Phone showing training proposals from providers" },
      { title: "Pay securely when you book", img: "/how-it-works/dentist-clinic.webp", alt: "Young dentist talking with a patient in a modern dental clinic" },
    ],
  },
  {
    id: "providers",
    label: "For providers",
    startHref: "/provider-apply",
    cards: [
      { title: "Get requests" },
      { title: "Post your proposals", img: "/how-it-works/provider-proposal.webp", alt: "Phone showing the form to send a training proposal" },
      { title: "You get paid after training is complete", img: "/how-it-works/provider-paid.webp", alt: "Smiling clinician at his desk with a laptop" },
    ],
  },
] as const;

const CSS = `
@keyframes rdt-flow { from { background-position: 0% 50%; } to { background-position: 100% 50%; } }
.rdt-flow { background: linear-gradient(115deg, #DCEBFA 0%, #9CCBEF 22%, #E9F3FC 45%, #B9D4F3 68%, #DCEBFA 100%); background-size: 260% 260%; animation: rdt-flow 9s ease-in-out infinite alternate; }
@media (prefers-reduced-motion: reduce) { .rdt-flow { animation: none; } .rdt-pause { display: none; } }
`;

/** Homepage "How it works": three picture cards with a dentists / providers switch. */
export default function HowItWorksTabs() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const tab = TABS[active];

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = active === 0 ? 1 : 0;
    setActive(next);
    refs.current[next]?.focus();
  };

  return (
    <section className="py-20 px-6" style={{ background: "white" }}>
      <style>{CSS}</style>
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 mb-10">
          <h2 style={{ color: "#0A1628", fontSize: "clamp(1.7rem,3.5vw,2.4rem)", fontWeight: 700, letterSpacing: "-0.03em" }}>How it works</h2>
          <div role="tablist" aria-label="How it works" onKeyDown={onKeyDown} className="flex p-1 rounded-full w-full sm:w-auto" style={{ background: "#EEF1F6" }}>
            {TABS.map((t, i) => (
              <button key={t.id} ref={(el) => { refs.current[i] = el; }} type="button" role="tab" id={`hiw-tab-${t.id}`}
                aria-selected={i === active} aria-controls="hiw-panel" tabIndex={i === active ? 0 : -1} onClick={() => setActive(i)}
                className="flex-1 sm:flex-none sm:w-44 py-2.5 rounded-full text-sm transition-colors"
                style={{ background: i === active ? "white" : "transparent", color: "#0A1628", fontWeight: i === active ? 700 : 500 }}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div role="tabpanel" id="hiw-panel" aria-labelledby={`hiw-tab-${tab.id}`} className="grid md:grid-cols-3 gap-x-8 gap-y-10">
          {tab.cards.map((c) => (
            <div key={c.title}>
              <div className="relative overflow-hidden rounded-2xl" style={{ aspectRatio: "1040 / 700", background: "#EEF1F6" }}>
                {"img" in c ? (
                  <img src={c.img} alt={c.alt} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                ) : (
                  <>
                    <Link to={tab.startHref} className="rdt-flow absolute inset-0 flex flex-col items-center justify-center gap-4"
                      style={{ animationPlayState: paused ? "paused" : "running" }}>
                      <img src="/river-logo.png" alt="River Dental Training" style={{ width: "56%", height: "auto" }} />
                      <span className="font-semibold" style={{ color: "#0A1628" }}>Get started</span>
                    </Link>
                    <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play background animation" : "Pause background animation"}
                      className="rdt-pause absolute right-4 bottom-4 w-10 h-10 rounded-full bg-white flex items-center justify-center" style={{ color: "#0A1628" }}>
                      {paused ? <Play size={16} /> : <Pause size={16} />}
                    </button>
                  </>
                )}
              </div>
              <h3 className="mt-5 px-1" style={{ color: "#0A1628", fontSize: "1.3rem", fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.3 }}>{c.title}</h3>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
