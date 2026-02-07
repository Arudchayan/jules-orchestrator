// Email Digest & Alerts Service
import prisma from "@/lib/db";

interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

interface DigestData {
  period: "daily" | "weekly";
  sessions: {
    created: number;
    completed: number;
    failed: number;
    prsCreated: number;
  };
  workflows: {
    runs: number;
    completed: number;
    failed: number;
  };
  integrations: {
    events: number;
    autoFixes: number;
  };
  highlights: string[];
}

// Email templates
export function buildDailyDigestEmail(data: DigestData): EmailTemplate {
  const successRate = data.sessions.completed + data.sessions.failed > 0
    ? Math.round((data.sessions.completed / (data.sessions.completed + data.sessions.failed)) * 100)
    : 0;

  return {
    subject: `Jules Daily Digest - ${data.sessions.completed} sessions completed`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0f172a; color: #e2e8f0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; }
          .header { text-align: center; padding: 20px 0; }
          .logo { font-size: 24px; font-weight: bold; color: #6366f1; }
          .card { background: #1e293b; border-radius: 12px; padding: 20px; margin: 16px 0; border: 1px solid #334155; }
          .metric { display: inline-block; text-align: center; padding: 10px 20px; }
          .metric-value { font-size: 32px; font-weight: bold; color: #fff; }
          .metric-label { font-size: 12px; color: #94a3b8; text-transform: uppercase; }
          .success { color: #10b981; }
          .error { color: #ef4444; }
          .highlight { padding: 8px 0; border-bottom: 1px solid #334155; }
          .footer { text-align: center; padding: 20px; color: #64748b; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="logo">⚡ Jules Orchestrator</div>
            <p style="color: #94a3b8;">Daily Digest - ${new Date().toLocaleDateString()}</p>
          </div>
          
          <div class="card">
            <h2 style="margin-top: 0;">Sessions Overview</h2>
            <div style="text-align: center;">
              <div class="metric">
                <div class="metric-value">${data.sessions.created}</div>
                <div class="metric-label">Created</div>
              </div>
              <div class="metric">
                <div class="metric-value success">${data.sessions.completed}</div>
                <div class="metric-label">Completed</div>
              </div>
              <div class="metric">
                <div class="metric-value error">${data.sessions.failed}</div>
                <div class="metric-label">Failed</div>
              </div>
              <div class="metric">
                <div class="metric-value">${successRate}%</div>
                <div class="metric-label">Success Rate</div>
              </div>
            </div>
          </div>
          
          <div class="card">
            <h2 style="margin-top: 0;">Workflows</h2>
            <p>${data.workflows.runs} workflow runs (${data.workflows.completed} completed, ${data.workflows.failed} failed)</p>
          </div>
          
          <div class="card">
            <h2 style="margin-top: 0;">Integrations</h2>
            <p>${data.integrations.events} events received, ${data.integrations.autoFixes} auto-fixes triggered</p>
          </div>
          
          ${data.highlights.length > 0 ? `
          <div class="card">
            <h2 style="margin-top: 0;">Highlights</h2>
            ${data.highlights.map(h => `<div class="highlight">• ${h}</div>`).join('')}
          </div>
          ` : ''}
          
          <div class="footer">
            <p>You're receiving this because you have email digests enabled.</p>
            <p><a href="${process.env.NEXT_PUBLIC_APP_URL}/settings" style="color: #6366f1;">Manage preferences</a></p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
Jules Daily Digest - ${new Date().toLocaleDateString()}

Sessions Overview:
- Created: ${data.sessions.created}
- Completed: ${data.sessions.completed}
- Failed: ${data.sessions.failed}
- Success Rate: ${successRate}%
- PRs Created: ${data.sessions.prsCreated}

Workflows:
- ${data.workflows.runs} runs (${data.workflows.completed} completed, ${data.workflows.failed} failed)

Integrations:
- ${data.integrations.events} events received
- ${data.integrations.autoFixes} auto-fixes triggered

${data.highlights.length > 0 ? `Highlights:\n${data.highlights.map(h => `• ${h}`).join('\n')}` : ''}
    `.trim(),
  };
}

export function buildAlertEmail(
  type: "session_failed" | "ci_failed" | "deployment_failed" | "vulnerability",
  data: {
    title: string;
    message: string;
    actionUrl?: string;
    actionLabel?: string;
  }
): EmailTemplate {
  const colors = {
    session_failed: "#ef4444",
    ci_failed: "#ef4444",
    deployment_failed: "#ef4444",
    vulnerability: "#f59e0b",
  };

  return {
    subject: `⚠️ Jules Alert: ${data.title}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0f172a; color: #e2e8f0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; }
          .alert { background: #1e293b; border-radius: 12px; padding: 20px; border-left: 4px solid ${colors[type]}; }
          .title { font-size: 18px; font-weight: bold; color: #fff; margin-bottom: 10px; }
          .message { color: #94a3b8; margin-bottom: 20px; }
          .button { display: inline-block; background: #6366f1; color: #fff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 500; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="alert">
            <div class="title">${data.title}</div>
            <div class="message">${data.message}</div>
            ${data.actionUrl ? `<a href="${data.actionUrl}" class="button">${data.actionLabel || 'View Details'}</a>` : ''}
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
${data.title}

${data.message}

${data.actionUrl ? `View: ${data.actionUrl}` : ''}
    `.trim(),
  };
}

// Digest data collection
export async function collectDailyDigestData(): Promise<DigestData> {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);

  // Execute independent queries in parallel
  const [
    sessionStats,
    prsCreated,
    workflowStats,
    events,
    autoFixes
  ] = await Promise.all([
    // Sessions Aggregation
    prisma.session.groupBy({
      by: ['state'],
      where: {
        createdAt: { gte: yesterday },
      },
      _count: {
        _all: true,
      },
    }),

    prisma.session.count({
      where: {
        createdAt: { gte: yesterday },
        prUrl: { not: null },
      },
    }),

    // Workflows Aggregation
    prisma.workflowRun.groupBy({
      by: ['status'],
      where: {
        startedAt: { gte: yesterday },
      },
      _count: {
        _all: true,
      },
    }),

    // Integration events
    prisma.integrationEvent.count({
      where: {
        createdAt: { gte: yesterday },
      },
    }),

    prisma.integrationEvent.count({
      where: {
        createdAt: { gte: yesterday },
        sessionId: { not: null },
      },
    })
  ]);

  // Process aggregated data
  const sessionsCreated = sessionStats.reduce((acc, curr) => acc + curr._count._all, 0);
  const sessionsCompleted = sessionStats.find(s => s.state === "COMPLETED")?._count._all || 0;
  const sessionsFailed = sessionStats.find(s => s.state === "FAILED")?._count._all || 0;

  const workflowsRuns = workflowStats.reduce((acc, curr) => acc + curr._count._all, 0);
  const workflowsCompleted = workflowStats.find(s => s.status === "completed")?._count._all || 0;
  const workflowsFailed = workflowStats.find(s => s.status === "failed")?._count._all || 0;

  // Build highlights
  const highlights: string[] = [];

  if (prsCreated > 0) {
    highlights.push(`${prsCreated} pull request${prsCreated > 1 ? "s" : ""} created`);
  }

  if (autoFixes > 0) {
    highlights.push(`${autoFixes} automatic fix${autoFixes > 1 ? "es" : ""} triggered by integrations`);
  }

  return {
    period: "daily",
    sessions: {
      created: sessionsCreated,
      completed: sessionsCompleted,
      failed: sessionsFailed,
      prsCreated,
    },
    workflows: {
      runs: workflowsRuns,
      completed: workflowsCompleted,
      failed: workflowsFailed,
    },
    integrations: {
      events,
      autoFixes,
    },
    highlights,
  };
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

// Scheduled digest sender
export async function sendDailyDigests(): Promise<void> {
  const data = await collectDailyDigestData();
  const template = buildDailyDigestEmail(data);

  // Get users with email notifications enabled
  const channels = await prisma.notificationChannel.findMany({
    where: {
      type: "email",
      isActive: true,
    },
  });

  for (const channel of channels) {
    const config = JSON.parse(channel.config);
    if (config.digestEnabled && config.toEmails) {
      await sendEmail(config.toEmails, template);
    }
  }
}

// Alert sender
export async function sendAlert(
  type: Parameters<typeof buildAlertEmail>[0],
  data: Parameters<typeof buildAlertEmail>[1]
): Promise<void> {
  const template = buildAlertEmail(type, data);

  // Get users with alert notifications enabled
  const channels = await prisma.notificationChannel.findMany({
    where: {
      type: "email",
      isActive: true,
    },
  });

  for (const channel of channels) {
    const config = JSON.parse(channel.config);
    if (config.alertsEnabled && config.toEmails) {
      await sendEmail(config.toEmails, template);
    }
  }
}
