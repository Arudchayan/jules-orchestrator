export type Role = "admin" | "operator" | "viewer";

export type TeamRole = Role;

export interface Space {
  id: string;
  name: string;
  repoFilters: string[];
}

export interface TeamSummary {
  id: string;
  name: string;
  slug?: string;
  role?: Role;
}

export interface TeamsResponse {
  teams: TeamSummary[];
}

export interface TeamMemberSummary {
  id: string;
  role: Role;
  createdAt: string;
  user: {
    id: string;
    email: string;
    name: string | null;
  };
}

export interface TeamMembersResponse {
  members: TeamMemberSummary[];
}
