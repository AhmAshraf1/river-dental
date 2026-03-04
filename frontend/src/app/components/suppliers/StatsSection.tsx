import { motion } from "motion/react";
import { useInView } from "./useInView";
import { Building2, Globe2, Percent, Users, Award, ShieldCheck } from "lucide-react";

const stats = [
  {
    icon: Building2,
    value: "120+",
    label: "Verified Suppliers",
    description: "Curated premium partners",
    gradient: "from-teal-500 to-emerald-500",
    bg: "bg-teal-50",
  },
  {
    icon: Globe2,
    value: "45+",
    label: "Countries Covered",
    description: "Worldwide shipping network",
    gradient: "from-blue-500 to-cyan-500",
    bg: "bg-blue-50",
  },
  {
    icon: Percent,
    value: "5–10%",
    label: "Exclusive Discount",
    description: "On every qualifying order",
    gradient: "from-violet-500 to-purple-500",
    bg: "bg-violet-50",
  },
  {
    icon: Users,
    value: "8,500+",
    label: "Enrolled Dentists",
    description: "Growing community globally",
    gradient: "from-amber-500 to-orange-500",
    bg: "bg-amber-50",
  },
  {
    icon: Award,
    value: "50+",
    label: "Premium Brands",
    description: "Industry-leading names",
    gradient: "from-rose-500 to-pink-500",
    bg: "bg-rose-50",
  },
  {
    icon: ShieldCheck,
    value: "100%",
    label: "Authentic Products",
    description: "Verified & guaranteed",
    gradient: "from-emerald-500 to-green-500",
    bg: "bg-emerald-50",
  },
];

export function StatsSection() {
  const { ref, isInView } = useInView();

  return (
    <section className="py-20 md:py-28 bg-white" ref={ref}>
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
            By the numbers
          </span>
          <h2
            className="text-[30px] sm:text-[36px] text-gray-900 tracking-tight mb-4"
            style={{ fontWeight: 700, lineHeight: 1.2 }}
          >
            A Network Built on Trust
          </h2>
          <p className="text-[16px] text-gray-500 max-w-2xl mx-auto" style={{ lineHeight: 1.7 }}>
            Our supplier network spans the globe, connecting enrolled dentists with
            the finest dental equipment and supplies at unbeatable prices.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {stats.map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 25 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: i * 0.1 }}
              className="group relative bg-white border border-gray-100 rounded-2xl p-6 hover:shadow-xl hover:shadow-gray-100/80 transition-all duration-300 hover:-translate-y-1"
            >
              <div className={`w-12 h-12 rounded-xl ${stat.bg} flex items-center justify-center mb-4`}>
                <stat.icon size={22} className={`bg-gradient-to-r ${stat.gradient} bg-clip-text`} style={{ color: 'currentColor' }} />
              </div>
              <div
                className="text-[28px] text-gray-900 mb-1"
                style={{ fontWeight: 700 }}
              >
                {stat.value}
              </div>
              <div
                className="text-[15px] text-gray-800 mb-1"
                style={{ fontWeight: 600 }}
              >
                {stat.label}
              </div>
              <div className="text-[13px] text-gray-400" style={{ fontWeight: 400 }}>
                {stat.description}
              </div>
              <div className={`absolute bottom-0 left-6 right-6 h-0.5 bg-gradient-to-r ${stat.gradient} rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
