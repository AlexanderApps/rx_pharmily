import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { can, useMe, type Me } from "@/features/auth/me";
import { toAppError } from "@/lib/app-error";
import { toast } from "@/shared/hooks/use-toast";
import { newId } from "@/shared/utils/new-id";
import { jobKeys, sendApplication, type Job } from "../api";

/** Why this person can't apply, or undefined when they can. */
export function whyNotApply(me: Me, job: Job): string | undefined {
  if (job.isRemoved) return "This job was taken down";
  if (job.status !== "open") return "Applications are closed";
  if (!can(me, "jobs.apply")) return "Only verified professionals can apply";
  return undefined;
}

export interface ApplyForm {
  note: string;
  setNote: (note: string) => void;
  /** Whether it was sent. What went wrong has been said by then. */
  send: () => Promise<boolean>;
}

/** The note for one job. It starts empty again when another job is opened. */
export function useApply(job: Job | undefined): ApplyForm {
  const me = useMe();
  const client = useQueryClient();
  const [state, setState] = useState({ jobId: job?.id, id: newId(), note: "" });
  if (state.jobId !== job?.id) setState({ jobId: job?.id, id: newId(), note: "" });

  const send = async (): Promise<boolean> => {
    if (!job) return false;
    const refresh = () => client.invalidateQueries({ queryKey: jobKeys.all });
    try {
      await sendApplication(state.id, job.id, state.note, me.id);
    } catch (error) {
      const { kind, message } = toAppError(error);
      toast.error(kind === "not-found" ? "Not sent. They closed this job." : `Not sent. ${message}`);
      if (kind === "not-found") void refresh();
      return false;
    }
    toast.success(`Application sent to ${job.company}`);
    void refresh();
    return true;
  };

  return { note: state.note, setNote: (note) => setState((before) => ({ ...before, note })), send };
}
