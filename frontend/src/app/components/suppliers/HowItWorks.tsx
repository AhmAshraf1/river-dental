import { motion } from "motion/react";
import { useInView } from "./useInView";
import { UserPlus, Search, ShoppingCart, BadgeCheck } from "lucide-react";

const steps = [
  {
    icon: UserPlus,
    step: "01",
    title: "Enroll in Our Program",
    description:
      "Join our loyalty program as a verified dental professional. It's free, quick, and opens the door to exclusive benefits.",
    color: "from-teal-500 to-emerald-500",
    bg: "bg-teal-50",
  },
  {
    icon: Search,
    step: "02",
    title: "Browse the Network",
    description:
      "Explore 120+ verified suppliers across six categories — from advanced imaging to everyday consumables.",
    color: "from-blue-500 to-indigo-500",
    bg: "bg-blue-50",
  },
  {
    icon: ShoppingCart,
    step: "03",
    title: "Order with Discount",
    description:
      "Place your order directly with our partner suppliers and receive your exclusive 5–10% discount automatically applied.",
    color: "from-violet-500 to-purple-500",
    bg: "bg-violet-50",
  },
  {
    icon: BadgeCheck,
    step: "04",
    title: "Grow & Save More",
    description:
      "The more you engage with our continuing education programs, the higher your loyalty tier — unlocking even greater savings.",
    color: "from-amber-500 to-orange-500",
    bg: "bg-amber-50",
  },
];

export function HowItWorks() {
  const { ref, isInView } = useInView();

  return (
    <section id="how-it-works" className="py-20 md:py-28 bg-gray-50/60" ref={ref}>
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
            How It Works
          </span>
          <h2
            className="text-[30px] sm:text-[36px] text-gray-900 tracking-tight mb-4"
            style={{ fontWeight: 700, lineHeight: 1.2 }}
          >
            Simple Steps to Big Savings
          </h2>
          <p className="text-[16px] text-gray-500 max-w-2xl mx-auto" style={{ lineHeight: 1.7 }}>
            Getting started is easy. Our loyalty program rewards your commitment to
            professional growth with tangible financial benefits.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step, i) => (
            <motion.div
              key={step.step}
              initial={{ opacity: 0, y: 30 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: i * 0.15 }}
              className="relative"
            >
              {/* Connector line */}
              {i < steps.length - 1 && (
                <div className="hidden lg:block absolute top-8 left-[calc(50%+32px)] w-[calc(100%-64px)] h-[2px]">
                  <div className="w-full h-full bg-gradient-to-r from-gray-200 to-gray-100 rounded-full" />
                </div>
              )}

              <div className="bg-white rounded-2xl p-6 border border-gray-100 hover:shadow-lg hover:shadow-gray-100/60 transition-all duration-300 h-full">
                <div className="flex items-center justify-between mb-5">
                  <div
                    className={`w-14 h-14 rounded-2xl ${step.bg} flex items-center justify-center`}
                  >
                    <step.icon size={24} className="text-gray-700" />
                  </div>
                  <span
                    className={`text-[32px] bg-gradient-to-br ${step.color} bg-clip-text text-transparent`}
                    style={{ fontWeight: 800 }}
                  >
                    {step.step}
                  </span>
                </div>
                <h3
                  className="text-[17px] text-gray-900 mb-2"
                  style={{ fontWeight: 600, lineHeight: 1.3 }}
                >
                  {step.title}
                </h3>
                <p className="text-[14px] text-gray-400" style={{ lineHeight: 1.7 }}>
                  {step.description}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
