export type User = {
  id: number;
  name: string;
  email: string;
  officer: boolean;
};
export type Student = User & {
  university: string;
  degree: string;
  branch: string;
  cgpa: number;
  grad_year: number;
  backlogs: number;
  verified: boolean;
  skills: string[];
  resume: string | null;
};
export type Company = { id: number; name: string; sector: string };
export type Listing = {
  id: number;
  title: string;
  location: string;
  package: number;
  deadline: string;
  company_id: number;
};
export type Drive = Listing & {
  description: string;
  branches: string[];
  min_cgpa: number;
  grad_year: number;
  max_backlogs: number;
  reasons: string[];
  saved: boolean;
};
export type Entry = {
  id: number;
  drive_id: number;
  student_id: number;
  status: string;
  applied_at: string;
  published_at: string | null;
  next: string[];
  history: { status: string; at: string }[];
};
export type Slot = {
  id: number;
  application_id: number;
  round: string;
  starts: string;
  venue: string;
};
export type Notice = { id: number; message: string; seen: boolean; at: string };
export type Desk = {
  writing_enabled?: boolean;
  user: User;
  students: Student[];
  companies: Company[];
  drives: Drive[];
  applications: Entry[];
  interviews: Slot[];
  notices: Notice[];
  logs: {
    id: number;
    officer_id: number;
    by: string;
    action: string;
    at: string;
  }[];
};
export type Config = {
  demo: boolean;
  branches: string[];
  listings: (Listing & { company: string })[];
};
export const stages = [
  "Applied",
  "Under review",
  "Shortlisted",
  "Online assessment",
  "Technical interview",
  "HR interview",
  "Selected",
  "Rejected",
];
export const date = (s: string, time = false) =>
  new Date(s).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(time ? { hour: "numeric", minute: "2-digit" } : {}),
  });
export function inputDate(s?: string) {
  const d = new Date(s ?? Date.now() + 86400000 * 7);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
export const openDrive = (d: Listing) => Date.parse(d.deadline) > Date.now();
export const money = (n: number) => "₹" + n.toLocaleString("en-IN") + " LPA";
export const message = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong. Please try again.";
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api<T = unknown>(
  url: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const file = body instanceof File;
  const res = await fetch("/api" + url, {
    method,
    headers: {
      "X-DriveDesk": "1",
      ...(body
        ? { "Content-Type": file ? "application/pdf" : "application/json" }
        : {}),
    },
    body: file ? body : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data)
    throw new ApiError(
      data?.detail ??
        "Unable to reach the server. Check the API and try again.",
      res.status,
    );
  return data as T;
}
export const download = async (path: string, name: string) => {
  const res = await fetch("/api" + path);
  if (!res.ok) throw new ApiError((await res.json()).detail, res.status);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await res.blob());
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
};

export const academics = ({
  university,
  degree,
  branch,
  cgpa,
  grad_year,
  backlogs,
}: Student) => ({ university, degree, branch, cgpa, grad_year, backlogs });
