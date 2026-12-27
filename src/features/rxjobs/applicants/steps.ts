import { useQueryClient } from "@tanstack/react-query";
import { toAppError } from "@/lib/app-error";
import { confirm } from "@/shared/hooks/use-confirm";
import { toast } from "@/shared/hooks/use-toast";
import type { PageAction } from "@/shared/layout/page-info";
import { jobKeys, moveApplication, setStatus, type Application, type Job } from "../api";
import type { ApplicationStatus } from "../types/rxjobs.types";

const DONE: Record<ApplicationStatus, string> = {
  submitted: "Moved back",
  reviewing: "Marked as reviewing",
  shortlisted: "Shortlisted",
  hired: "Hired",
  rejected: "Marked as not selected",
};

/** What can be done with someone who applied, by where they stand. They are told at every step. */
export function useSteps(job: Job): (application: Application) => PageAction[] {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: jobKeys.all });

  return (application) => {
    const move = async (status: ApplicationStatus) => {
      try {
        await moveApplication(application, status);
      } catch (error) {
        const { kind, message } = toAppError(error);
        toast.error(kind === "not-allowed" ? "Not saved. Someone changed this application already." : message);
        await refresh();
        return;
      }
      toast.success(
        `${DONE[status]}. ${application.name} gets a notification.`,
        status === "hired" && job.status !== "closed"
          ? {
              label: "Close the job",
              onPress: () => {
                void setStatus(job.id, "closed").then(
                  async () => {
                    toast.success("Job closed");
                    await refresh();
                  },
                  (error: unknown) => toast.error(toAppError(error).message),
                );
              },
            }
          : undefined,
      );
      await refresh();
    };
    const reject: PageAction = {
      label: "Not selected",
      icon: "close-circle-outline",
      kind: "danger",
      busyLabel: "Saving",
      onPress: async () => {
        const isSure = await confirm({
          title: `Say no to ${application.name}?`,
          message: "They get a notification that they weren't selected.",
          confirmLabel: "Not selected",
          cancelLabel: "Keep them",
          destructive: true,
        });
        if (isSure) await move("rejected");
      },
    };
    const shortlist: PageAction = {
      label: "Shortlist",
      icon: "star-outline",
      kind: "main",
      busyLabel: "Saving",
      onPress: () => move("shortlisted"),
    };
    const hire: PageAction = {
      label: "Hire",
      icon: "check-circle-outline",
      kind: "main",
      busyLabel: "Saving",
      onPress: async () => {
        const isSure = await confirm({
          title: `Hire ${application.name}?`,
          message: "They get a notification. The job stays open until you close it.",
          confirmLabel: "Hire",
        });
        if (isSure) await move("hired");
      },
    };
    const review: PageAction = {
      label: "Say you are reviewing it",
      icon: "eye-outline",
      kind: "menu",
      onPress: () => move("reviewing"),
    };
    const steps: Record<ApplicationStatus, PageAction[]> = {
      submitted: [review, reject, shortlist],
      reviewing: [reject, shortlist],
      shortlisted: [reject, hire],
      hired: [{ ...shortlist, label: "Back to the shortlist", kind: "menu" }],
      rejected: [{ ...shortlist, label: "Shortlist after all", kind: "outline", onPhone: "bar" }],
    };
    return steps[application.status];
  };
}
