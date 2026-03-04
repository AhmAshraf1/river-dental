import { motion } from "motion/react";
import { useInView } from "./useInView";
import { Star, Quote } from "lucide-react";

const testimonials = [
  {
    name: "Dr. Sarah Mitchell",
    role: "Implant Specialist",
    location: "New York, USA",
    initials: "SM",
    color: "from-teal-500 to-emerald-500",
    text: "The supplier network has been a game-changer for my practice. I saved over $12,000 last year on implant systems alone. The quality is outstanding and the discounts are genuine.",
    rating: 5,
  },
  {
    name: "Dr. Marcus Weber",
    role: "General Dentist",
    location: "Munich, Germany",
    initials: "MW",
    color: "from-blue-500 to-indigo-500",
    text: "Being part of the loyalty program has given me access to equipment I thought was out of budget. The 8% discount on imaging devices made upgrading my practice finally possible.",
    rating: 5,
  },
  {
    name: "Dr. Aisha Al-Rashid",
    role: "Orthodontist",
    location: "Dubai, UAE",
    initials: "AR",
    color: "from-violet-500 to-purple-500",
    text: "What I appreciate most is the worldwide shipping and the dedicated support. Orders from European suppliers arrive within 3 days with full customs assistance. Truly seamless.",
    rating: 5,
  },
];

export function TestimonialsSection() {
  const { ref, isInView } = useInView();

  return (
    <section className="py-20 md:py-28 bg-gray-50/60" ref={ref}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="text-center mb-14"
        >
          <span
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[13px] text-[#1A3A6B] tracking-widest uppercase mb-3 block"
            style={{ fontWeight: 600, background: "#EEF2FF", color: "#1A3A6B" }}
          >
            Testimonials
          </span>
          <h2
            className="text-[30px] sm:text-[36px] text-gray-900 tracking-tight mb-4"
            style={{ fontWeight: 700, lineHeight: 1.2 }}
          >
            What Our Dentists Say
          </h2>
          <p className="text-[16px] text-gray-500 max-w-2xl mx-auto" style={{ lineHeight: 1.7 }}>
            Hear from enrolled dentists who are already saving on their practice
            essentials through our supplier network.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-6">
          {testimonials.map((t, i) => (
            <motion.div
              key={t.name}
              initial={{ opacity: 0, y: 30 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: i * 0.15 }}
              className="bg-white rounded-2xl p-6 border border-gray-100 hover:shadow-xl hover:shadow-gray-100/80 transition-all duration-300"
            >
              {/* Quote icon */}
              <div className="mb-4">
                <Quote size={28} className="text-[#1A3A6B]" />
              </div>

              {/* Text */}
              <p
                className="text-[15px] text-gray-600 mb-6"
                style={{ lineHeight: 1.8 }}
              >
                "{t.text}"
              </p>

              {/* Rating */}
              <div className="flex items-center gap-1 mb-4">
                {Array.from({ length: t.rating }).map((_, idx) => (
                  <Star
                    key={idx}
                    size={14}
                    className="text-amber-400 fill-amber-400"
                  />
                ))}
              </div>

              {/* Author */}
              <div className="flex items-center gap-3 pt-4 border-t border-gray-50">
                <div
                  className={`w-10 h-10 rounded-full bg-gradient-to-br ${t.color} flex items-center justify-center`}
                >
                  <span
                    className="text-white text-[12px]"
                    style={{ fontWeight: 700 }}
                  >
                    {t.initials}
                  </span>
                </div>
                <div>
                  <div
                    className="text-[14px] text-gray-900"
                    style={{ fontWeight: 600 }}
                  >
                    {t.name}
                  </div>
                  <div className="text-[12px] text-gray-400" style={{ fontWeight: 400 }}>
                    {t.role} · {t.location}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
