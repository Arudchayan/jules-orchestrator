import { logger } from "@/lib/logger";
interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

// Email sending (using nodemailer or any email service)
export async function sendEmail(
  to: string | string[],
  template: EmailTemplate
): Promise<boolean> {
  // In production, this would use nodemailer, SendGrid, Resend, etc.
  // For now, just log
  logger.info({
    to,
    subject: template.subject,
    preview: template.text.slice(0, 100)
  }, "Would send email:");

  return true;
}

export type { EmailTemplate };
