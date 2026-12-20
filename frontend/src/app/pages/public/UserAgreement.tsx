import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import {
  ChevronRight, FileText, Shield, AlertTriangle,
  CreditCard, Award, Users, Lock, Scale, Clock, RefreshCw, Globe,
} from "lucide-react";

// ── TOC sections ─────────────────────────────────────────────────────────────
const SECTIONS = [
  { id: "overview",      label: "Overview & Acceptance",      icon: FileText     },
  { id: "account",       label: "Account & Registration",     icon: Users        },
  { id: "fees",          label: "Fees & Payment",             icon: CreditCard   },
  { id: "cancellation",  label: "Cancellation & Rescheduling",icon: RefreshCw    },
  { id: "website",       label: "Website Use",                icon: Globe        },
  { id: "privacy",       label: "Privacy & Data",             icon: Lock         },
  { id: "copyright",     label: "Copyright (DMCA)",           icon: Shield       },
  { id: "liability",     label: "Liability & Disclaimers",    icon: AlertTriangle},
  { id: "term",          label: "Term & Termination",         icon: Clock        },
  { id: "general",       label: "General Provisions",         icon: Scale        }
];

// ── Reusable sub-components ───────────────────────────────────────────────────
function SectionBlock({
  id, number, title, icon: Icon, children,
}: {
  id: string; number: string; title: string;
  icon: React.ElementType; children: React.ReactNode;
}) {
  return (
    <div id={id} className="scroll-mt-28 mb-12">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: "#EEF2FF" }}>
          <Icon size={16} style={{ color: "#1A3A6B" }} />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest"
            style={{ color: "#1E3A8A" }}>
            Section {number}
          </p>
          <h2 className="text-lg font-bold leading-tight"
            style={{ color: "#0A1628", letterSpacing: "-0.02em" }}>
            {title}
          </h2>
        </div>
      </div>
      <div className="text-sm leading-relaxed space-y-3" style={{ color: "#4B5563" }}>
        {children}
      </div>
      <div className="mt-8 h-px"
        style={{ background: "linear-gradient(to right, #E5E7EB, transparent)" }} />
    </div>
  );
}

function Clause({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="flex-shrink-0 w-1.5 h-1.5 rounded-full mt-2"
        style={{ background: "#1E3A8A" }} />
      <p>{children}</p>
    </div>
  );
}

function SubHeading({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-semibold pt-2" style={{ color: "#0A1628" }}>{children}</p>
  );
}

function HighlightBox({
  variant = "info", children,
}: {
  variant?: "info" | "warning" | "success"; children: React.ReactNode;
}) {
  const styles = {
    info:    { bg: "#EEF2FF", border: "#C7D2FE", color: "#1E3A8A", icon: Shield       },
    warning: { bg: "#FFFBEB", border: "#FDE68A", color: "#92400E", icon: AlertTriangle },
    success: { bg: "#F0FDF4", border: "#BBF7D0", color: "#166534", icon: Award        },
  }[variant];
  const Icon = styles.icon;
  return (
    <div className="flex gap-3 p-4 rounded-xl my-2"
      style={{ background: styles.bg, border: `1px solid ${styles.border}` }}>
      <Icon size={15} className="flex-shrink-0 mt-0.5" style={{ color: styles.color }} />
      <p className="text-sm leading-relaxed" style={{ color: styles.color }}>{children}</p>
    </div>
  );
}

// ── Main page component ───────────────────────────────────────────────────────
export default function UserAgreement() {
  const navigate = useNavigate();
  const [activeSection, setActive] = useState("overview");
  const [tocOpen, setTocOpen]       = useState(false);
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    observerRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); });
      },
      { rootMargin: "-20% 0px -70% 0px" }
    );
    SECTIONS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observerRef.current?.observe(el);
    });
    return () => observerRef.current?.disconnect();
  }, []);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTocOpen(false);
  };

  return (
    <div style={{ background: "#FAFBFF", minHeight: "100vh" }}>

      {/* ── Hero ── */}
      <section className="py-16 px-6" style={{
        background: "linear-gradient(135deg, #0A1628 0%, #1A3A6B 100%)",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
      }}>
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold mb-5"
            style={{ background: "#FAFBFF", color: "#1A3A6B", border: "1px solid rgba(201,168,76,0.3)" }}>
            <FileText size={12} /> Legal Document
          </div>
          <h1 className="text-white mb-3"
            style={{ fontSize: "clamp(1.8rem,4vw,2.8rem)", fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1.15 }}>
            User Agreement &amp; Terms of Service
          </h1>
          <p className="text-base mb-6"
            style={{ color: "rgba(255,255,255,0.6)", maxWidth: "560px", lineHeight: 1.7 }}>
            This Agreement governs your use of the River Dental Education website, platform, and all training programs and services. Please read it carefully before registering or enrolling.
          </p>
          <div className="flex flex-wrap gap-4 text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>
            <span className="flex items-center gap-1.5"><Clock size={12} /> Last updated: March 2026</span>
          </div>
        </div>
      </section>

      {/* ── Mobile TOC ── */}
      <div className="lg:hidden sticky top-16 z-30 px-4 py-3"
        style={{ background: "white", borderBottom: "1px solid #E5E7EB" }}>
        <button
          onClick={() => setTocOpen(!tocOpen)}
          className="flex items-center justify-between w-full text-sm font-semibold px-4 py-2.5 rounded-xl"
          style={{ background: "#F3F4F6", color: "#0A1628" }}
        >
          <span className="flex items-center gap-2">
            <FileText size={14} style={{ color: "#1A3A6B" }} />
            Table of Contents
          </span>
          <ChevronRight size={16} style={{
            color: "#9CA3AF",
            transform: tocOpen ? "rotate(90deg)" : "none",
            transition: "transform 0.2s",
          }} />
        </button>
        {tocOpen && (
          <div className="mt-2 rounded-xl overflow-hidden border" style={{ borderColor: "#E5E7EB" }}>
            {SECTIONS.map(({ id, label }, i) => (
              <button key={id} onClick={() => scrollTo(id)}
                className="flex items-center gap-2 w-full text-left px-4 py-2.5 text-sm border-b transition-colors"
                style={{
                  borderColor: "#F3F4F6",
                  color: activeSection === id ? "#1A3A6B" : "#4B5563",
                  background: activeSection === id ? "#EEF2FF" : "white",
                  fontWeight: activeSection === id ? 600 : 400,
                }}>
                <span className="text-xs font-mono flex-shrink-0" style={{ color: "#C9A84C", minWidth: 20 }}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Layout: sidebar + content ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:grid lg:grid-cols-[260px_1fr] lg:gap-12">

        {/* Desktop sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 rounded-2xl overflow-hidden border" style={{ borderColor: "#E5E7EB", background: "white" }}>
            <div className="px-5 py-4 border-b" style={{ borderColor: "#F3F4F6", background: "#F8F9FB" }}>
              <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "#9CA3AF" }}>Contents</p>
            </div>
            <nav className="py-2">
              {SECTIONS.map(({ id, label, icon: Icon }, i) => (
                <button key={id} onClick={() => scrollTo(id)}
                  className="flex items-center gap-2.5 w-full text-left px-4 py-2.5 text-xs transition-all"
                  style={{
                    color:      activeSection === id ? "#1A3A6B" : "#6B7280",
                    background: activeSection === id ? "#EEF2FF" : "transparent",
                    fontWeight: activeSection === id ? 600 : 400,
                    borderLeft: activeSection === id ? "3px solid #1A3A6B" : "3px solid transparent",
                  }}>
                  <span className="font-mono text-xs flex-shrink-0" style={{ color: "#1A3A6B", minWidth: 18 }}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <Icon size={12} className="flex-shrink-0" style={{ opacity: 0.6 }} />
                  <span className="leading-tight">{label}</span>
                </button>
              ))}
            </nav>
          </div>
        </aside>

        {/* ── Article ── */}
        <article className="bg-white rounded-2xl border p-8 sm:p-10" style={{ borderColor: "#E5E7EB" }}>

          {/* Preamble */}
          <div className="p-5 rounded-xl mb-10" style={{ background: "#F8F9FB", border: "1px solid #E5E7EB" }}>
            <p className="text-sm leading-relaxed" style={{ color: "#4B5563" }}>
              This User Agreement ("Agreement") is between <strong style={{ color: "#0A1628" }}>River Dental Education</strong> and the person or organization that clicks "AGREE" or enrolls in any service ("you"). It governs your use of the River Dental Education website and all associated products, services, and programs. By proceeding, you confirm you have read and agree to every term below.
            </p>
          </div>

          {/* ── 01 Overview & Acceptance ── */}
          <SectionBlock id="overview" number="01" title="Overview & Acceptance" icon={FileText}>
            <Clause>
              By clicking "AGREE," creating an account, or enrolling in any program, you agree to comply with all terms of this Agreement.
            </Clause>
            <Clause>
              River Dental Education may update this Agreement from time to time. Changes will be posted on the website at least <strong>30 days before they take effect</strong> — unless a shorter period is required by law or an urgent business need. Your continued use of the platform after any change constitutes your acceptance.
            </Clause>
            <Clause>
              If you are registering on behalf of an organization, you confirm you have the authority to bind that organization to these terms.
            </Clause>
            <HighlightBox variant="info">
              You are responsible for reviewing this Agreement regularly. Lack of notification does not exempt you from being bound by updates once posted.
            </HighlightBox>
          </SectionBlock>

          {/* ── 02 Account & Registration ── */}
          <SectionBlock id="account" number="02" title="Account & Registration" icon={Users}>
            <Clause>
              To access platform features — including uploading, downloading, and streaming content — you must register and create a personal account ("Account") by providing accurate and complete information, including your name, address, payment details, and email address ("Practice Information").
            </Clause>
            <Clause>
              You agree to keep your Practice Information current and notify River Dental Education immediately of any changes.
            </Clause>
            <Clause>
              Your Account is personal to you. You may not share it or allow others to use it. You are solely responsible for all activity carried out under your Account.
            </Clause>
            <Clause>
              Keep your email and password confidential. You agree to indemnify River Dental Education against any losses arising from unauthorized use of your credentials.
            </Clause>
            <Clause>
              You agree to enter accurate information into your user profile. River Dental Education may verify your credentials and suspend or terminate accounts found to contain false information.
            </Clause>
            <HighlightBox variant="warning">
              Sharing account access with non-members is a material breach of this Agreement and may result in penalties, additional fees, and immediate account suspension.
            </HighlightBox>
          </SectionBlock>

          {/* ── 03 Fees & Payment ── */}
          <SectionBlock id="fees" number="03" title="Fees & Payment" icon={CreditCard}>
            <SubHeading>General Fees</SubHeading>
            <Clause>
              All fees are listed on the enrollment page and are billed in <strong>US Dollars (USD)</strong>. River Dental Education is not responsible for exchange rate differences or third-party transaction charges.
            </Clause>
            <Clause>
              Fees may be updated at any time. Changes apply immediately to new enrollments and at renewal for active programs.
            </Clause>

            <SubHeading>Clinical Training Program - Payment Schedule</SubHeading>
            <Clause>
              <strong>At registration:</strong> A non-refundable deposit of <strong>$500</strong> is due to confirm your seat.
            </Clause>
            <Clause>
              <strong>120 days before program start:</strong> 50% of remaining balance is due.
            </Clause>
            <Clause>
              <strong>60 days before program start:</strong> Full remaining balance is due.
            </Clause>

            <SubHeading>Customized Training Programms - Payment</SubHeading>
            <Clause>
              A tailored payment schedule is outlined in your program agreement. A minimum non-refundable <strong>$500 deposit</strong> is required at signing, with remaining milestones tied to the agreed delivery scope.
            </Clause>

            <SubHeading>Accepted Payment Methods</SubHeading>
            <Clause>
              <strong>Credit & debit cards </strong>- charged automatically for all applicable fees.
            </Clause>
            <Clause>
              <strong>Bank transfers (Wire/ACH) </strong>- accepted for clinical and customized training programs. Payment must clear before access or materials are released. Contact us for transfer details.
            </Clause>
            <Clause>
              <strong>Institutional invoicing & purchase </strong>- available for group or corporate training engagements upon prior written agreement.
            </Clause>
            <Clause>
              Checks and cash are not accepted. You are responsible for keeping your payment method current; RIVER Dental Education is not liable for interruptions caused by expired or invalid payment details.
            </Clause>
            <Clause>
              You are solely responsible for any applicable taxes unless a valid tax exemption certificate is provided.
            </Clause>
            <Clause>
              Recurring access renews annually. To cancel auto-renewal, notify us in writing at least <strong>30 days</strong> before the renewal date.
            </Clause>

            <SubHeading>Non-Payment</SubHeading>
            <Clause>
              Missed payments, chargebacks, or disputes may result in immediate suspension of access to all programs and services. If unresolved within <strong>45 days</strong> , account data may be permanently deleted and legal action may be pursued.
            </Clause>
          </SectionBlock>

          {/* ── 04 Cancellation & Rescheduling ── */}
          <SectionBlock id="cancellation" number="04" title="Cancellation & Rescheduling" icon={RefreshCw}>
            <SubHeading>Membership Cancellations</SubHeading>
            <Clause>
              Cancelling during an active term constitutes a material breach. All remaining fees for that term become immediately due. <strong> Membership fees are non-refundable.</strong>
            </Clause>

            <SubHeading>Clinical Training Program & Event Cancellations</SubHeading>
            <Clause>
              <strong>60+ days before start:</strong> Full refund, excluding the non-refundable $500 deposit.
            </Clause>
            <Clause>
              <strong>Less than 60 days before start:</strong> No refund. All fees are forfeited.
            </Clause>
            <Clause>
              <strong>Cancelled by River Dental Education:</strong> You will be offered an alternative date. If none is agreed upon, a full refund - including the $500 deposit - will be issued.
            </Clause>
            <Clause>
              <strong>No-shows</strong> are not eligible for a refund or rescheduling.
            </Clause>

            <SubHeading>Customized Training Program Cancellations</SubHeading>
              <Clause>
                Cancellations are governed by your program agreement. Any costs already incurred - including preparations, facilities, materials, or travel - may be deducted from any eligible refund.
              </Clause>

            <SubHeading>Refund Processing & Transaction Fees</SubHeading>
            <Clause>
              All eligible refunds are processed to the original payment method within <strong> 10-14 business days</strong> of approval.
            </Clause>
            <Clause>
            Any fees charged by banks, payment processors, or third-party platforms — including wire transfer fees, currency conversion charges, and card processing fees — will be deducted from the refund amount. River Dental Education bears no responsibility for such deductions.
            </Clause>
            <Clause>
            The refunded amount reflects the net sum received by River Dental Education after any transaction fees, not the gross amount originally paid.
            </Clause>
            
            <SubHeading>Rescheduling</SubHeading>
            <Clause>
              Rescheduling is permitted up to <strong>30 days before</strong> the program start date. Requests within 30 days are not accepted.
            </Clause>
            <Clause>
              Your $500 deposit carries forward as a credit toward the new date, valid for <strong>one calendar year</strong> from the original order. Unused credits are forfeited.
            </Clause>
            <Clause>
            All other fees are subject to the cancellation policy above and are not automatically transferred.
            </Clause>
            <Clause>
            Rescheduling for customized programs requires mutual written agreement.
            </Clause>

            <SubHeading>How to Cancel</SubHeading>
            <Clause>
              <strong>Members:</strong> Contact your Customer Success Manager via your account dashboard, or by phone.
            </Clause>
            <Clause>
              <strong>Non-members & customized training clients</strong>: Email <strong>team@riverdentaltraining.co.uk</strong> or contact your program coordinator.
            </Clause>

            <HighlightBox variant="warning">
              All cancellation requests must be submitted in writing. The date River Dental Education receives your written request determines refund eligibility.
            </HighlightBox>

            <HighlightBox variant="info">
            Refunds are issued net of all bank, payment processor, and third-party transaction fees. River Dental Education holds no liability for any amount withheld by financial institutions during the refund process.
            </HighlightBox>

            <HighlightBox variant="info">
            For bank transfers, institutional invoicing, or custom payment plans, contact <strong>team@riverdentaltraining.co.uk</strong> before enrolling to confirm terms in writing.
            </HighlightBox>
          </SectionBlock>

          {/* ── 05 Website Use ── */}
          <SectionBlock id="website" number="05" title="Website Use" icon={Globe}>
            <SubHeading>Platform Content</SubHeading>
            <Clause>
              The website includes educational materials, streaming video, discussion boards, and a blog ("River Dental Online"). Access is subject to payment of applicable fees and compliance with this Agreement.
            </Clause>
            <Clause>
              Stock photographs and video content ("Stock Material") are owned by River Dental Education or its licensors. If you have paid applicable fees, you are granted a limited, non-exclusive, non-transferable license to use Stock Material at your dental office solely to assist patient consultations — and only in the format provided, without modification.
            </Clause>

            <SubHeading>Your Postings & Commentary</SubHeading>
            <Clause>
              You may submit text, photos, videos, and comments ("Postings" and "Commentary") to the platform. By doing so, you grant River Dental Education a worldwide, royalty-free, irrevocable license to use, reproduce, and distribute that content for its business purposes.
            </Clause>
            <Clause>
              You must have all necessary rights before submitting any content. Do not post material that is illegal, hateful, obscene, copyrighted by a third party without permission, or that contains identifiable patient health information (PHI).
            </Clause>
            <Clause>
              River Dental Education may remove any content at any time and for any reason, without notice.
            </Clause>

            <SubHeading>Prohibited Activities</SubHeading>
            <Clause>Do not use bots, spiders, scrapers, or other automated tools to access the website.</Clause>
            <Clause>Do not attempt to circumvent any security feature, impersonate other users, or interfere with others' use of the platform.</Clause>
            <Clause>Do not redistribute, resell, or frame any part of the website or its content.</Clause>
            <Clause>Do not provide account access to non-members — this is a material breach of this Agreement.</Clause>

            <SubHeading>External Links</SubHeading>
            <Clause>
              Links to third-party websites are provided for convenience only. River Dental Education does not endorse or take responsibility for content on external sites. Your use of those sites is at your own risk.
            </Clause>

            <HighlightBox variant="info">
              Content on the platform — including Commentary and Postings by other users — may be inaccurate or incomplete. Do not rely on it as sole professional guidance.
            </HighlightBox>
          </SectionBlock>

          {/* ── 06 Privacy & Data ── */}
          <SectionBlock id="privacy" number="06" title="Privacy & Data" icon={Lock}>
            <SubHeading>What We Collect</SubHeading>
            <Clause>
              <strong>Automatically:</strong> IP address, browser type, operating system, pages visited, and session duration — used to monitor usage and improve performance.
            </Clause>
            <Clause>
              <strong>From you directly:</strong> Name, email, phone number, postal address, payment details, and any content you submit. This includes registration data, email correspondence, and uploaded content.
            </Clause>
            <Clause>
              Cookies are used to maintain your session and preferences. You can block cookies in your browser settings, but some platform features may not work as a result.
            </Clause>

            <SubHeading>How We Use It</SubHeading>
            <Clause>To deliver and improve services, process payments, and communicate with you about your account.</Clause>
            <Clause>To personalize your experience and send relevant updates or promotional offers (which you can opt out of at any time).</Clause>
            <Clause>River Dental Education does <strong>not sell your personal information</strong> to third parties.</Clause>
            <Clause>
              Information may be shared with service providers (e.g., payment processors, email delivery) who are contractually bound to protect it, and only as needed to operate the platform.
            </Clause>
            <Clause>
              River Dental Education may disclose your information if required by law, court order, or to protect its rights and the safety of users.
            </Clause>
            <Clause>
              By providing your phone number and opting in to SMS, you consent to receive text messages from River Dental Education. Reply STOP to opt out at any time. SMS opt-in data is not shared with third parties.
            </Clause>
            <Clause>
              Voice and video calls may be recorded for quality assurance and training. You will be notified before any recording begins.
            </Clause>

            <SubHeading>Children's Privacy</SubHeading>
            <Clause>
              This platform is for healthcare professionals only. River Dental Education does not knowingly collect information from anyone under 13. If discovered, such data will be deleted promptly.
            </Clause>

            <SubHeading>Security</SubHeading>
            <Clause>
              River Dental Education uses industry-standard security practices to protect your data. However, no system is 100% secure, and transmission of data over the internet carries inherent risk. You accept that risk by using the platform.
            </Clause>

            <HighlightBox variant="info">
              River Dental Education is not a HIPAA-covered entity. Do not submit individually identifiable patient health information (PHI) to the platform.
            </HighlightBox>
          </SectionBlock>

          {/* ── 07 Copyright (DMCA) ── */}
          <SectionBlock id="copyright" number="07" title="Copyright (DMCA)" icon={Shield}>
            <Clause>
              River Dental Education respects intellectual property rights and does not permit copyright infringement on its platform. Infringing content will be removed without notice.
            </Clause>
            <Clause>
              If you believe content on the platform infringes your copyright, submit a written notice to our contact form at <a href="/about" style={{ color: "#1A3A6B", fontWeight: 600 }}>About Us</a> Page and we will contact you as soon as poosible.
            </Clause>
          </SectionBlock>

          {/* ── 08 Liability & Disclaimers ── */}
          <SectionBlock id="liability" number="08" title="Liability & Disclaimers" icon={AlertTriangle}>
            <SubHeading>Disclaimer of Warranties</SubHeading>
            <Clause>
              The website and all services are provided <strong>"as is"</strong> without any warranty, express or implied, including warranties of merchantability, fitness for a particular purpose, or non-infringement.
            </Clause>
            <Clause>
              You acknowledge that you are solely responsible for maintaining the knowledge and training required to operate your dental practice. River Dental Education's content supplements — but does not replace — your own professional judgment and qualifications.
            </Clause>

            <SubHeading>Limitation of Liability</SubHeading>
            <Clause>
              River Dental Education is not liable for any indirect, special, incidental, consequential, or punitive damages arising from your use of the platform or services.
            </Clause>
            <Clause>
              River Dental Education's total liability under this Agreement is capped at <strong>$1,000 USD</strong>. Some jurisdictions do not allow such limits, so this cap may not apply to you.
            </Clause>

            <SubHeading>Release</SubHeading>
            <Clause>
              Any dispute you have with other platform users — including disputes over Postings or Commentary — is solely between you and that user. You release River Dental Education and its affiliates from all claims, losses, and liabilities arising from such disputes.
            </Clause>

            <HighlightBox variant="warning">
              Nothing in this Agreement limits liability that cannot be excluded by law, including liability for death or personal injury caused by negligence or fraudulent misrepresentation.
            </HighlightBox>
          </SectionBlock>

          {/* ── 09 Term & Termination ── */}
          <SectionBlock id="term" number="09" title="Term & Termination" icon={Clock}>
            <Clause>
              This Agreement remains in effect for as long as River Dental Education provides services to you.
            </Clause>
            <Clause>
              River Dental Education may terminate this Agreement at any time, with or without notice and with or without cause.
            </Clause>
            <Clause>
              Termination does not release you from outstanding payment obligations or liability for any prior breach.
            </Clause>
            <Clause>
              If your account is suspended or cancelled, you must resolve all outstanding issues before River Dental Education will reinstate your access.
            </Clause>
            <Clause>
              Any provisions that by their nature should survive termination — including payment obligations, liability clauses, and intellectual property rights — will continue to apply after this Agreement ends.
            </Clause>
            <HighlightBox variant="info">
              Any legal claim you have against River Dental Education must be brought within <strong>one year</strong> of the event giving rise to that claim. Claims filed after that window are permanently barred.
            </HighlightBox>
          </SectionBlock>

          {/* ── 10 General Provisions ── */}
          <SectionBlock id="general" number="10" title="General Provisions" icon={Scale}>
            <Clause>
              <strong>Governing Law:</strong> This Agreement is governed by the laws of England and Wales. The courts of England and Wales have sole and exclusive jurisdiction over any disputes.
            </Clause>
            <Clause>
              <strong>Assignment:</strong> You may not assign your rights under this Agreement without River Dental Education's prior written consent. River Dental Education may assign its rights without notice.
            </Clause>
            <Clause>
              <strong>Entire Agreement:</strong> This Agreement is the complete and exclusive agreement between you and River Dental Education on this subject matter and supersedes all prior communications or agreements.
            </Clause>
            <Clause>
              <strong>Severability:</strong> If any part of this Agreement is found to be unenforceable, the rest remains in full force.
            </Clause>
            <Clause>
              <strong>No Waiver:</strong> River Dental Education's failure to enforce any right does not constitute a waiver of that right.
            </Clause>
            <Clause>
              <strong>Indemnification:</strong> You agree to defend and hold River Dental Education harmless from any third-party claims arising from your breach of this Agreement, violation of any law, or infringement of any third-party right.
            </Clause>
          </SectionBlock>
        </article>
      </div>
    </div>
  );
}