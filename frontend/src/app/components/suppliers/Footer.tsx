import { Heart } from "lucide-react";

const footerLinks = [
  {
    title: "Program",
    links: ["Suppliers Network", "Loyalty Tiers", "Enrollment", "FAQs"],
  },
  {
    title: "Categories",
    links: ["Dental Chairs", "Imaging", "Implants", "Instruments", "CAD/CAM"],
  },
  {
    title: "Company",
    links: ["About Remedico", "Courses", "Blog", "Careers", "Contact"],
  },
  {
    title: "Support",
    links: ["Help Center", "Shipping Info", "Returns", "Privacy Policy"],
  },
];

export function Footer() {
  return (
    <footer className="bg-gray-900 pt-16 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-10 mb-12">
          {/* Brand */}
          <div className="lg:col-span-1">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center">
                <span className="text-white text-[13px]" style={{ fontWeight: 700 }}>
                  R
                </span>
              </div>
              <span
                className="text-[17px] text-white tracking-tight"
                style={{ fontWeight: 600 }}
              >
                Remedico
              </span>
            </div>
            <p className="text-[13px] text-gray-400 mb-4" style={{ lineHeight: 1.7 }}>
              Empowering dental professionals through education, community, and
              exclusive supplier partnerships.
            </p>
            <div className="flex items-center gap-3">
              {["X", "Li", "Ig", "Fb"].map((social) => (
                <a
                  key={social}
                  href="#"
                  className="w-8 h-8 rounded-lg bg-gray-800 hover:bg-gray-700 flex items-center justify-center text-gray-400 hover:text-white transition-colors text-[12px]"
                  style={{ fontWeight: 600 }}
                >
                  {social}
                </a>
              ))}
            </div>
          </div>

          {/* Links */}
          {footerLinks.map((group) => (
            <div key={group.title}>
              <h4
                className="text-[13px] text-gray-300 mb-4 tracking-wide uppercase"
                style={{ fontWeight: 600 }}
              >
                {group.title}
              </h4>
              <ul className="space-y-2.5">
                {group.links.map((link) => (
                  <li key={link}>
                    <a
                      href="#"
                      className="text-[14px] text-gray-500 hover:text-teal-400 transition-colors"
                      style={{ fontWeight: 400 }}
                    >
                      {link}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="pt-8 border-t border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-[13px] text-gray-500" style={{ fontWeight: 400 }}>
            &copy; 2026 Remedico. All rights reserved.
          </p>
          <div className="flex items-center gap-1 text-[13px] text-gray-500">
            <span>Made with</span>
            <Heart size={12} className="text-teal-500 fill-teal-500" />
            <span>for dental professionals</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
