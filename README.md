# Jules Orchestrator

A powerful orchestration platform for managing Jules AI coding sessions, workflows, and integrations. Built with Next.js 15, Prisma, and NextAuth.js.

## Features

- **Dashboard** - Real-time metrics and session overview
- **Sessions** - Create, manage, and monitor Jules AI coding sessions
- **Sources** - Configure code sources and repositories
- **Workflows** - Build automated multi-step workflows with conditions and parallel execution
- **Templates** - Pre-built workflow templates for common tasks
- **Scheduler** - Schedule recurring tasks with cron expressions
- **Integrations** - Connect with Vercel, GitHub, Slack, Discord, Sentry, Linear, Jira, and more
- **Analytics** - Track usage metrics and performance
- **Activity Log** - Monitor all system events and actions

## Prerequisites

- Node.js 18+
- npm or yarn

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Set up environment variables

Copy the example environment file:

```bash
cp env.example .env
```

### 3. Configure required environment variables

Edit `.env` and add the following:

```env
# Required: Generate with `npx auth secret` or `openssl rand -base64 32`
AUTH_SECRET=your-generated-secret

# Database (SQLite by default)
DATABASE_URL="file:./dev.db"
```

### 4. Set up the database

```bash
npx prisma db push
```

### 5. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

## Google Sign-in Setup (Optional)

To enable Google authentication:

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Navigate to **APIs & Services** → **Credentials**
4. Click **Create Credentials** → **OAuth 2.0 Client ID**
5. Select **Web application**
6. Add authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
7. Copy the Client ID and Client Secret
8. Add to your `.env` file:

```env
AUTH_GOOGLE_ID=your-client-id.apps.googleusercontent.com
AUTH_GOOGLE_SECRET=your-client-secret
```

## Integrations

Jules Orchestrator supports the following integrations:

| Integration | Description |
|-------------|-------------|
| **Vercel** | Auto-fix deployment failures, preview environment management |
| **GitHub Actions** | Monitor CI/CD pipelines, auto-fix failing builds |
| **Slack** | Notifications and alerts |
| **Discord** | Webhook notifications |
| **Sentry** | Error monitoring and auto-fix |
| **Linear** | Issue tracking integration |
| **Jira** | Issue tracking integration |
| **Railway** | Deployment monitoring |
| **Render** | Deployment monitoring |
| **Datadog** | Application monitoring |
| **Snyk** | Security vulnerability scanning |

Configure integrations in the Settings page or via environment variables.

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /api/health` | Health check |
| `GET /api/integrations` | List configured integrations |
| `POST /api/integrations` | Create new integration |
| `POST /api/webhooks/:id/trigger` | Trigger a webhook |
| `GET /api/analytics` | Get analytics data |
| `GET /api/activity` | Get activity log |

## Development

```bash
# Run development server
npm run dev

# Run tests
npm test

# Run linter
npm run lint

# Build for production
npm run build

# Run E2E tests
npm run test:e2e
```

## Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Database**: SQLite with Prisma ORM
- **Authentication**: NextAuth.js v5
- **UI**: Tailwind CSS
- **State Management**: Zustand
- **Data Fetching**: TanStack Query
- **Charts**: Recharts
- **Testing**: Vitest, Playwright

## License

MIT
