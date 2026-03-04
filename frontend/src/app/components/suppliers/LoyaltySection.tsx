import { motion } from "motion/react";
import { useInView } from "./useInView";
import { Crown, Gem, Award, Zap } from "lucide-react";
import { ImageWithFallback } from "../figma/ImageWithFallback";

const tiers = [
  {
    icon: Zap,
    name: "Starter",
    discount: "5%",
    requirement: "Enroll in the program",
    color: "from-gray-400 to-gray-500",
    bg: "bg-gray-50",
    border: "border-gray-200",
    features: ["Access to full supplier network", "Standard shipping rates", "Monthly deals newsletter"],
  },
  {
    icon: Award,
    name: "Professional",
    discount: "7%",
    requirement: "Complete 3+ courses",
    color: "from-[#1A3A6B] to-blue-500",
    bg: "bg-[#EEF2FF]",
    border: "border-[#C7D2FE]",
    features: ["Everything in Starter", "Priority customer support", "Quarterly bonus offers", "Free shipping on orders >$500"],
    popular: true,
  },
  {
    icon: Crown,
    name: "Elite",
    discount: "10%",
    requirement: "Complete 10+ courses",
    color: "from-amber-500 to-orange-500",
    bg: "bg-amber-50",
    border: "border-amber-200",
    features: ["Everything in Professional", "Dedicated account manager", "Early access to new products", "Free express shipping", "Annual supplier event invite"],
  },
];

export function LoyaltySection() {
  const { ref, isInView } = useInView();

  return (
    <section className="py-20 md:py-28 bg-white" ref={ref}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-14 items-center mb-16">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={isInView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.6 }}
          >
            <span
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[13px] text-[#1A3A6B] tracking-widest uppercase mb-3 block"
              style={{ fontWeight: 600, background: "#EEF2FF", color: "#1A3A6B" }}
            >
              Loyalty Program
            </span>
            <h2
              className="text-[30px] sm:text-[36px] text-gray-900 tracking-tight mb-4"
              style={{ fontWeight: 700, lineHeight: 1.2 }}
            >
              Giving Back to Dentists Who{" "}
              <span className="block mt-1 bg-gradient-to-r from-[#1A3A6B] to-blue-600 bg-clip-text text-transparent">
                Trust Us
              </span>
            </h2>
            <p className="text-[16px] text-gray-500 mb-6" style={{ lineHeight: 1.7 }}>
              Our supplier network is more than a marketplace — it's a reward for
              your commitment to professional growth. The more you invest in your
              clinical skills through our courses, the greater the savings you
              unlock.
            </p>
            <p className="text-[15px] text-gray-400" style={{ lineHeight: 1.7 }}>
              Every course you complete, every skill you sharpen — it all counts
              toward higher loyalty tiers with deeper discounts. It's our way of
              saying thank you for choosing excellence.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={isInView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="relative"
          >
            <div className="rounded-2xl overflow-hidden shadow-lg shadow-gray-200/50">
              <ImageWithFallback
                src="https://images.unsplash.com/photo-1758205308181-d52b41e00cef?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxkZW50aXN0JTIwcHJvZmVzc2lvbmFsJTIwd29ya2luZ3xlbnwxfHx8fDE3NzE1NDEwMjR8MA&ixlib=rb-4.1.0&q=80&w=1920&h=1080"
                alt="Professional dentist at work"
                className="w-full h-[380px] object-cover"
              />
            </div>
            {/* Floating badge */}
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={isInView ? { opacity: 1, scale: 1 } : {}}
              transition={{ duration: 0.5, delay: 0.6 }}
              className="absolute -bottom-5 -right-2 sm:-right-5 bg-white rounded-2xl shadow-xl shadow-gray-200/60 p-4 border border-gray-50"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center">
                  <Gem size={20} className="text-white" />
                </div>
                <div>
                  <div className="text-[14px] text-gray-900" style={{ fontWeight: 600 }}>
                    Earn Rewards
                  </div>
                  <div className="text-[12px] text-gray-400" style={{ fontWeight: 400 }}>
                    For every course completed
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>

        {/* Tiers */}
        <div className="grid md:grid-cols-3 gap-6">
          {tiers.map((tier, i) => (
            <motion.div
              key={tier.name}
              initial={{ opacity: 0, y: 30 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: 0.4 + i * 0.15 }}
              className={`relative bg-white rounded-2xl p-6 border ${tier.popular ? "border-[#C7D2FE] shadow-lg shadow-indigo-100/40" : "border-gray-100"} hover:shadow-xl hover:shadow-gray-100/60 transition-all duration-300`}
            >
              {tier.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span
                    className="bg-gradient-to-r from-[#1A3A6B] to-blue-500 text-white text-[11px] px-3 py-1 rounded-full"
                    style={{ fontWeight: 600 }}
                  >
                    Most Popular
                  </span>
                </div>
              )}

              <div className={`w-12 h-12 rounded-xl ${tier.bg} flex items-center justify-center mb-4`}>
                <tier.icon size={22} className="text-gray-700" />
              </div>

              <h3 className="text-[18px] text-gray-900 mb-1" style={{ fontWeight: 600 }}>
                {tier.name}
              </h3>
              <div className="flex items-baseline gap-1 mb-1">
                <span
                  className={`text-[36px] bg-gradient-to-r ${tier.color} bg-clip-text text-transparent`}
                  style={{ fontWeight: 800 }}
                >
                  {tier.discount}
                </span>
                <span className="text-[14px] text-gray-400" style={{ fontWeight: 500 }}>
                  discount
                </span>
              </div>
              <p className="text-[13px] text-gray-400 mb-5" style={{ fontWeight: 400 }}>
                {tier.requirement}
              </p>

              <div className="space-y-2.5">
                {tier.features.map((feature) => (
                  <div key={feature} className="flex items-center gap-2.5">
                    <div className="w-4 h-4 rounded-full bg-[#EEF2FF] flex items-center justify-center shrink-0">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#1A3A6B]" />
                    </div>
                    <span className="text-[13px] text-gray-600" style={{ fontWeight: 400, lineHeight: 1.4 }}>
                      {feature}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}