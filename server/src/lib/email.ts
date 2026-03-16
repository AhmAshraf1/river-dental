import { Resend } from "resend";
import dotenv from "dotenv";

dotenv.config();

const resend = new Resend(process.env.RESEND_API_KEY);

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail(payload: EmailPayload) {
  try {
    const result = await resend.emails.send({
      from: process.env.FROM_EMAIL ?? "no-reply@riverdental.com",
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
    });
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
    subject: "Your River Dental Application — Received",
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
        <p style="color:#9CA3AF;font-size:12px;">— River Dental Education Team</p>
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
    subject: "Welcome to RIVER Dental — Your Account is Ready",
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
        <h2 style="color:#0A1628;margin-bottom:4px;">Welcome, ${firstName}! 👋</h2>
        <p style="color:#4B5563;font-size:14px;margin-bottom:24px;">
          Your RIVER Dental account has been created as a
          <strong style="color:#1A3A6B;">${role === "dso" ? "DSO" : "Dentist"}</strong>.
          You're now part of a global network of clinical education.
        </p>

        <div style="background:#EEF2FF;border-radius:12px;padding:20px;margin-bottom:24px;">
          <p style="margin:0 0 12px;font-size:12px;color:#6B7280;font-weight:700;
                    text-transform:uppercase;letter-spacing:0.08em;">What to do next</p>
          <ol style="margin:0;padding-left:20px;color:#374151;font-size:14px;line-height:2;">
            <li>Sign in to your portal at <a href="${process.env.CLIENT_URL}/login"
                style="color:#1A3A6B;font-weight:600;">riverdental.com/login</a></li>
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
          <a href="mailto:hello@aplus-dentista.com" style="color:#1A3A6B;">hello@aplus-dentista.com</a>
        </p>
        <p style="color:#9CA3AF;font-size:12px;">— The RIVER Dental Team</p>
      </div>
    `,
  }),
};