export type TeamRole = "owner" | "admin" | "member" | "viewer";

export interface TeamSummary {
  id: string;
  name: string;
  slug?: string;
  role?: TeamRole;
}

export interface TeamsResponse {
  teams: TeamSummary[];
}
