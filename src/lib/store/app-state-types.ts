import type { Session, Source } from "../jules-api";
import type {
  AgentGroup,
  AIModel,
  AlertRule,
  CustomSkill,
  Runbook,
  ScheduledJob,
  Template,
  Workflow,
  WorkflowStep,
} from "./types";

export interface WorkflowRunResult {
  sessionIds: string[];
  skippedSteps: { id: string; type: WorkflowStep["type"]; reason: string }[];
  notifications?: string[];
}

export interface AppState {
  theme: "dark" | "light" | "system";
  setTheme: (theme: "dark" | "light" | "system") => void;

  debugMode: boolean;
  setDebugMode: (debugMode: boolean) => void;

  sessions: Session[];
  setSessions: (sessions: Session[]) => void;
  addSession: (session: Session) => void;
  updateSession: (id: string, session: Partial<Session>) => void;
  removeSession: (id: string) => void;

  sources: Source[];
  setSources: (sources: Source[]) => void;

  workflows: Workflow[];
  setWorkflows: (workflows: Workflow[]) => void;
  addWorkflow: (workflow: Workflow) => void;
  updateWorkflow: (id: string, workflow: Partial<Workflow>) => void;
  removeWorkflow: (id: string) => void;
  runWorkflow: (id: string) => Promise<WorkflowRunResult>;

  templates: Template[];
  setTemplates: (templates: Template[]) => void;
  addTemplate: (template: Template) => void;
  updateTemplate: (id: string, template: Partial<Template>) => void;
  removeTemplate: (id: string) => void;

  models: AIModel[];
  setModels: (models: AIModel[]) => void;
  addModel: (model: AIModel) => void;
  updateModel: (id: string, model: Partial<AIModel>) => void;
  removeModel: (id: string) => void;
  setDefaultModel: (id: string) => void;

  scheduledJobs: ScheduledJob[];
  setScheduledJobs: (jobs: ScheduledJob[]) => void;
  addScheduledJob: (job: ScheduledJob) => void;
  updateScheduledJob: (id: string, job: Partial<ScheduledJob>) => void;
  removeScheduledJob: (id: string) => void;
  recalculateScheduledJobs: () => void;

  alertRules: AlertRule[];
  setAlertRules: (rules: AlertRule[]) => void;
  addAlertRule: (rule: AlertRule) => void;
  updateAlertRule: (id: string, rule: Partial<AlertRule>) => void;
  removeAlertRule: (id: string) => void;

  skills: CustomSkill[];
  setSkills: (skills: CustomSkill[]) => void;
  addSkill: (skill: CustomSkill) => void;
  updateSkill: (id: string, skill: Partial<CustomSkill>) => void;
  removeSkill: (id: string) => void;

  runbooks: Runbook[];
  setRunbooks: (runbooks: Runbook[]) => void;
  addRunbook: (runbook: Runbook) => void;
  updateRunbook: (id: string, runbook: Partial<Runbook>) => void;
  removeRunbook: (id: string) => void;

  agentGroups: AgentGroup[];
  setAgentGroups: (groups: AgentGroup[]) => void;
  addAgentGroup: (group: AgentGroup) => void;
  updateAgentGroup: (id: string, group: Partial<AgentGroup>) => void;
  removeAgentGroup: (id: string) => void;

  hydrateServerCollections: () => Promise<void>;

  rateLimitRemaining: number | null;
  rateLimitReset: number | null;
  setRateLimit: (remaining: number, reset: number) => void;
}
