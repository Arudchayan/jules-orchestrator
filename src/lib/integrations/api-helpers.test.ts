import { describe, expect, it } from "vitest";

import {
  canReadIntegration,
  integrationListAccessWhere,
  integrationWriteAccessWhere,
  type UserWithTeams,
} from "./api-helpers";

const user: UserWithTeams = {
  id: "user-1",
  email: "operator@example.com",
  teamMemberships: [
    { teamId: "team-1", role: "operator" },
    { teamId: "team-2", role: "admin" },
  ],
};

const viewer: UserWithTeams = {
  id: "viewer-1",
  email: "viewer@example.com",
  teamMemberships: [{ teamId: "team-1", role: "viewer" }],
};

describe("integration API team membership helpers", () => {
  it("scopes list access to personal, global, and member-team integrations", () => {
    expect(integrationListAccessWhere(user)).toEqual({
      OR: [
        { userId: "user-1" },
        { AND: [{ userId: null }, { teamId: null }] },
        { teamId: { in: ["team-1", "team-2"] } },
      ],
    });
  });

  it("scopes writes to personal and member-team integrations only", () => {
    expect(integrationWriteAccessWhere(user)).toEqual({
      OR: [{ userId: "user-1" }, { teamId: { in: ["team-1", "team-2"] } }],
    });
  });

  it("allows reads for member-team integrations and rejects other teams", () => {
    expect(canReadIntegration({ userId: null, teamId: "team-1" }, user)).toBe(true);
    expect(canReadIntegration({ userId: null, teamId: "team-3" }, user)).toBe(false);
  });

  it("keeps viewers read-only for team integrations", () => {
    expect(integrationListAccessWhere(viewer)).toEqual({
      OR: [
        { userId: "viewer-1" },
        { AND: [{ userId: null }, { teamId: null }] },
        { teamId: { in: ["team-1"] } },
      ],
    });
    expect(integrationWriteAccessWhere(viewer)).toEqual({
      OR: [{ userId: "viewer-1" }, { teamId: { in: [] } }],
    });
  });
});
