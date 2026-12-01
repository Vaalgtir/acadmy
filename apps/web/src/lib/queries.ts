import type {
  AiTeacherDTO,
  AttendanceStatus,
  CalendarItemDTO,
  CourseDetailDTO,
  CourseSummaryDTO,
  DashboardDTO,
  SubmissionDTO,
  SubmissionListItemDTO,
  WeekDTO,
} from "@acadmy/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";

export const useDashboard = () => useQuery({ queryKey: ["dashboard"], queryFn: () => api<DashboardDTO>("/me/dashboard") });

export const useWeek = (enrollmentId: string, n: number) =>
  useQuery({ queryKey: ["week", enrollmentId, n], queryFn: () => api<WeekDTO>(`/enrollments/${enrollmentId}/weeks/${n}`), placeholderData: (prev) => prev });

export const useCourse = (slug: string) => useQuery({ queryKey: ["course", slug], queryFn: () => api<CourseDetailDTO>(`/courses/${slug}`) });

export const useMyCourses = () => useQuery({ queryKey: ["my-courses"], queryFn: () => api<CourseSummaryDTO[]>("/me/courses") });

export const useLibrary = (q: string) =>
  useQuery({ queryKey: ["library", q], queryFn: () => api<CourseSummaryDTO[]>(`/library${q ? `?q=${encodeURIComponent(q)}` : ""}`), placeholderData: (prev) => prev });

export const useCalendar = (from: string, to: string) =>
  useQuery({ queryKey: ["calendar", from, to], queryFn: () => api<CalendarItemDTO[]>(`/calendar?from=${from}&to=${to}`), placeholderData: (prev) => prev });

export const useSubmissions = () => useQuery({ queryKey: ["submissions"], queryFn: () => api<SubmissionListItemDTO[]>("/submissions") });

const submissionPath = (enrollmentId: string, assignmentId: string) => `/enrollments/${enrollmentId}/assignments/${assignmentId}/submission`;

export const useSubmission = (enrollmentId: string, assignmentId: string) =>
  useQuery({ queryKey: ["submission", enrollmentId, assignmentId], queryFn: () => api<SubmissionDTO>(submissionPath(enrollmentId, assignmentId)) });

export const useAiTeacher = () => useQuery({ queryKey: ["ai-teacher"], queryFn: () => api<AiTeacherDTO>("/me/ai-teacher") });

/** Tout ce qui dépend du suivi d'un cours est rechargé après une modification. */
function useInvalidateTracking() {
  const qc = useQueryClient();
  return () =>
    Promise.all(["dashboard", "week", "calendar", "submissions", "course", "my-courses", "library"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
}

/** Coche ou décoche une activité, avec un affichage immédiat. */
export function useToggleActivity(enrollmentId: string) {
  const qc = useQueryClient();
  const invalidate = useInvalidateTracking();
  return useMutation({
    mutationFn: ({ activityId, fait }: { activityId: string; fait: boolean }) =>
      api(`/enrollments/${enrollmentId}/activities/${activityId}`, { method: "PUT", json: { fait } }),
    onMutate: async ({ activityId, fait }) => {
      const patch = (w: WeekDTO | undefined) => w && { ...w, activites: w.activites.map((a) => (a.id === activityId ? { ...a, fait } : a)) };
      qc.setQueriesData<WeekDTO>({ queryKey: ["week", enrollmentId] }, patch);
      qc.setQueryData<DashboardDTO>(["dashboard"], (d) => d && { ...d, cours: d.cours.map((c) => (c.enrollmentId === enrollmentId ? { ...c, semaine: patch(c.semaine ?? undefined) ?? null } : c)) });
    },
    onSettled: invalidate,
  });
}

export function useAttendance(enrollmentId: string) {
  const invalidate = useInvalidateTracking();
  return useMutation({
    mutationFn: ({ eventId, presence }: { eventId: string; presence: AttendanceStatus }) =>
      api(`/enrollments/${enrollmentId}/events/${eventId}`, { method: "PUT", json: { presence } }),
    onSettled: invalidate,
  });
}

export function useSubmissionMutations(enrollmentId: string, assignmentId: string) {
  const qc = useQueryClient();
  const invalidate = useInvalidateTracking();
  const key = ["submission", enrollmentId, assignmentId];
  const path = submissionPath(enrollmentId, assignmentId);
  const set = (s: SubmissionDTO) => qc.setQueryData(key, s);
  return {
    save: useMutation({ mutationFn: (body: { contenu: string; liens: string[] }) => api<SubmissionDTO>(path, { method: "PUT", json: body }), onSuccess: set }),
    submit: useMutation({
      mutationFn: () => api<SubmissionDTO>(`${path}/submit`, { method: "POST" }),
      onSuccess: (s) => {
        set(s);
        invalidate();
      },
    }),
    upload: useMutation({
      mutationFn: (file: File) => {
        const form = new FormData();
        form.append("file", file);
        return api<SubmissionDTO>(`${path}/attachments`, { method: "POST", body: form });
      },
      onSuccess: set,
    }),
    remove: useMutation({ mutationFn: (id: string) => api<SubmissionDTO>(`/attachments/${id}`, { method: "DELETE" }), onSuccess: set }),
  };
}

export function useEnroll() {
  const invalidate = useInvalidateTracking();
  return useMutation({
    mutationFn: ({ slug, dateDebut }: { slug: string; dateDebut?: string }) => api<{ id: string; dateDebut: string }>(`/courses/${slug}/enroll`, { method: "POST", json: { dateDebut } }),
    onSuccess: invalidate,
  });
}

export function useCourseMutations() {
  const invalidate = useInvalidateTracking();
  return {
    visibility: useMutation({
      mutationFn: ({ slug, visibilite }: { slug: string; visibilite: "PUBLIC" | "PRIVATE" }) => api(`/courses/${slug}`, { method: "PATCH", json: { visibilite } }),
      onSuccess: invalidate,
    }),
    importFile: useMutation({
      mutationFn: (contenu: string) => api<{ slug: string; titre: string; cree: boolean; version: number }>("/courses/import", { method: "POST", json: { contenu } }),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: (slug: string) => api<{ archive: boolean }>(`/courses/${slug}`, { method: "DELETE" }), onSuccess: invalidate }),
    startDate: useMutation({
      mutationFn: ({ enrollmentId, dateDebut }: { enrollmentId: string; dateDebut: string }) => api(`/enrollments/${enrollmentId}`, { method: "PATCH", json: { dateDebut } }),
      onSuccess: invalidate,
    }),
  };
}

export function useTokenMutations() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["ai-teacher"] });
  return {
    issue: useMutation({ mutationFn: () => api<{ jeton: string; encart: string; urls: AiTeacherDTO["urls"] }>("/me/ai-teacher/token", { method: "POST" }), onSuccess: refresh }),
    revoke: useMutation({ mutationFn: () => api("/me/ai-teacher/token", { method: "DELETE" }), onSuccess: refresh }),
    rename: useMutation({ mutationFn: (nom: string) => api("/me/ai-teacher", { method: "PATCH", json: { nom } }), onSuccess: refresh }),
  };
}
