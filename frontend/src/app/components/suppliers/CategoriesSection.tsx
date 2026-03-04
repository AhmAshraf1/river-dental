import { motion } from "motion/react";
import { useInView } from "./useInView";
import { ImageWithFallback } from "../figma/ImageWithFallback";

const categories = [
  {
    title: "Dental Chairs & Units",
    description: "State-of-the-art patient chairs with ergonomic design and integrated delivery systems.",
    image: "https://images.unsplash.com/photo-1642844819197-5f5f21b89ff8?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxkZW50YWwlMjBjaGFpciUyMG1vZGVybiUyMGNsaW5pY3xlbnwxfHx8fDE3NzE1NDEwMjR8MA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
    suppliers: 28,
    discount: "Up to 10%",
  },
  {
    title: "Imaging & Diagnostics",
    description: "Digital X-ray systems, CBCT scanners, and intraoral cameras for precise diagnostics.",
    image: "https://images.unsplash.com/photo-1619691249147-c5689d88016b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxkZW50YWwlMjB4LXJheSUyMHJhZGlvZ3JhcGh5fGVufDF8fHx8MTc3MTU0MTAzMHww&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
    suppliers: 22,
    discount: "Up to 8%",
  },
  {
    title: "Implants & Prosthetics",
    description: "Premium implant systems, abutments, and prosthetic components from leading manufacturers.",
    image: "https://images.unsplash.com/photo-1660737216869-ad3d43c36500?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxkZW50YWwlMjBpbXBsYW50JTIwcHJvc3RoZXRpY3N8ZW58MXx8fHwxNzcxNTQxMDI1fDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
    suppliers: 18,
    discount: "Up to 7%",
  },
  {
    title: "CAD/CAM & Digital Dentistry",
    description: "3D scanners, milling machines, and digital workflow solutions for modern practices.",
    image: "https://images.unsplash.com/photo-1598531228433-d9f0cb960816?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxkZW50YWwlMjBzY2FubmVyJTIwZGlnaXRhbCUyMDNkfGVufDF8fHx8MTc3MTU0MTAyOXww&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
    suppliers: 15,
    discount: "Up to 10%",
  },
  {
    title: "Instruments & Handpieces",
    description: "Precision hand instruments, high-speed handpieces, and surgical kits for every procedure.",
    image: "https://images.unsplash.com/photo-1770321119305-f191c09c5801?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxkZW50YWwlMjBjbGluaWMlMjBzdXBwbGllcyUyMGluc3RydW1lbnRzfGVufDF8fHx8MTc3MTU0MTAyNHww&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
    suppliers: 24,
    discount: "Up to 8%",
  },
  {
    title: "Sterilization & Hygiene",
    description: "Autoclaves, sterilization pouches, disinfectants, and infection control supplies.",
    image: "https://images.unsplash.com/photo-1766325693394-138c599bd739?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxtZWRpY2FsJTIwc3VwcGxpZXMlMjBzdGVyaWxpemF0aW9ufGVufDF8fHx8MTc3MTU0MTAyOXww&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
    suppliers: 13,
    discount: "Up to 6%",
  },
];

export function CategoriesSection() {
  const { ref, isInView } = useInView();

  return (
    <section id="suppliers" className="py-20 md:py-28 bg-gray-50/60" ref={ref}>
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
            Supply Categories
          </span>
          <h2
            className="text-[30px] sm:text-[36px] text-gray-900 tracking-tight mb-4"
            style={{ fontWeight: 700, lineHeight: 1.2 }}
          >
            Premium Equipment & Supplies
          </h2>
          <p className="text-[16px] text-gray-500 max-w-2xl mx-auto" style={{ lineHeight: 1.7 }}>
            From high-tech imaging systems to everyday consumables — our supplier
            network covers every aspect of your dental practice.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((cat, i) => (
            <motion.div
              key={cat.title}
              initial={{ opacity: 0, y: 30 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: i * 0.1 }}
              className="group bg-white rounded-2xl overflow-hidden border border-gray-100 hover:shadow-xl hover:shadow-gray-200/60 transition-all duration-300 hover:-translate-y-1 cursor-pointer"
            >
              <div className="relative h-48 overflow-hidden">
                <ImageWithFallback
                  src={cat.image}
                  alt={cat.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-gray-900/40 to-transparent" />
                <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-sm rounded-full px-3 py-1.5">
                  <span className="text-[12px] text-[#1A3A6B]" style={{ fontWeight: 600 }}>
                    {cat.discount}
                  </span>
                </div>
              </div>
              <div className="p-5">
                <h3
                  className="text-[17px] text-gray-900 mb-2"
                  style={{ fontWeight: 600, lineHeight: 1.3 }}
                >
                  {cat.title}
                </h3>
                <p
                  className="text-[14px] text-gray-400 mb-4"
                  style={{ lineHeight: 1.6 }}
                >
                  {cat.description}
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-[13px] text-gray-500" style={{ fontWeight: 500 }}>
                    {cat.suppliers} suppliers
                  </span>
                  <span
                    // className="text-[13px] text-[#1A3A6B] group-hover:text-teal-700 transition-colors"
                    className="text-[13px] text-[#1A3A6B] transition-colors"
                    style={{ fontWeight: 600 }}
                  >
                    Explore →
                  </span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
