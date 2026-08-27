import { randomUUID } from "node:crypto";
import type { JobContext, Student, Subject, ValidationReport } from "../shared/types";

const JOB_TTL_MS = 30 * 60 * 1000;
const jobs = new Map<string, JobContext>();

export function createJob(students: Student[], validation: ValidationReport, availableSubjects: Subject[] = []): JobContext {
  const now = Date.now();
  const job: JobContext = {
    jobId: randomUUID(),
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + JOB_TTL_MS).toISOString(),
    students,
    availableSubjects,
    validation,
  };
  jobs.set(job.jobId, job);
  return job;
}

export function getJob(jobId: string): JobContext | undefined {
  const job = jobs.get(jobId);
  if (!job) return undefined;
  if (Date.parse(job.expiresAt) <= Date.now()) {
    jobs.delete(jobId);
    return undefined;
  }
  return job;
}

export function updateJob(job: JobContext): void {
  jobs.set(job.jobId, job);
}

export function clearExpiredJobs(): void {
  for (const [jobId, job] of jobs.entries()) {
    if (Date.parse(job.expiresAt) <= Date.now()) jobs.delete(jobId);
  }
}
