# Jules Orchestrator

A powerful orchestration platform for managing Jules AI coding sessions, workflows, and integrations.

## Redesign & Architecture 

This project has been redesigned with a modern, enterprise-grade frontend architecture using **Context7** for library intelligence and **Stitch** for design generation.

### Frontend Tech Stack

- **Framework**: Next.js 15 (App Router)
- **UI Components**: Shadcn UI (Radix Primitives + Tailwind CSS)
- **Styling**: Tailwind CSS with CSS Variables for theming (Light/Dark mode)
- **State Management**: Zustand
- **Data Fetching**: TanStack Query
- **Charts**: Recharts
- **Icons**: Lucide React + Simple Icons (via React Icons)
- **Editor**: Monaco Editor

### Design System

The application uses a cohesive design system defined in `src/app/globals.css`. It features:
- **Theme-aware colors**: Semantic CSS variables (e.g., `--primary`, `--secondary`, `--destructive`).
- **Typography**: Plus Jakarta Sans (via `next/font`, `--font-jakarta` in `globals.css`).
- **Components**: A comprehensive set of accessible UI components located in `src/components/ui/`.

### Key Features

- **Dashboard**: Real-time metrics, session activity charts, and recent events.
- **Sessions**: Advanced session management with a chat-like interface, activity feed, and artifact inspection (diffs, terminals, media).
- **Workflows**: Visual workflow builder for chaining tasks with conditions, delays, and notifications.
- **Integrations**: Connectors for Vercel, GitHub, Slack, Discord, Sentry, and more.
- **Analytics**: Detailed usage insights, token consumption, and cost estimation.
- **Sources**: Repository management with branch selection.
- **Scheduler**: Cron-based job scheduling for automated workflows.
- **Memory**: Interactive 3D visualization of the agent's semantic knowledge graph.

## Getting Started

### 1. Install dependencies

```bash
npm ci
```

### 2. Set up environment variables

Copy the example environment file:

```bash
cp env.example .env
```

Edit `.env` and add the required variables (Auth Secret, Database URL, etc.).

Required for production deployments:
- `INTEGRATION_CONFIG_ENCRYPTION_KEY` (used to encrypt/decrypt integration config values at rest)
- `DIRECT_URL` (required by Prisma for direct database access in this schema)

### 3. Set up the database

```bash
npx prisma db push
```

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

## Project Structure

- `src/app/`: Next.js App Router pages and API routes.
- `src/components/ui/`: Reusable Shadcn UI components.
- `src/components/`: Feature-specific components.
- `src/lib/`: Core logic, API clients, and utilities.
- `src/hooks/`: Custom React hooks.
- `prisma/`: Database schema and migrations.

## License

MIT
