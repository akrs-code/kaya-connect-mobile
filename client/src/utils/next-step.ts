import { Application, Assignment } from "@/api/types";

export type NextStepTone = "info" | "success" | "warning" | "danger";

export type NextStep = {
  status: string;
  tone: NextStepTone;
  title: string;
  description: string;
  action: string;
  route: string;
};

export function getNextStep(
  assignments: Assignment[],
  applications: Application[],
  userId?: string,
  intent?: string,
): NextStep {
  const active = assignments.filter(
    (item) => !["completed", "cancelled"].includes(item.status),
  );
  const isRequester = (item: Assignment) => {
    const requesterId =
      typeof item.requester === "string"
        ? item.requester
        : (item.requester.id ?? item.requester._id);
    return requesterId === userId;
  };
  const priority = (item: Assignment) => {
    if (item.status === "completion_pending") return isRequester(item) ? 0 : 5;
    if (item.status === "awaiting_agreement") {
      const ownConfirmation = isRequester(item)
        ? item.requesterConfirmedAt
        : item.providerConfirmedAt;
      return ownConfirmation ? 4 : 0;
    }
    if (item.status === "agreed") return 1;
    if (item.status === "in_progress") return isRequester(item) ? 5 : 2;
    return 6;
  };
  const assignment = [...active].sort(
    (a, b) =>
      priority(a) - priority(b) || b.updatedAt.localeCompare(a.updatedAt),
  )[0];
  if (assignment) {
    const requesting = isRequester(assignment);
    const title =
      typeof assignment.opportunity === "string"
        ? "Your campus task"
        : assignment.opportunity.title || "Your campus task";
    const copy: Record<Assignment["status"], [string, string]> = {
      awaiting_agreement: [
        "Agreement pending",
        (
          requesting
            ? assignment.requesterConfirmedAt
            : assignment.providerConfirmedAt
        )
          ? "You confirmed the terms. Waiting for the other member."
          : "Review the task terms and confirm the agreement.",
      ],
      agreed: [
        "Ready to start",
        "The agreement is ready. Start the task when you are prepared.",
      ],
      in_progress: [
        "In progress",
        requesting
          ? "Check progress and stay in touch with your provider."
          : "Continue the work and report completion when it is done.",
      ],
      completion_pending: [
        "Completion pending",
        requesting
          ? "Review the finished work and confirm completion."
          : "Your completion report is waiting for requester review.",
      ],
      completed: ["Completed", "This task is complete."],
      cancelled: ["Cancelled", "This task was cancelled."],
    };
    return {
      status: copy[assignment.status][0],
      tone:
        assignment.status === "completed"
          ? "success"
          : assignment.status === "cancelled"
            ? "danger"
            : ["awaiting_agreement", "completion_pending"].includes(
                  assignment.status,
                )
              ? "warning"
              : "info",
      title,
      description: copy[assignment.status][1],
      action: "Open task",
      route: `/assignments/${assignment._id}`,
    };
  }
  const application = [...applications]
    .filter((item) => item.status === "selected" || item.status === "submitted")
    .sort(
      (a, b) =>
        (a.status === "selected" ? -1 : 1) -
          (b.status === "selected" ? -1 : 1) ||
        b.createdAt.localeCompare(a.createdAt),
    )[0];
  if (application) {
    const title =
      typeof application.opportunity === "string"
        ? "Your application"
        : application.opportunity.title;
    return {
      status:
        application.status === "selected"
          ? "Selected"
          : "Application submitted",
      tone: application.status === "selected" ? "success" : "warning",
      title,
      description:
        application.status === "selected"
          ? application.assignmentId
            ? "You were selected. Review your task details and agreement."
            : "You were selected. Your task details are being prepared."
          : "Your application is with the requester. Check its status and next steps.",
      action: application.assignmentId ? "Open task" : "View application",
      route: application.assignmentId
        ? `/assignments/${application.assignmentId}`
        : "/applications",
    };
  }
  return intent === "requester"
    ? {
        status: "Ready when you are",
      tone: "info",
        title: "Get help with a task",
        description:
          "Post what you need, then review applications from the community.",
        action: "Post a task",
        route: "/opportunities/create",
      }
    : {
        status: "Find your next task",
      tone: "info",
        title: "Explore opportunities",
        description:
          "Browse work and volunteer tasks that fit your time and skills.",
        action: "Browse opportunities",
        route: "#browse",
      };
}
