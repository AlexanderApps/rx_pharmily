import React, { useMemo } from "react";
import { router } from "expo-router";
import { useAuthStore } from "@/features/auth/hooks/use-auth-data";
import HistoryScreen, { type HistoryEntry } from "@/features/history/components/history-screen";
import { APPLICATION_STATUS_META } from "@/features/rxjobs/components/application-status-meta";
import { STATUS_META } from "@/features/rxjobs/components/job-status-meta";
import { useRxJobsStore } from "@/features/rxjobs/hooks/use-rxjobs-data";

const KINDS = [
  { key: "posted", label: "Posted" },
  { key: "applied", label: "Applied" },
];

export default function JobHistoryScreen() {
  const userId = useAuthStore((state) => state.user?.id);
  const jobs = useRxJobsStore((state) => state.jobs);
  const applications = useRxJobsStore((state) => state.applications);
  const isLoading = useRxJobsStore((state) => state.isLoading);
  const fetchMyApplications = useRxJobsStore((state) => state.fetchMyApplications);

  const entries = useMemo<HistoryEntry[]>(() => {
    if (!userId) return [];
    const jobById = new Map(jobs.map((job) => [job.id, job]));
    const posted = jobs
      .filter((job) => job.postedBy === userId)
      .map<HistoryEntry>((job) => ({
        id: job.id,
        kind: "posted",
        icon: "briefcase-outline",
        title: job.title,
        subtitle: `You posted · ${job.companyName} · ${job.applicantsCount} applicant${job.applicantsCount === 1 ? "" : "s"}`,
        date: job.createdAt,
        status: job.isRemoved ? { label: "Removed", tone: "error" } : STATUS_META[job.status],
        onPress: () => router.push({ pathname: "/jobs/job-details", params: { id: job.id } }),
      }));
    // The store also holds other people's applications to your own listings.
    const applied = applications
      .filter((application) => application.applicantId === userId && !application.isRemoved)
      .map<HistoryEntry>((application) => {
        const job = jobById.get(application.jobId);
        return {
          id: application.id,
          kind: "applied",
          icon: "send-outline",
          title: job?.title ?? "Listing no longer available",
          subtitle: job ? `You applied · ${job.companyName}` : "You applied",
          date: application.appliedAt,
          status: APPLICATION_STATUS_META[application.status],
          onPress: job
            ? () => router.push({ pathname: "/jobs/job-market-details", params: { id: job.id } })
            : undefined,
        };
      });
    return [...posted, ...applied];
  }, [userId, jobs, applications]);

  return (
    <HistoryScreen
      title="Job history"
      subtitle="Jobs you've posted and applied to"
      kinds={KINDS}
      entries={entries}
      load={fetchMyApplications}
      isLoading={isLoading}
      emptyIcon="briefcase-outline"
      emptyMessage="No job activity here yet."
    />
  );
}
