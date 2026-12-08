import type {
  AuthSession,
  CandidateDetail,
  CandidateListItem,
  ComparePayload,
  CreateJobInput,
  Criterion,
  ForgotPasswordInput,
  JobDetail,
  JobSummary,
  JoinOrgInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  SendInviteEmailInput,
  SuggestRubricInput,
  UpdateJobInput,
  UserSummary,
  VerifyEmailInput,
} from "../shared/index.js";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "./api.js";

export function useSession() {
  return useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => apiRequest<AuthSession>("/auth/me"),
    retry: false,
    staleTime: 60_000,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) =>
      apiRequest<AuthSession>("/auth/login", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: (data) => {
      qc.setQueryData(["auth", "me"], data);
    },
  });
}

export function useDemoLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<AuthSession>("/auth/demo", {
        method: "POST",
      }),
    onSuccess: (data) => {
      qc.setQueryData(["auth", "me"], data);
    },
  });
}

export function useRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RegisterInput) =>
      apiRequest<AuthSession>("/auth/register", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: (data) => {
      qc.setQueryData(["auth", "me"], data);
    },
  });
}

export function useJoinOrg() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: JoinOrgInput) =>
      apiRequest<AuthSession>("/auth/join", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: (data) => {
      qc.setQueryData(["auth", "me"], data);
    },
  });
}

export function useVerifyEmail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: VerifyEmailInput) =>
      apiRequest<AuthSession>("/auth/verify-email", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: (data) => {
      qc.setQueryData(["auth", "me"], data);
      qc.invalidateQueries({ queryKey: ["org", "members"] });
    },
  });
}

export function useResendVerification() {
  return useMutation({
    mutationFn: () =>
      apiRequest<{ ok: boolean; delivered?: boolean }>("/auth/resend-verification", {
        method: "POST",
      }),
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (input: ForgotPasswordInput) =>
      apiRequest<{ ok: boolean; message: string }>("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  });
}

export function useResetPassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ResetPasswordInput) =>
      apiRequest<AuthSession>("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: (data) => {
      qc.setQueryData(["auth", "me"], data);
    },
  });
}

export function useSendInviteEmail() {
  return useMutation({
    mutationFn: (input: SendInviteEmailInput) =>
      apiRequest<{ ok: boolean; delivered: boolean; inviteUrl: string }>(
        "/orgs/invite/email",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      ),
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<{ ok: boolean }>("/auth/logout", {
        method: "POST",
      }),
    onSuccess: () => {
      qc.setQueryData(["auth", "me"], null);
      qc.removeQueries({ queryKey: ["jobs"] });
      qc.removeQueries({ queryKey: ["candidates"] });
    },
  });
}

export function useJobsList() {
  return useQuery({
    queryKey: ["jobs"],
    queryFn: async () => {
      const res = await apiRequest<{ jobs: JobSummary[] }>("/jobs");
      return res.jobs;
    },
    refetchInterval: (query) => {
      const jobs = query.state.data;
      return jobs?.some((j) => j.processingCount > 0) ? 2000 : false;
    },
  });
}

export function useJobDetail(jobId: string | undefined) {
  return useQuery({
    queryKey: ["jobs", jobId],
    enabled: Boolean(jobId),
    queryFn: async () => {
      const res = await apiRequest<{ job: JobDetail }>(`/jobs/${jobId}`);
      return res.job;
    },
  });
}

export function useCreateJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateJobInput) => {
      const res = await apiRequest<{ job: JobDetail }>("/jobs", {
        method: "POST",
        body: JSON.stringify(input),
      });
      return res.job;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["jobs"] });
    },
  });
}

export function useUpdateJob(jobId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: UpdateJobInput) => {
      const res = await apiRequest<{ job: JobDetail }>(`/jobs/${jobId}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      });
      return res.job;
    },
    onSuccess: (updated) => {
      qc.setQueryData(["jobs", jobId], updated);
      qc.invalidateQueries({ queryKey: ["jobs"] });
    },
  });
}

export function useArchiveJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (jobId: string) =>
      apiRequest<{ ok: boolean }>(`/jobs/${jobId}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["jobs"] });
    },
  });
}

export function useSuggestRubric() {
  return useMutation({
    mutationFn: async (input: SuggestRubricInput) => {
      const res = await apiRequest<{ criteria: Criterion[] }>("/jobs/rubric/suggest", {
        method: "POST",
        body: JSON.stringify(input),
      });
      return res.criteria;
    },
  });
}

export function useJobCandidates(jobId: string | undefined) {
  return useQuery({
    queryKey: ["jobs", jobId, "candidates"],
    enabled: Boolean(jobId),
    queryFn: async () => {
      const res = await apiRequest<{ candidates: CandidateListItem[] }>(
        `/jobs/${jobId}/candidates`
      );
      return res.candidates;
    },
    refetchInterval: (query) => {
      const list = query.state.data;
      const hasActive = list?.some(
        (c) => c.status !== "done" && c.status !== "failed"
      );
      return hasActive ? 2000 : false;
    },
  });
}

export function useUploadCandidates(jobId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (files: File[]) => {
      const fd = new FormData();
      for (const file of files) {
        fd.append("files", file);
      }
      const res = await apiRequest<{ candidates: CandidateListItem[] }>(
        `/jobs/${jobId}/candidates`,
        {
          method: "POST",
          body: fd,
        }
      );
      return res.candidates;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["jobs", jobId, "candidates"] });
      qc.invalidateQueries({ queryKey: ["jobs"] });
    },
  });
}

export function useCandidateDetail(candidateId: string | undefined) {
  return useQuery({
    queryKey: ["candidates", candidateId],
    enabled: Boolean(candidateId),
    queryFn: async () => {
      const res = await apiRequest<{ candidate: CandidateDetail }>(
        `/candidates/${candidateId}`
      );
      return res.candidate;
    },
    refetchInterval: (query) => {
      const c = query.state.data;
      if (!c) return false;
      return c.status !== "done" && c.status !== "failed" ? 2000 : false;
    },
  });
}

export function useReevaluateCandidate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (candidateId: string) => {
      const res = await apiRequest<{ candidate: CandidateListItem }>(
        `/candidates/${candidateId}/reevaluate`,
        { method: "POST" }
      );
      return res.candidate;
    },
    onSuccess: (item) => {
      qc.invalidateQueries({ queryKey: ["candidates", item.id] });
      qc.invalidateQueries({ queryKey: ["jobs", item.jobId, "candidates"] });
    },
  });
}

export function useDeleteCandidate(jobId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (candidateId: string) =>
      apiRequest<{ ok: boolean }>(`/candidates/${candidateId}`, {
        method: "DELETE",
      }),
    onSuccess: (_data, candidateId) => {
      qc.removeQueries({ queryKey: ["candidates", candidateId] });
      qc.invalidateQueries({ queryKey: ["jobs", jobId, "candidates"] });
      qc.invalidateQueries({ queryKey: ["jobs"] });
    },
  });
}

export function useReevaluateAllForJob(jobId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      apiRequest<{ queuedCount: number }>(`/jobs/${jobId}/reevaluate-all`, {
        method: "POST",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["jobs", jobId, "candidates"] });
      qc.invalidateQueries({ queryKey: ["jobs"] });
    },
  });
}

export function useCompareCandidates(jobId: string | undefined, ids: string[]) {
  return useQuery({
    queryKey: ["jobs", jobId, "compare", ids.join(",")],
    enabled: Boolean(jobId) && ids.length >= 2,
    queryFn: () =>
      apiRequest<ComparePayload>(
        `/jobs/${jobId}/compare?ids=${encodeURIComponent(ids.join(","))}`
      ),
  });
}

export function useOrgMembers() {
  return useQuery({
    queryKey: ["org", "members"],
    queryFn: async () => {
      const res = await apiRequest<{ members: UserSummary[] }>("/orgs/members");
      return res.members;
    },
  });
}

export function useRegenerateInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<{ inviteCode: string }>("/orgs/invite/regenerate", {
        method: "POST",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["auth", "me"] });
    },
  });
}

