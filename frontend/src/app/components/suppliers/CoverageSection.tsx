import { motion } from "motion/react";
import { useInView } from "./useInView";
import { MapPin, Check } from "lucide-react";
import { ImageWithFallback } from "../figma/ImageWithFallback";

const regions = [
  {
    name: "North America",
    countries: "USA, Canada, Mexico",
    suppliers: 35,
    flag: "🇺🇸",
  },
  {
    name: "Europe",
    countries: "Germany, Switzerland, UK, +18",
    suppliers: 42,
    flag: "🇪🇺",
  },
  {
    name: "Asia Pacific",
    countries: "Japan, South Korea, Australia, +12",
    suppliers: 25,
    flag: "🇯🇵",
  },
  {
    name: "Middle East",
    countries: "UAE, Saudi Arabia, Qatar, +6",
    suppliers: 12,
    flag: "🇦🇪",
  },
  {
    name: "Latin America",
    countries: "Brazil, Argentina, Chile, +8",
    suppliers: 8,
    flag: "🇧🇷",
  },
];

const benefits = [
  "Free worldwide shipping on qualifying orders",
  "Customs & import assistance for international orders",
  "Dedicated account manager for each region",
  "Localized customer support in 12 languages",
  "Express delivery options available globally",
];

export function CoverageSection() {
  const { ref, isInView } = useInView();

  return (
    <section id="coverage" className="py-20 md:py-28 bg-white" ref={ref}>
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
            Global Reach
          </span>
          <h2
            className="text-[30px] sm:text-[36px] text-gray-900 tracking-tight mb-4"
            style={{ fontWeight: 700, lineHeight: 1.2 }}
          >
            Worldwide Coverage, Local Support
          </h2>
          <p className="text-[16px] text-gray-500 max-w-2xl mx-auto" style={{ lineHeight: 1.7 }}>
            No matter where you practice, our supplier network ensures you have
            access to premium dental products with reliable delivery.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-10 items-start">
          {/* Map / Image side */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={isInView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            <div className="relative rounded-2xl overflow-hidden shadow-lg shadow-gray-200/40 mb-6">
              <ImageWithFallback
                src="https://images.unsplash.com/photo-1570106413982-7f2897b8d0c5?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxnbG9iYWwlMjBuZXR3b3JrJTIwY29ubmVjdGlvbiUyMG1hcHxlbnwxfHx8fDE3NzE0OTc3NDR8MA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral"
                alt="Global network coverage map"
                className="w-full h-[320px] object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-gray-900/60 via-gray-900/10 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5">
                <div className="flex items-center gap-2 mb-2">
                  <MapPin size={16} className="text-[#1A3A6B]" />
                  <span
                    className="text-[14px] text-white"
                    style={{ fontWeight: 600 }}
                  >
                    45+ Countries Covered
                  </span>
                </div>
                <p className="text-[13px] text-gray-300" style={{ lineHeight: 1.6 }}>
                  Our distribution network spans 5 continents with local
                  warehouses and logistics partners.
                </p>
              </div>
            </div>

            {/* Benefits list */}
            <div className="bg-gray-50 rounded-2xl p-6 border border-gray-100">
              <h4
                className="text-[15px] text-gray-900 mb-4"
                style={{ fontWeight: 600 }}
              >
                Global Benefits
              </h4>
              <div className="space-y-3">
                {benefits.map((benefit) => (
                  <div key={benefit} className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-teal-100 flex items-center justify-center mt-0.5 shrink-0">
                      <Check size={12} className="text-teal-600" />
                    </div>
                    <span className="text-[14px] text-gray-600" style={{ lineHeight: 1.5 }}>
                      {benefit}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Regions list */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={isInView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="space-y-4"
          >
            {regions.map((region, i) => (
              <motion.div
                key={region.name}
                initial={{ opacity: 0, y: 20 }}
                animate={isInView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.4, delay: 0.3 + i * 0.1 }}
                className="bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-lg hover:shadow-gray-100/60 transition-all duration-300 group cursor-pointer"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-gray-50 flex items-center justify-center text-[22px]">
                    {region.flag}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <h4
                        className="text-[16px] text-gray-900"
                        style={{ fontWeight: 600 }}
                      >
                        {region.name}
                      </h4>
                      <span
                        className="text-[13px] text-[#1A3A6B]"
                        style={{ fontWeight: 600 }}
                      >
                        {region.suppliers} suppliers
                      </span>
                    </div>
                    <p className="text-[13px] text-gray-400" style={{ fontWeight: 400 }}>
                      {region.countries}
                    </p>
                  </div>
                </div>
                {/* Progress bar */}
                <div className="mt-3 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={isInView ? { width: `${(region.suppliers / 42) * 100}%` } : {}}
                    transition={{ duration: 0.8, delay: 0.5 + i * 0.1 }}
                    className="h-full bg-gradient-to-r from-[#1A3A6B] to-[#1A3A6B] rounded-full"
                  />
                </div>
              </motion.div>
            ))}

            {/* Additional info card */}
            <div className="bg-gradient-to-br from-[#1A3A6B] to-blue-800 rounded-2xl p-6 text-white">
              <h4 className="text-[16px] mb-2" style={{ fontWeight: 600 }}>
                Expanding Every Quarter
              </h4>
              <p
                className="text-[14px] text-teal-50 mb-4"
                style={{ lineHeight: 1.6 }}
              >
                We onboard 8–12 new suppliers every quarter, continuously
                expanding our global coverage to serve you better.
              </p>
              <div className="flex items-center gap-6">
                <div>
                  <div className="text-[24px]" style={{ fontWeight: 700 }}>
                    98%
                  </div>
                  <div className="text-[12px]" style={{ fontWeight: 400 }}>
                    Satisfaction rate
                  </div>
                </div>
                <div className="w-px h-10 bg-teal-400/30" />
                <div>
                  <div className="text-[24px]" style={{ fontWeight: 700 }}>
                    2.5M+
                  </div>
                  <div className="text-[12px]" style={{ fontWeight: 400 }}>
                    Products ordered
                  </div>
                </div>
                <div className="w-px h-10 bg-teal-400/30" />
                <div>
                  <div className="text-[24px]" style={{ fontWeight: 700 }}>
                    48h
                  </div>
                  <div className="text-[12px]" style={{ fontWeight: 400 }}>
                    Avg. delivery
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
