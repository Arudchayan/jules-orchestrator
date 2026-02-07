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
  console.log("Would send email:", {
    to,
    subject: template.subject,
    preview: template.text.slice(0, 100),
  });

  return true;
}

export type { EmailTemplate };
