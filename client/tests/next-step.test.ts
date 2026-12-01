import { Application, Assignment } from "@/api/types";
import { getNextStep } from "@/utils/next-step";

const assignment = (
  status: Assignment["status"],
  updates: Partial<Assignment> = {},
): Assignment => ({
  _id: status,
  opportunity: { title: `${status} task` },
  requester: "requester",
  provider: "provider",
  status,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-02T00:00:00.000Z",
  ...updates,
});

const application = (
  status: Application["status"],
  updates: Partial<Application> = {},
): Application => ({
  _id: status,
  opportunity: "listing",
  provider: "provider",
  status,
  createdAt: "2026-11-01T00:00:00.000Z",
  ...updates,
});

describe("Browse next step", () => {
  it("prioritizes a requester completion decision over work in progress", () => {
    const step = getNextStep(
      [assignment("in_progress"), assignment("completion_pending")],
      [],
      "requester",
    );
    expect(step.route).toBe("/assignments/completion_pending");
    expect(step.description).toContain("confirm completion");
  });

  it("prioritizes a provider action over a completion report awaiting review", () => {
    const step = getNextStep(
      [assignment("completion_pending"), assignment("in_progress")],
      [],
      "provider",
    );
    expect(step.route).toBe("/assignments/in_progress");
  });

  it("routes a selected application to its assignment", () => {
    const step = getNextStep(
      [],
      [
        application("submitted"),
        application("selected", { assignmentId: "task-1" }),
      ],
      "provider",
    );
    expect(step.route).toBe("/assignments/task-1");
  });

  it("provides intent-specific empty states", () => {
    expect(getNextStep([], [], "requester", "requester").route).toBe(
      "/opportunities/create",
    );
    expect(getNextStep([], [], "provider", "provider").route).toBe("#browse");
  });
});
