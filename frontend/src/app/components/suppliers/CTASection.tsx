import { motion } from "motion/react";
import { useInView } from "./useInView";
import { ArrowRight, Heart } from "lucide-react";

export function CTASection() {
  const { ref, isInView } = useInView();

  return (
    <section id="contact" className="py-20 md:py-28 bg-white" ref={ref}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
          className="relative bg-gradient-to-br from-[#1A3A6B] via-[#1e437a] to-[#16335e] rounded-3xl overflow-hidden shadow-2xl shadow-indigo-900/20"
        >
          {/* Background decoration - subtle indigo glows instead of light blue */}
          <div className="absolute top-0 right-0 w-80 h-80 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
          <div className="absolute bottom-0 left-0 w-60 h-60 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/3" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-500/5 rounded-full blur-3xl" />

          <div className="relative px-6 py-16 sm:px-12 sm:py-20 text-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={isInView ? { opacity: 1, scale: 1 } : {}}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-4 py-2 mb-6 backdrop-blur-sm"
            >
              <Heart size={14} className="text-indigo-200" />
              <span
                className="text-[13px] text-white"
                style={{ fontWeight: 500 }}
              >
                Part of Our Loyalty Program
              </span>
            </motion.div>

            <h2
              className="text-[28px] sm:text-[38px] text-white tracking-tight mb-4 max-w-2xl mx-auto"
              style={{ fontWeight: 700, lineHeight: 1.2 }}
            >
              Ready to Unlock Exclusive Savings on Premium Dental Supplies?
            </h2>
            <p
              className="text-[16px] text-indigo-100/80 max-w-xl mx-auto mb-8"
              style={{ lineHeight: 1.7 }}
            >
              Join thousands of dentists worldwide who trust our loyalty program to
              access the best equipment at the best prices. Because your dedication
              to clinical excellence deserves to be rewarded.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4">
              <a
                href="#"
                className="inline-flex items-center gap-2 text-[15px] text-[#1A3A6B] bg-white hover:bg-indigo-50 px-8 py-4 rounded-full transition-all duration-200 shadow-lg shadow-black/20 hover:shadow-xl"
                style={{ fontWeight: 600 }}
              >
                Enroll Now — It's Free
                <ArrowRight size={17} />
              </a>
              <a
                href="#"
                className="inline-flex items-center gap-2 text-[15px] text-white border border-white/30 hover:bg-white/10 px-8 py-4 rounded-full transition-all duration-200 backdrop-blur-sm"
                style={{ fontWeight: 500 }}
              >
                Talk to Our Team
              </a>
            </div>

            <div className="flex items-center justify-center gap-6 mt-10 pt-8 border-t border-white/10">
              {[
                "No enrollment fees",
                "Cancel anytime",
                "Instant access",
              ].map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                  <span
                    className="text-[13px] text-indigo-200"
                    style={{ fontWeight: 400 }}
                  >
                    {item}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}