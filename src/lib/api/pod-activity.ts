import { request } from "./participation";

export type Person = { id: string; nickname: string; profileImageUrl: string | null };
export type Room = { podId: string; startsAt: string; place: string; members: Person[] };

export type Review = {
  id: string;
  podId: string;
  author: Person;
  targetProfileId: string;
  body: string;
  createdAt: string;
};

export type Presence = "ATTENDED" | "ABSENT";
export type AttendanceResult = {
  status: Presence | "PENDING";
  auto: boolean;
  confirmedAt: string | null;
};
export type MyAttendance = AttendanceResult & { depositId: string; review: Review | null };
export type AttendanceSheet = {
  version: number;
  dueAt: string;
  submittedAt: string | null;
  entries: (AttendanceResult & { applicationId: string; nickname: string })[];
};
export type AttendanceSubmit = {
  version: number;
  entries: { applicationId: string; status: Presence }[];
};
export type AttendanceCorrection = { version: number; status: Presence };

function pod(id: string) {
  return "/api/pods/" + encodeURIComponent(id);
}

export function getRoom(id: string, signal: AbortSignal) {
  return request<Room>(pod(id) + "/room", { signal });
}

export function getMyAttendance(id: string, signal: AbortSignal) {
  return request<MyAttendance>(pod(id) + "/attendance/me", { signal });
}

export function getAttendance(id: string, signal: AbortSignal) {
  return request<AttendanceSheet>(pod(id) + "/attendance", { signal });
}

function write<T>(method: "PUT" | "PATCH" | "POST", path: string, input: object, key: string) {
  return request<T>(path, {
    method,
    headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify(input),
  });
}

export function submitAttendance(id: string, input: AttendanceSubmit, key: string) {
  return write<AttendanceSheet>("PUT", pod(id) + "/attendance", input, key);
}

export function correctAttendance(id: string, applicationId: string, input: AttendanceCorrection, key: string) {
  return write<AttendanceSheet>("PATCH", pod(id) + "/attendance/" + encodeURIComponent(applicationId), input, key);
}

export function postReview(id: string, input: { body: string }, key: string) {
  return write<Review>("POST", pod(id) + "/reviews", input, key);
}
