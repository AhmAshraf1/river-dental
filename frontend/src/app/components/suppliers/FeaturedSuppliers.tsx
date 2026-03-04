import { motion } from "motion/react";
import { useInView } from "./useInView";
import { ExternalLink, Star, MapPin } from "lucide-react";

const suppliers = [
  {
    name: "Dentsply Sirona",
    specialty: "Complete Dental Solutions",
    location: "Charlotte, USA",
    rating: 4.9,
    discount: "10%",
    color: "from-blue-500 to-indigo-600",
    initials: "DS",
    categories: ["Imaging", "CAD/CAM", "Instruments"],
  },
  {
    name: "Planmeca",
    specialty: "Digital Dentistry Pioneer",
    location: "Helsinki, Finland",
    rating: 4.8,
    discount: "8%",
    color: "from-teal-500 to-emerald-600",
    initials: "PL",
    categories: ["Dental Units", "Imaging", "Software"],
  },
  {
    name: "Straumann",
    specialty: "Implant Systems Leader",
    location: "Basel, Switzerland",
    rating: 4.9,
    discount: "7%",
    color: "from-amber-500 to-orange-600",
    initials: "ST",
    categories: ["Implants", "Prosthetics", "Biomaterials"],
  },
  {
    name: "KaVo Kerr",
    specialty: "Precision Instruments",
    location: "Biberach, Germany",
    rating: 4.7,
    discount: "9%",
    color: "from-violet-500 to-purple-600",
    initials: "KK",
    categories: ["Handpieces", "Imaging", "Endodontics"],
  },
  {
    name: "3M Oral Care",
    specialty: "Restorative & Orthodontics",
    location: "St. Paul, USA",
    rating: 4.8,
    discount: "6%",
    color: "from-rose-500 to-pink-600",
    initials: "3M",
    categories: ["Restoratives", "Orthodontics", "Cements"],
  },
  {
    name: "NSK Dental",
    specialty: "Turbines & Handpieces",
    location: "Tochigi, Japan",
    rating: 4.8,
    discount: "8%",
    color: "from-cyan-500 to-blue-600",
    initials: "NK",
    categories: ["Handpieces", "Surgery", "Prophylaxis"],
  },
  {
    name: "Ivoclar Vivadent",
    specialty: "Aesthetic Dentistry",
    location: "Schaan, Liechtenstein",
    rating: 4.7,
    discount: "7%",
    color: "from-emerald-500 to-teal-600",
    initials: "IV",
    categories: ["Ceramics", "Composites", "Digital"],
  },
  {
    name: "W&H Dentalwerk",
    specialty: "Hygiene & Sterilization",
    location: "Bürmoos, Austria",
    rating: 4.9,
    discount: "10%",
    color: "from-indigo-500 to-blue-600",
    initials: "WH",
    categories: ["Sterilization", "Handpieces", "Surgery"],
  },
];

export function FeaturedSuppliers() {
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
            Featured Partners
          </span>
          <h2
            className="text-[30px] sm:text-[36px] text-gray-900 tracking-tight mb-4"
            style={{ fontWeight: 700, lineHeight: 1.2 }}
          >
            Trusted by the Best in Dentistry
          </h2>
          <p className="text-[16px] text-gray-500 max-w-2xl mx-auto" style={{ lineHeight: 1.7 }}>
            We partner with globally recognized brands that share our commitment
            to quality, innovation, and excellence in dental care.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {suppliers.map((supplier, i) => (
            <motion.div
              key={supplier.name}
              initial={{ opacity: 0, y: 25 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: i * 0.07 }}
              className="group bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-xl hover:shadow-gray-100/80 transition-all duration-300 hover:-translate-y-1 cursor-pointer"
            >
              {/* Header */}
              <div className="flex items-start justify-between mb-4">
                <div
                  className={`w-12 h-12 rounded-xl bg-gradient-to-br ${supplier.color} flex items-center justify-center shadow-sm`}
                >
                  <span
                    className="text-white text-[13px]"
                    style={{ fontWeight: 700 }}
                  >
                    {supplier.initials}
                  </span>
                </div>
                <div className="bg-[#EEF2FF] rounded-full px-2.5 py-1">
                  <span className="text-[12px] text-[#1A3A6B]" style={{ fontWeight: 600 }}>
                    {supplier.discount} off
                  </span>
                </div>
              </div>

              {/* Name & specialty */}
              <h4
                className="text-[15px] text-gray-900 mb-0.5"
                style={{ fontWeight: 600 }}
              >
                {supplier.name}
              </h4>
              <p className="text-[13px] text-gray-400 mb-3" style={{ fontWeight: 400 }}>
                {supplier.specialty}
              </p>

              {/* Location & Rating */}
              <div className="flex items-center gap-3 mb-4">
                <div className="flex items-center gap-1 text-gray-400">
                  <MapPin size={12} />
                  <span className="text-[12px]" style={{ fontWeight: 400 }}>
                    {supplier.location}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Star size={12} className="text-amber-400 fill-amber-400" />
                  <span className="text-[12px] text-gray-600" style={{ fontWeight: 500 }}>
                    {supplier.rating}
                  </span>
                </div>
              </div>

              {/* Categories */}
              <div className="flex flex-wrap gap-1.5">
                {supplier.categories.map((cat) => (
                  <span
                    key={cat}
                    className="text-[11px] text-gray-500 bg-gray-50 border border-gray-100 rounded-full px-2.5 py-1"
                    style={{ fontWeight: 500 }}
                  >
                    {cat}
                  </span>
                ))}
              </div>

              {/* Hover link */}
              <div className="mt-4 pt-3 border-t border-gray-50 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                <span className="text-[13px] text-[#1A3A6B]" style={{ fontWeight: 600 }}>
                  View Details
                </span>
                <ExternalLink size={14} className="text-[#1A3A6B]" />
              </div>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={isInView ? { opacity: 1 } : {}}
          transition={{ duration: 0.5, delay: 0.8 }}
          className="text-center mt-10"
        >
          <a
            href="#"
            // className="inline-flex items-center gap-2 text-[14px] text-[#1A3A6B] hover:text-teal-800 transition-colors"
            className="inline-flex items-center gap-2 text-[14px] text-[#1A3A6B] transition-colors"
            style={{ fontWeight: 600 }}
          >
            View All 120+ Suppliers
            <ExternalLink size={15} />
          </a>
        </motion.div>
      </div>
    </section>
  );
}
