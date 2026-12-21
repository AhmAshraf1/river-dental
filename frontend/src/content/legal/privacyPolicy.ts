import type { LegalDocument } from "./types";

// Text supplied by River Dental Training (20 Dec 2026). When the wording changes, also bump
// the version in server/src/lib/terms.ts so new acceptances record the right version.
export const privacyPolicy: LegalDocument = {
  "title": "Privacy Policy",
  "effective": "20 December 2026",
  "updated": "20 December 2026",
  "sections": [
    {
      "number": 1,
      "title": "Who we are",
      "blocks": [
        {
          "text": "This is the privacy notice of River Dental Training, the trading name of A PLUS MEDICAL GROUP LTD, a company registered in England and Wales under company number 15961673, with its registered office at 71-75 Shelton Street, Covent Garden, London, United Kingdom, WC2H 9JQ (\"River Dental Training\", \"we\", \"us\", \"our\")."
        },
        {
          "text": "River Dental Training operates an online platform through which dentists and other eligible dental professionals (\"Users\", \"Dentists\") can find and book training experiences delivered by independent training providers (\"Providers\")."
        },
        {
          "text": "This notice explains how we collect, use, share and protect personal data when you visit our website, create an account, make an enquiry, book a Training Experience, apply to become a Provider, or otherwise interact with us, whether by email, telephone, web chat or in writing."
        },
        {
          "text": "This notice applies to prospective and registered Users, Providers and their staff, and, where a Training Experience involves patient contact, to patients whose data is incidentally processed as part of that training, to the limited extent described in Section 8."
        },
        {
          "text": "River Dental Training is the data controller responsible for your personal data for the purposes of the UK General Data Protection Regulation (\"UK GDPR\") and the Data Protection Act 2018."
        }
      ]
    },
    {
      "number": 2,
      "title": "How we collect your data",
      "blocks": [
        {
          "text": "We collect personal data through:"
        },
        {
          "list": [
            "Enquiries submitted through our website forms, live chat or offline messages.",
            "Account registration and profile set-up on the Platform.",
            "Telephone and email correspondence.",
            "Bookings and purchases of Training Experiences.",
            "Provider applications, listings and onboarding documentation.",
            "Marketing sign-ups and preference updates.",
            "Referrals from other Dentists, Providers or delegates.",
            "Cookies and similar technologies used on our website (see Section 13)."
          ]
        },
        {
          "text": "Personal data may be provided to us in connection with:"
        },
        {
          "list": [
            "Finding and booking training: Dentists and Dental Care Professionals (DCPs) use the Platform to identify training that supports their Continuing Professional Development (CPD) obligations under the General Dental Council (GDC).",
            "Delivering training: Providers supply information about themselves, their staff and their courses so that Training Experiences can be listed and booked.",
            "Live-patient training days: where a Training Experience involves the assessment or treatment of a patient as part of the course, limited patient information may be processed by the Provider delivering that session, as explained in Section 8."
          ]
        }
      ]
    },
    {
      "number": 3,
      "title": "What personal data we collect",
      "blocks": [
        {
          "text": "Depending on how you interact with us, we may collect:"
        },
        {
          "list": [
            "Dentist / User data: name, GDC registration number, job title, email address, telephone number, date of birth, nationality, employer or practice details, course interest and enquiry history, bookings made, courses attended, CPD records, communication history, and payment or billing details.",
            "Provider data: business name, company registration details, contact names, professional qualifications, insurance and accreditation documents, course content and marketing materials, bank or payment details for commission settlement, and communication history.",
            "Patient data (live-patient training days only): name, contact details, relevant medical and dental history, treatment plan and clinical notes, and the name of the referring or treating clinician, processed only to the extent necessary for the specific training session.",
            "Technical and usage data: IP address, browser and device information, and website usage data collected via cookies."
          ]
        }
      ]
    },
    {
      "number": 4,
      "title": "How we use your personal data and our legal basis for doing so",
      "blocks": [
        {
          "text": "We only use personal data for the purpose for which it was collected, unless we reasonably consider that another purpose is compatible with the original purpose, or we are required or permitted by law to use it differently. Where we need to use personal data for an unrelated purpose, we will notify you and explain the legal basis that allows us to do so."
        },
        {
          "text": "Our legal bases under the UK GDPR for processing personal data are:"
        },
        {
          "list": [
            "Performance of a contract: to create and administer your account, process bookings, facilitate payments and commission settlement, and enable Providers to deliver Training Experiences.",
            "Legitimate interests: to operate, improve and promote the Platform, prevent fraud, maintain the security of our systems, and match Users with relevant Providers, provided these interests are not overridden by your own interests or fundamental rights.",
            "Legal and regulatory obligation: to maintain training and attendance records, respond to GDC or other regulatory requirements, and comply with tax, accounting and consumer protection law.",
            "Consent: where we rely on consent, for example for certain marketing communications or, where applicable, for the processing of patient data on a live-patient training day."
          ]
        }
      ]
    },
    {
      "number": 5,
      "title": "Consent",
      "blocks": [
        {
          "text": "We do not generally rely on consent as our legal basis for processing Dentist or Provider data, other than in relation to marketing communications, which you may withdraw at any time as described in Section 6."
        },
        {
          "text": "Where a Training Experience is a live-patient training day, the patient's consent to be assessed or treated as part of that training is obtained directly by the Provider delivering the session, in accordance with the Provider's own clinical and data protection obligations. River Dental Training is not the controller of that patient data except where expressly agreed in writing with the relevant Provider."
        }
      ]
    },
    {
      "number": 6,
      "title": "Marketing and your opt-out rights",
      "blocks": [
        {
          "text": "We may send you information about Training Experiences, Providers or updates to the Platform that we think may interest you. You can opt out of marketing communications or withdraw consent at any time by using the unsubscribe link in any email, through your account preferences, or by contacting us using the details in Section 15."
        },
        {
          "text": "Opting out of marketing does not affect service communications relating to a booking, account or payment you have already made."
        }
      ]
    },
    {
      "number": 7,
      "title": "What happens if you do not provide personal data",
      "blocks": [
        {
          "text": "Where we need to collect personal data to perform a contract with you, such as processing a booking or onboarding a Provider, and you do not provide the requested data, we may not be able to perform that contract or provide the relevant service. We will tell you if this is the case at the time."
        }
      ]
    },
    {
      "number": 8,
      "title": "Sharing your personal data",
      "blocks": [
        {
          "heading": "8.1 Sharing to enable training"
        },
        {
          "text": "To enable a booking, we share the User information reasonably necessary with the Provider delivering the relevant Training Experience, and we share booking and payment confirmation details with the Provider for commission settlement purposes. Providers are independently contracted businesses and, in relation to the training they deliver (including any patient data generated on a live-patient training day), act as a separate data controller responsible for their own compliance with the UK GDPR and relevant professional obligations."
        },
        {
          "heading": "8.2 Service providers"
        },
        {
          "text": "We share personal data with third-party service providers who support our operations, including:"
        },
        {
          "list": [
            "Payment service providers and card payment processors.",
            "Finance or instalment payment providers regulated by the Financial Conduct Authority (FCA), where a User chooses a payment plan.",
            "IT hosting, website and customer support providers."
          ]
        },
        {
          "text": "Any such provider is required by contract to keep personal data secure and to use it only to deliver the service they provide to us."
        },
        {
          "heading": "8.3 Other disclosures"
        },
        {
          "text": "We may also disclose personal data:"
        },
        {
          "list": [
            "In connection with the sale, merger or restructuring of our business or assets, in which case personal data may be transferred to the prospective buyer or new owner as part of that transaction.",
            "Where required by law, regulation or a competent authority, or to establish, exercise or defend legal claims.",
            "To protect the rights, property or safety of River Dental Training, our Users, Providers or others, including for the purposes of fraud prevention."
          ]
        },
        {
          "text": "We do not sell personal data to third parties, and we do not otherwise share personal data beyond what is described in this notice."
        }
      ]
    },
    {
      "number": 9,
      "title": "International transfers",
      "blocks": [
        {
          "text": "Some of our service providers may be based, or may process data, outside the UK. Where this is the case, we ensure an appropriate safeguard is in place before the transfer takes place, such as a UK adequacy regulation, the UK International Data Transfer Agreement, or the UK Addendum to the EU Standard Contractual Clauses, in accordance with the UK GDPR."
        }
      ]
    },
    {
      "number": 10,
      "title": "How we keep your data secure",
      "blocks": [
        {
          "text": "We maintain appropriate technical and organisational measures to protect personal data against unauthorised access, unlawful processing, accidental loss, destruction or damage. Electronic records are held on access-controlled systems, and any paper records are kept in lockable storage."
        },
        {
          "text": "No transmission over the internet can be guaranteed to be completely secure, and any transmission of information to our website, by email or otherwise is at your own risk. We have procedures in place to deal with any suspected personal data breach and will notify you and the Information Commissioner's Office of a breach where we are legally required to do so."
        }
      ]
    },
    {
      "number": 11,
      "title": "How long we keep your data",
      "blocks": [
        {
          "text": "We retain personal data only for as long as necessary for the purposes set out in this notice, and to meet legal, regulatory, tax or accounting requirements."
        },
        {
          "list": [
            "User / Dentist account and CPD-related records: retained for 10 years following your last interaction with the Platform, reflecting GDC training record expectations.",
            "Provider records: retained for 10 years following the end of our contractual relationship, for accounting, commission and regulatory purposes.",
            "Patient data arising from a live-patient training day: retained by the relevant Provider in accordance with GDC and NHS/private dental record-keeping requirements (generally a minimum of 11 years, or until a child patient's 25th birthday if longer). River Dental Training does not itself retain patient clinical records.",
            "General enquiry and marketing data: retained for as long as you remain subscribed, and deleted or anonymised within a reasonable period after you unsubscribe or become inactive."
          ]
        }
      ]
    },
    {
      "number": 12,
      "title": "Your rights",
      "blocks": [
        {
          "text": "Subject to applicable exemptions, you have the following rights in relation to personal data we hold about you:"
        },
        {
          "list": [
            "Right of access: to request a copy of the personal data we hold about you. Where a request is manifestly unfounded, excessive or repetitive, we may charge a reasonable administrative fee or decline to act on it, in accordance with the UK GDPR. We will otherwise respond within one month.",
            "Right of rectification: to have inaccurate or incomplete personal data corrected.",
            "Right to erasure: to ask us to delete personal data in certain circumstances, subject to our retention obligations described in Section 11.",
            "Right to restrict processing: to ask us to suspend the processing of your personal data in certain circumstances, for example while a correction request is being verified.",
            "Right to data portability: to ask us to transfer personal data you have provided to us to another organisation, or to you, in certain circumstances.",
            "Right to object: to object to processing based on legitimate interests or to direct marketing at any time.",
            "Right to withdraw consent: where we rely on consent, you may withdraw it at any time without affecting the lawfulness of processing before withdrawal."
          ]
        },
        {
          "text": "To exercise any of these rights, please contact us using the details in Section 15. We may need to verify your identity before responding."
        },
        {
          "text": "You also have the right to lodge a complaint with the Information Commissioner's Office (ICO), the UK supervisory authority for data protection, at ico.org.uk or by calling 0303 123 1113, although we would welcome the opportunity to address your concerns directly first."
        }
      ]
    },
    {
      "number": 13,
      "title": "Cookies",
      "blocks": [
        {
          "text": "Our website uses cookies and similar technologies to operate correctly, remember your preferences, and help us understand how the Platform is used so that we can improve it. Some cookies may be set by third parties, such as analytics or advertising partners, over which we have no direct control."
        },
        {
          "text": "You can manage or disable cookies through your browser settings at any time. Disabling certain cookies may affect the functionality of parts of our website. Further detail is available in our separate Cookie Policy, where published."
        }
      ]
    },
    {
      "number": 14,
      "title": "Children's data",
      "blocks": [
        {
          "text": "Our Platform is intended for use by dental professionals and businesses and is not directed at children. We do not knowingly collect personal data from children. Where personal data relating to a child patient arises on a live-patient training day, it is processed by the relevant Provider in accordance with Section 8 and applicable safeguarding and clinical record-keeping requirements."
        }
      ]
    },
    {
      "number": 15,
      "title": "How to contact us",
      "blocks": [
        {
          "text": "If your personal details change, or you believe any information we hold about you is inaccurate, or you wish to exercise any of the rights set out in Section 12, please contact us:"
        },
        {
          "list": [
            "By email at: team@riverdentaltraining.co.uk",
            "By post at: River Dental Training, 71-75 Shelton Street, Covent Garden, London, United Kingdom, WC2H 9JQ"
          ]
        }
      ]
    },
    {
      "number": 16,
      "title": "Changes to this privacy notice",
      "blocks": [
        {
          "text": "We may update this privacy notice from time to time to reflect changes in our practices or legal requirements. Where changes are material, we will notify you by a notice on the Platform or by email, as appropriate. The \"Last Updated\" date at the top of this notice shows when it was last revised."
        }
      ]
    }
  ],
  "company": [
    "River Dental Training",
    "A trading name of A PLUS MEDICAL GROUP LTD",
    "Company Registration Number: 15961673 (England and Wales)",
    "Registered Office: 71-75 Shelton Street, Covent Garden, London, United Kingdom, WC2H 9JQ",
    "Website: https://riverdentaltraining.co.uk",
    "Email: team@riverdentaltraining.co.uk"
  ]
};
