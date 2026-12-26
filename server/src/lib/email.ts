import { Resend } from "resend";
import { keepAlive } from "./keepAlive";

// Created lazily: on Cloudflare Workers secrets are only available during a request.
let resend: Resend | null = null;
function getResend(): Resend {
  if (!resend) resend = new Resend(process.env.RESEND_API_KEY);
  return resend;
}

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail(payload: EmailPayload) {
  // keepAlive: callers often fire-and-forget; keep the Worker alive until it is sent
  return keepAlive(deliver(payload));
}

async function deliver(payload: EmailPayload) {
  try {
    if (!payload.to) { console.error("[Email error] no recipient (is ADMIN_EMAIL set?)", payload.subject); return null; }
    const result = await getResend().emails.send({
      from: process.env.FROM_EMAIL ?? "no-reply@riverdental.com",
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
    });
    // Resend reports failures in the result (it does not throw), so log them
    if ((result as { error?: unknown })?.error) {
      console.error("[Email error]", JSON.stringify({ subject: payload.subject, error: (result as { error?: unknown }).error }));
    } else {
      console.log("[Email sent]", JSON.stringify({ subject: payload.subject, id: (result as { data?: { id?: string } })?.data?.id }));
    }
    return result;
  } catch (err) {
    // Non-fatal — log but don't crash the request
    console.error("[Email error]", err);
    return null;
  }
}

// ── Templates ──────────────────────────────

export const templates = {

  applicationReceived: (firstName: string, procedure: string) => ({
    subject: "Your River Dental Training Application — Received",
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
        <h2 style="color:#0A1628;">Hi Dr. ${firstName},</h2>
        <p style="color:#4B5563;line-height:1.7;">
          Your application for <strong>${procedure}</strong> has been received successfully.
        </p>
        <p style="color:#4B5563;line-height:1.7;">
          Our clinical team reviews all applications within <strong>48 hours</strong>.
          You'll receive a follow-up at this email address with next steps.
        </p>
        <div style="background:#F5F7FA;border-radius:12px;padding:20px;margin:24px 0;">
          <p style="margin:0;font-size:13px;color:#9CA3AF;">What happens next</p>
          <ol style="color:#374151;font-size:14px;line-height:2;">
            <li>Clinical team reviews your application (48hrs)</li>
            <li>You receive a program proposal by email</li>
            <li>Upon approval — payment & portal access instructions</li>
          </ol>
        </div>
        <p style="color:#9CA3AF;font-size:12px;">— River Dental Training Team</p>
      </div>
    `,
  }),

  adminNewLead: (data: {
    name: string;
    email: string;
    procedure: string;
    destination: string;
    experience: string;
    type: string;
    funded: string;
    budget?: number;
    currency?: string;
    repCode?: string;
  }) => ({
    subject: `New Application — ${data.name} | ${data.procedure}`,
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
        <h2 style="color:#0A1628;">New Application Received</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          ${Object.entries(data).map(([k, v]) => v ? `
            <tr style="border-bottom:1px solid #F3F4F6;">
              <td style="padding:8px 0;color:#9CA3AF;width:140px;">${k}</td>
              <td style="padding:8px 0;color:#0A1628;font-weight:500;">${v}</td>
            </tr>` : "").join("")}
        </table>
        <a href="${process.env.CLIENT_URL}/admin/leads"
           style="display:inline-block;margin-top:24px;padding:12px 24px;background:#1A3A6B;color:white;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
          Review in Admin Panel →
        </a>
      </div>
    `,
  }),

  dsoConsultationReceived: (orgName: string, contactName: string) => ({
    subject: `New DSO Consultation Request — ${orgName}`,
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
        <h2 style="color:#0A1628;">New DSO Consultation</h2>
        <p style="color:#4B5563;">
          <strong>${contactName}</strong> from <strong>${orgName}</strong> has submitted a consultation request.
        </p>
        <a href="${process.env.CLIENT_URL}/admin/leads"
           style="display:inline-block;margin-top:24px;padding:12px 24px;background:#1A3A6B;color:white;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
          View in Admin Panel →
        </a>
      </div>
    `,
  }),


  contactMessageReceived: (
    fullName: string,
    email:    string,
    subject:  string,
    message:  string,
  ) => ({
    subject: `New Contact Message — ${subject} | ${fullName}`,
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
        <h2 style="color:#0A1628;">New Contact Message</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:24px;">
          <tr style="border-bottom:1px solid #F3F4F6;">
            <td style="padding:8px 0;color:#9CA3AF;width:120px;">From</td>
            <td style="padding:8px 0;color:#0A1628;font-weight:500;">${fullName}</td>
          </tr>
          <tr style="border-bottom:1px solid #F3F4F6;">
            <td style="padding:8px 0;color:#9CA3AF;">Email</td>
            <td style="padding:8px 0;color:#0A1628;font-weight:500;">${email}</td>
          </tr>
          <tr style="border-bottom:1px solid #F3F4F6;">
            <td style="padding:8px 0;color:#9CA3AF;">Subject</td>
            <td style="padding:8px 0;color:#0A1628;font-weight:500;">${subject}</td>
          </tr>
        </table>
        <div style="background:#F5F7FA;border-radius:12px;padding:20px;margin-bottom:24px;">
          <p style="margin:0 0 8px;font-size:12px;color:#9CA3AF;text-transform:uppercase;letter-spacing:0.08em;">Message</p>
          <p style="margin:0;font-size:14px;color:#374151;line-height:1.8;">${message}</p>
        </div>
        <a href="${process.env.CLIENT_URL}/admin/leads"
           style="display:inline-block;padding:12px 24px;background:#1A3A6B;color:white;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
          View in Admin Panel →
        </a>
      </div>
    `,
  }),


  welcomeEmail: (firstName: string, role: string) => ({
    subject: "Welcome to River Dental Training — Your Account is Ready",
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
        <h2 style="color:#0A1628;margin-bottom:4px;">Welcome, ${firstName}! 👋</h2>
        <p style="color:#4B5563;font-size:14px;margin-bottom:24px;">
          Your River Dental Training account has been created as a
          <strong style="color:#1A3A6B;">${role === "dso" ? "DSO" : "Dentist"}</strong>.
          You're now part of a global network of clinical education.
        </p>

        <div style="background:#EEF2FF;border-radius:12px;padding:20px;margin-bottom:24px;">
          <p style="margin:0 0 12px;font-size:12px;color:#6B7280;font-weight:700;
                    text-transform:uppercase;letter-spacing:0.08em;">What to do next</p>
          <ol style="margin:0;padding-left:20px;color:#374151;font-size:14px;line-height:2;">
            <li>Sign in to your portal at <a href="${process.env.CLIENT_URL}/login"
                style="color:#1A3A6B;font-weight:600;">${(process.env.CLIENT_URL ?? "").replace(/^https?:\/\//, "").replace(/\/+$/, "")}/login</a></li>
            <li>Complete your profile</li>
            <li>${role === "dso"
              ? 'Book a DSO consultation to design your team training plan'
              : 'Apply for a clinical training program'}</li>
          </ol>
        </div>

        <a href="${process.env.CLIENT_URL}/login"
           style="display:inline-block;padding:13px 28px;background:#1A3A6B;color:white;
                  border-radius:10px;text-decoration:none;font-weight:700;font-size:14px;">
          Sign In to Your Portal →
        </a>

        <p style="color:#9CA3AF;font-size:12px;margin-top:32px;">
          If you didn't create this account, please contact us at
          <a href="mailto:team@riverdentaltraining.co.uk" style="color:#1A3A6B;">team@riverdentaltraining.co.uk</a>
        </p>
        <p style="color:#9CA3AF;font-size:12px;">— The River Dental Training Team</p>
      </div>
    `,
  }),

// ── Provider dashboard notifications ──────────────────────
 
providerNewRequest: (providerName: string, specialty: string) => ({
  subject: `New Training Request Routed to You — ${specialty}`,
  html: `
    <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
      <h2 style="color:#0A1628;">Hi ${providerName},</h2>
      <p style="color:#4B5563;line-height:1.7;">
        A new training request matching your specialty (<strong>${specialty}</strong>) has been
        routed to you by the River Dental Training admin team.
      </p>
      <p style="color:#4B5563;line-height:1.7;">
        Log in to your provider dashboard to review the request and submit a proposal.
      </p>
      <a href="${process.env.CLIENT_URL}/provider"
         style="display:inline-block;margin-top:24px;padding:12px 24px;background:#1A3A6B;color:white;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
        View Request →
      </a>
      <p style="color:#9CA3AF;font-size:12px;margin-top:32px;">— River Dental Training Team</p>
    </div>
  `,
}),

providerProposalDecision: (providerName: string, decision: "approved" | "rejected", note?: string) => ({
  subject: decision === "approved"
    ? "Your Proposal Was Approved — Sent to Applicant"
    : "Update on Your Submitted Proposal",
  html: `
    <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
      <h2 style="color:#0A1628;">Hi ${providerName},</h2>
      ${decision === "approved" ? `
      <p style="color:#4B5563;line-height:1.7;">
        Good news — your proposal has been approved by our admin team and has been sent on to
        the applicant for their decision. We'll notify you as soon as they respond.
      </p>` : `
      <p style="color:#4B5563;line-height:1.7;">
        Your proposal was not approved to move forward at this time.
        ${note ? `<br/><br/><strong>Admin note:</strong> ${note}` : ""}
      </p>`}
      <a href="${process.env.CLIENT_URL}/provider"
         style="display:inline-block;margin-top:24px;padding:12px 24px;background:#1A3A6B;color:white;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
        View in Provider Dashboard →
      </a>
      <p style="color:#9CA3AF;font-size:12px;margin-top:32px;">— River Dental Training Team</p>
    </div>
  `,
}),

providerProjectCancelled: (providerName: string, reason: string) => ({
  subject: "Project Update — Cancelled",
  html: `
    <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
      <h2 style="color:#0A1628;">Hi ${providerName},</h2>
      <p style="color:#4B5563;line-height:1.7;">
        A project on your dashboard has been cancelled.
      </p>
      <div style="background:#FEF2F2;border-radius:12px;padding:16px 20px;margin:20px 0;border:1px solid #FECACA;">
        <p style="margin:0;font-size:13px;color:#9CA3AF;">Reason</p>
        <p style="margin:4px 0 0;font-size:14px;color:#374151;">${reason}</p>
      </div>
      <a href="${process.env.CLIENT_URL}/provider/history"
         style="display:inline-block;margin-top:12px;padding:12px 24px;background:#1A3A6B;color:white;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
        View in Provider Dashboard →
      </a>
      <p style="color:#9CA3AF;font-size:12px;margin-top:32px;">— River Dental Training Team</p>
    </div>
  `,
}),

  // ── Provider onboarding notifications ──────────────────────

  providerApplicationReceived: (name: string, reference: string) => ({
    subject: "Your River Dental Training Provider Application — Received",
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
        <h2 style="color:#0A1628;">Hi ${name},</h2>
        <p style="color:#4B5563;line-height:1.7;">
          Thank you for applying to join the River Dental Training partner network. Your application has been received
          and our partnerships team will review it within <strong>48 hours</strong>.
        </p>
        <div style="background:#F5F7FA;border-radius:12px;padding:16px 20px;margin:24px 0;">
          <p style="margin:0;font-size:13px;color:#9CA3AF;">Reference</p>
          <p style="margin:4px 0 0;font-size:16px;color:#0A1628;font-weight:700;">${reference}</p>
        </div>
        <p style="color:#9CA3AF;font-size:12px;">— River Dental Training Team</p>
      </div>
    `,
  }),

  adminNewProviderApplication: (data: {
    name: string; type: string; location: string; specialties: string;
    email: string; phone: string; reference: string;
  }) => ({
    subject: `New Provider Application — ${data.name} (${data.reference})`,
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
        <h2 style="color:#0A1628;">New Provider Application</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          ${Object.entries(data).map(([k, v]) => v ? `
            <tr style="border-bottom:1px solid #F3F4F6;">
              <td style="padding:8px 0;color:#9CA3AF;width:140px;">${k}</td>
              <td style="padding:8px 0;color:#0A1628;font-weight:500;">${v}</td>
            </tr>` : "").join("")}
        </table>
        <a href="${process.env.CLIENT_URL}/admin/provider-applications"
           style="display:inline-block;margin-top:24px;padding:12px 24px;background:#1A3A6B;color:white;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
          Review in Admin Panel →
        </a>
      </div>
    `,
  }),

  providerApplicationDecision: (name: string, decision: "approved" | "declined", note?: string) => ({
    subject: decision === "approved"
      ? "Welcome to the River Dental Training Partner Network"
      : "Update on Your River Dental Training Provider Application",
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
        <h2 style="color:#0A1628;">Hi ${name},</h2>
        ${decision === "approved" ? `
        <p style="color:#4B5563;line-height:1.7;">
          Great news — your provider application has been <strong>approved</strong>. Our team will contact you shortly
          with account access and onboarding steps (registration certificate and signed agreement, if not already provided).
        </p>` : `
        <p style="color:#4B5563;line-height:1.7;">
          Thank you for your interest. After review we're unable to approve your provider application at this time.
          ${note ? `<br/><br/><strong>Note from our team:</strong> ${note}` : ""}
        </p>`}
        <p style="color:#9CA3AF;font-size:12px;margin-top:32px;">— River Dental Training Team</p>
      </div>
    `,
  }),
};
