import { motion } from "motion/react";
import { ArrowRight, Sparkles } from "lucide-react";
import { ImageWithFallback } from "../figma/ImageWithFallback";

export function HeroSection() {
  return (
    <section className="relative pt-28 pb-20 md:pt-36 md:pb-28 overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-50/60 via-white to-blue-50/40" />
      <div className="absolute top-20 right-0 w-[600px] h-[600px] bg-gradient-to-bl from-indigo-100/30 to-transparent rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-gradient-to-tr from-blue-100/30 to-transparent rounded-full blur-3xl" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left Content */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          >
            {/* Badge */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="inline-flex items-center gap-2 bg-[#EEF2FF] border border-[#C7D2FE] rounded-full px-4 py-2 mb-6"
            >
              <Sparkles size={15} className="text-[#1A3A6B]" />
              <span className="text-[13px] text-[#1A3A6B]" style={{ fontWeight: 600 }}>
                Exclusive Loyalty Program
              </span>
            </motion.div>

            <h1
              className="text-[36px] sm:text-[44px] lg:text-[52px] text-gray-900 tracking-tight mb-6"
              style={{ fontWeight: 700, lineHeight: 1.1 }}
            >
              Your Global Network of{" "}
              <span className="bg-gradient-to-r from-[#1A3A6B] to-blue-900 bg-clip-text text-transparent">
                Premium Dental
              </span>{" "}
              Suppliers
            </h1>

            <p
              className="text-[17px] text-gray-500 mb-8 max-w-lg"
              style={{ lineHeight: 1.7 }}
            >
              Access exclusive 5–10% discounts from our curated network of world-class
              dental equipment and supply partners. A reward for dentists who are
              committed to clinical excellence.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <a
                href="#contact"
                className="inline-flex items-center gap-2 text-[15px] text-white bg-gradient-to-r from-[#1A3A6B] to-[#1e437a] hover:from-[#1e437a] hover:to[#16335e] px-7 py-3.5 rounded-full transition-all duration-300 shadow-lg shadow-blue-900/20 hover:shadow-xl hover:shadow-blue-900/30"
                style={{ fontWeight: 600 }}
              >
                Get Started
                <ArrowRight size={17} />
              </a>
              <a
                href="#suppliers"
                className="inline-flex items-center gap-2 text-[15px] text-gray-700 bg-white border border-gray-200 hover:border-gray-300 px-7 py-3.5 rounded-full transition-all duration-200 hover:shadow-sm"
                style={{ fontWeight: 500 }}
              >
                Explore Suppliers
              </a>
            </div>

            {/* Mini stats */}
            <div className="flex items-center gap-8 mt-10 pt-8 border-t border-gray-100">
              {[
                { value: "120+", label: "Suppliers" },
                { value: "45+", label: "Countries" },
                { value: "10%", label: "Max Discount" },
              ].map((stat) => (
                <div key={stat.label}>
                  <div
                    className="text-[24px] text-gray-900"
                    style={{ fontWeight: 700 }}
                  >
                    {stat.value}
                  </div>
                  <div className="text-[13px] text-gray-400" style={{ fontWeight: 500 }}>
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Right Image */}
          <motion.div
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.3, ease: "easeOut" }}
            className="relative"
          >
            <div className="relative rounded-3xl overflow-hidden shadow-2xl shadow-gray-200/60">
              <ImageWithFallback
                src="https://images.unsplash.com/photo-1629909613654-28e377c37b09?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxtb2Rlcm4lMjBkZW50YWwlMjBlcXVpcG1lbnQlMjB0ZWNobm9sb2d5fGVufDF8fHx8MTc3MTU0MTAyM3ww&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral"
                alt="Modern dental equipment"
                className="w-full h-[400px] lg:h-[500px] object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-gray-900/20 to-transparent" />
            </div>

            {/* Floating card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.8 }}
              className="absolute -bottom-4 -left-4 sm:bottom-6 sm:-left-6 bg-white rounded-2xl shadow-xl shadow-gray-200/60 p-4 border border-gray-50"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1A3A6B] to-blue-500 flex items-center justify-center">
                  <span className="text-white text-[16px]">%</span>
                </div>
                <div>
                  <div className="text-[14px] text-gray-900" style={{ fontWeight: 600 }}>
                    5–10% Off
                  </div>
                  <div className="text-[12px] text-gray-400" style={{ fontWeight: 400 }}>
                    Exclusive discounts
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Floating card top-right */}
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 1 }}
              className="absolute -top-3 -right-3 sm:top-6 sm:-right-6 bg-white rounded-2xl shadow-xl shadow-gray-200/60 p-4 border border-gray-50"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center">
                  <span className="text-white text-[14px]">🌍</span>
                </div>
                <div>
                  <div className="text-[14px] text-gray-900" style={{ fontWeight: 600 }}>
                    Worldwide
                  </div>
                  <div className="text-[12px] text-gray-400" style={{ fontWeight: 400 }}>
                    Global coverage
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}