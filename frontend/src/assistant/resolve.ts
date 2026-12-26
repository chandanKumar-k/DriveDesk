import {
  academics,
  date,
  money,
  openDrive,
  stages,
  type Desk,
  type Student,
  type Entry,
  type Drive,
} from "../model";
import { clean, classify, type Topic } from "./intent";

export type Context = {
  student?: number;
  application?: number;
  company?: number;
  drive?: number;
  topic?: Topic;
  branch?: string;
  rosterQuery?: string;
};
export type Row = { title: string; detail: string; to?: string; ask?: string };
export type Proposal = {
  label: string;
  description: string;
  success: string;
  action: "verify" | "stage" | "interview" | "export" | "read" | "company";
  id: number;
  body?: Record<string, unknown>;
  slot?: { starts: string; venue: string };
};
export type Answer = {
  text: string;
  rows?: Row[];
  suggest?: string[];
  context?: Context;
  proposal?: Proposal;
};
export const examples = [
  "Who needs verification?",
  "Which drives close soon?",
  "Show upcoming interviews",
];
const help = (): Answer => ({
  text: "I can check campus records, explain eligibility and prepare tasks. For a change, I’ll show you the details first.",
  suggest: [
    ...examples,
    "Show placement statistics",
    "Draft an interview reminder",
    "Find Aarav Rao",
    "Export Orbitline applicants",
    "Add company Cedar Tools in Robotics",
  ],
});
const localDate = (s: string) => new Date(s).toDateString();
const daysAhead = (days: number) => {
  const n = new Date();
  n.setDate(n.getDate() + days);
  return n;
};
const studentRow = (s: Student): Row => ({
  title: s.name,
  detail:
    s.branch +
    " · " +
    s.cgpa +
    " CGPA · " +
    (s.verified ? "Verified" : "Pending"),
  to: "/students?id=" + s.id,
});
const count = (n: number, one: string, plural = one + "s") =>
  n + " " + (n === 1 ? one : plural);
function timeParts(text: string) {
  const iso = text.match(/\b(20\d\d-\d\d-\d\d)\b/);
  const clock =
    text.match(/\b(?:at\s+)?(\d{1,2})(?::(\d\d))?\s*(am|pm)\b/i) ??
    text.match(/\b(\d{1,2}):(\d\d)\b/);
  const day = iso
    ? new Date(iso[1] + "T12:00:00")
    : /tomorrow/i.test(text)
      ? daysAhead(1)
      : /today/i.test(text)
        ? daysAhead(0)
        : undefined;
  const venue =
    text.match(
      /\b(?:in|venue|at)\s+((?:room|hall|lab|auditorium|library|online|campus|block)\b.+?)\s*[.!]?$/i,
    )?.[1] ??
    text.match(/(?:am|pm|\d:\d\d)\s+(?:at|in|on)\s+(.+?)\s*[.!]?$/i)?.[1] ??
    "";
  if (!day || !clock || isNaN(day.valueOf())) return { venue, starts: "" };
  const h = Number(clock[1]),
    m = Number(clock[2] || 0),
    period = clock[3]?.toLowerCase();
  if (m > 59 || (period ? h < 1 || h > 12 : h > 23))
    return { venue, starts: "" };
  day.setHours(period ? (h % 12) + (period === "pm" ? 12 : 0) : h, m, 0, 0);
  return { starts: day.toISOString(), venue };
}
const contextRef =
  /\b(he|her|him|his|she|they|them|their|this student|that student|this candidate|that candidate)\b/;
const driveRef =
  /\b(there|that role|that company|this company|this role|this drive|that drive|it|its)\b/;

export function resolve(d: Desk, query: string, last: Context = {}): Answer {
  if (!d.user.officer) return { text: "Only placement officers can use Pia." };
  const raw = query.trim(),
    q = clean(raw),
    has = (term: string) => (" " + q + " ").includes(" " + clean(term) + " ");
  const people = new Map(d.students.map((s) => [s.id, s]));
  const openings = new Map(d.drives.map((j) => [j.id, j]));
  const company = (j: Drive) =>
    d.companies.find((c) => c.id === j.company_id)!.name;
  const role = (j: Drive) => company(j) + " · " + j.title;
  const appTitle = (a: Entry) =>
    people.get(a.student_id)!.name + " · " + role(openings.get(a.drive_id)!);
  const appRow = (a: Entry): Row => ({
    title: people.get(a.student_id)!.name,
    detail: role(openings.get(a.drive_id)!) + " · " + a.status + " · #" + a.id,
    to: "/applications?id=" + a.id,
  });
  const openingRow = (j: Drive): Row => ({
    title: role(j),
    detail: money(j.package) + " · " + date(j.deadline, true),
    to: "/drives?drive=" + j.id,
  });
  const profileMatches = d.students.filter(
    (p) =>
      has(p.name) ||
      raw
        .toLowerCase()
        .split(/[\s,;!?]+/)
        .some((token) => token.replace(/\.$/, "") === p.email.toLowerCase()) ||
      has("student id " + p.id),
  );
  const partial = d.students.filter((p) =>
    p.name.split(" ").some((n) => n.length > 2 && has(n)),
  );
  const choices = profileMatches.length
    ? profileMatches
    : raw.includes("@")
      ? []
      : partial;
  const employer = d.companies.filter((c) => has(c.name));
  const jobs = d.drives.filter((j) => has(j.title) || has("drive id " + j.id));
  const appNumber = raw.match(
    /(?:application\s*(?:id)?\s*#?\s*|#)(\d+)\b/i,
  )?.[1];
  const currentId = appNumber
    ? Number(appNumber)
    : /\b((that|this) (interview|application|booking)|reschedule it|shortlist them|draft a reminder for it)\b/.test(
          q,
        )
      ? last.application
      : undefined;
  const referenced = currentId
    ? d.applications.find((a) => a.id === currentId)
    : undefined;
  const branch = [...new Set(d.students.map((p) => p.branch))].find((b) =>
    ["ME", "IT"].includes(b) ? raw.split(/\W+/).includes(b) : has(b),
  );
  const follow =
    /^(and |what about |how about |same for |only |just |those )/.test(q);
  // Apply a branch-only follow-up to the previous read filter, never to a write.
  if (
    branch &&
    follow &&
    last.rosterQuery &&
    /^(what about|how about|and|only|just|same for) [a-z]+( students)?$/.test(q)
  ) {
    return resolve(d, last.rosterQuery.replace("{branch}", branch));
  }
  const sid =
    choices[0]?.id ??
    referenced?.student_id ??
    (contextRef.test(q) ? last.student : undefined);
  const student = sid ? people.get(sid) : undefined;
  const companyId =
    employer[0]?.id ?? (driveRef.test(q) ? last.company : undefined);
  const driveId =
    jobs[0]?.id ??
    referenced?.drive_id ??
    (driveRef.test(q) ? last.drive : undefined);
  const context: Context = {
    student: sid,
    application: referenced?.id,
    company: companyId,
    drive: driveId,
    branch,
  };
  const isWrite =
    /\b(verify|approve|shortlist|schedule|reschedule|publish|add|mark|book|move|export|download|set up|arrange|csv|spreadsheet|register|create|advance|start|put)\b/.test(
      q,
    );
  if (
    /\b(don t|dont|do not|never|cancel|delete|remove|reject|unverify|undo|decline|hire|erase|exclude|except)\b/.test(
      q,
    ) &&
    isWrite
  )
    return {
      text: "I haven’t made any changes. Please ask for one task at a time.",
    };
  if (
    /\b(delete|drop|remove|reject|unverify|undo|decline|hire|erase)\b/.test(q)
  )
    return {
      text: "I can find the record for your review. I don’t perform deletions, hiring decisions or reversals.",
    };
  if (
    /^(hi|hey|help|hello|hey pia|hi pia|what can you do|thanks|thank you)$/.test(
      q,
    )
  )
    return help();
  if (/\b(add|create|register)\b/.test(q) && has("company")) {
    const parts = raw.match(
      /(?:add|create|register)\s+(?:a |the )?(?:new )?company\s+(.+?)\s+(?:in|sector|with sector)\s+(.+?)\s*[.!]?$/i,
    );
    if (!parts)
      return {
        text: "Tell me the company name and sector. For example, “Add company Cedar Tools in Robotics”.",
      };
    const name = parts[1],
      sector = parts[2];
    if (d.companies.some((c) => clean(c.name) === clean(name)))
      return { text: name + " is already listed." };
    return {
      text: "Add this employer to Companies?",
      proposal: {
        action: "company",
        id: 0,
        body: { name, sector },
        description: name + " · " + sector,
        label: "Add company",
        success: "Added " + name + " to Companies.",
      },
    };
  }
  if (/mark .*\bread\b/.test(q) && /notifications?|alerts?|all .*read/.test(q))
    return {
      text: "Mark all your notifications as read?",
      proposal: {
        id: 0,
        action: "read",
        description: "Only your officer account will be affected.",
        label: "Mark all read",
        success: "Your notifications are marked as read.",
      },
    };
  if (appNumber && !referenced)
    return {
      text:
        "I could not find application #" +
        appNumber +
        ". Check the ID in Applicants.",
    };
  if (
    isWrite &&
    (raw.match(/(?:application\s*(?:id)?\s*#?\s*|#)\d+\b/gi)?.length ?? 0) > 1
  )
    return { text: "Please specify just one application ID per task." };
  if (choices.length > 1)
    return {
      text: "Which student did you mean? Choose the profile to ask about them, or repeat your request using their email.",
      rows: choices.map((s) => ({
        ...studentRow(s),
        detail: s.email + " · " + s.branch,
        ask: "Find " + s.email,
        to: undefined,
      })),
    };
  if (
    contextRef.test(q) &&
    !student &&
    !/students|profiles|applicants|candidates/.test(q)
  )
    return { text: "Which student? Please include their full name or email." };
  if (
    jobs.length > 1 ||
    employer.length > 1 ||
    (referenced && sid !== referenced.student_id)
  )
    return {
      text: "Please name one student and one opening or use a single application ID.",
    };
  const jobList = d.drives.filter(
    (j) =>
      (!companyId || j.company_id === companyId) &&
      (!driveId || j.id === driveId),
  );
  const one = jobList.length === 1 ? jobList[0] : undefined;
  const cgpa =
    raw.match(
      /(?:cgpa\s*(?:of\s*)?(?:is\s*)?(?:above|over|at least|below|under|>=?|<=?|of)?\s*)(\d+(?:\.\d+)?)/i,
    ) ?? raw.match(/(\d+(?:\.\d+)?)\s*\+?\s*cgpa/i);
  const floor = Number(cgpa?.[1] ?? 0);
  const meets = (s: Student) =>
    !cgpa ||
    (/(below|under|<(?!=))/.test(raw.toLowerCase())
      ? s.cgpa < floor
      : /above|over|>(?!=)/.test(raw.toLowerCase())
        ? s.cgpa > floor
        : raw.includes("<=")
          ? s.cgpa <= floor
          : s.cgpa >= floor);
  const subset = d.students.filter(
    (s) =>
      (!branch || s.branch === branch) &&
      (!student || s.id === student.id) &&
      meets(s) &&
      (!/\bbacklogs?\b/.test(q) ||
        student ||
        (/\b(no|zero|0|without|without any) (active )?backlogs?\b/.test(q)
          ? s.backlogs === 0
          : s.backlogs > 0)),
  );
  const studentIds = new Set(subset.map((p) => p.id)),
    driveIds = new Set(jobList.map((j) => j.id));
  const apps = d.applications.filter(
    (a) =>
      (!referenced || referenced.id === a.id) &&
      studentIds.has(a.student_id) &&
      driveIds.has(a.drive_id),
  );
  const subsetLabel = [
    branch,
    cgpa
      ? "CGPA " +
        (/below|under|<(?!=)/i.test(raw)
          ? "< "
          : /above|over|>(?!=)/i.test(raw)
            ? "> "
            : raw.includes("<=")
              ? "≤ "
              : "≥ ") +
        floor
      : "",
    student?.name,
    one ? role(one) : d.companies.find((c) => c.id === companyId)?.name,
  ]
    .filter(Boolean)
    .join(" · ");
  const suffix = subsetLabel ? " · " + subsetLabel : "";
  if (/\b(export|download|csv|spreadsheet)\b/.test(q)) {
    if (!one && !jobList.length)
      return {
        text: "I could not find a matching drive. Try its exact title.",
      };
    if (!one)
      return {
        text: "Which drive should I export? Pick one opening. Each CSV covers the whole drive.",
        rows: jobList.map((j) => ({
          ...openingRow(j),
          to: undefined,
          ask: "Export drive ID " + j.id,
        })),
      };
    if (branch || student || cgpa || stages.some((s) => has(s)))
      return {
        text: "CSV export includes the entire drive. I won’t include additional applicants without your explicit request.",
        suggest: ["Export drive ID " + one.id],
      };
    return {
      text: "Download the full drive CSV?",
      context,
      proposal: {
        id: one.id,
        action: "export",
        description:
          role(one) +
          " · " +
          count(apps.length, "applicant") +
          ". Includes email, CGPA and internal status.",
        label: "Download CSV",
        success: "Downloaded the applicant CSV for " + role(one) + ".",
      },
    };
  }
  if (
    /\b(verify|approve)\b/.test(q) &&
    !/(need|needs|waiting|pending|left|unverified|how to|who should|who do i|whom should)/.test(
      q,
    )
  ) {
    if (!student)
      return {
        text: "Please specify one student by full name or email after checking their academic record.",
        suggest: ["Who needs verification?"],
      };
    if (student.verified)
      return { text: student.name + " is already verified.", context };
    return {
      text: "Check every field against the official academic record before confirming.",
      context,
      proposal: {
        action: "verify",
        id: student.id,
        body: academics(student),
        label: "Verify profile",
        success:
          "Verified " + student.name + ". Eligibility will be recalculated.",
        description: [
          student.name,
          student.email,
          student.university,
          student.degree + " · " + student.branch + " · " + student.grad_year,
          student.cgpa + " CGPA · " + student.backlogs + " active backlogs",
        ].join("\n"),
      },
    };
  }
  if (/\b(remind|reminder|reminders)\b/.test(q)) {
    const bookings = d.interviews
      .filter(
        (i) =>
          Date.parse(i.starts) > Date.now() &&
          apps.some((a) => a.id === i.application_id && a.status === i.round),
      )
      .sort((a, b) => Date.parse(a.starts) - Date.parse(b.starts));
    if (!bookings.length)
      return {
        text: "I found no upcoming interview for that request. Nothing has been sent.",
        context,
      };
    if (bookings.length > 1 || (!student && !referenced))
      return {
        text: "Which interview should I draft a reminder for? You can review and share the text yourself.",
        rows: bookings.map((i) => ({
          title: appTitle(apps.find((a) => a.id === i.application_id)!),
          detail:
            i.round + " · " + date(i.starts, true) + " · #" + i.application_id,
          ask: "Draft a reminder for application #" + i.application_id,
        })),
        context,
      };
    const slot = bookings[0];
    const a = apps.find((x) => x.id === slot.application_id)!;
    const person = people.get(a.student_id)!;
    const job = openings.get(a.drive_id)!;
    return {
      text: [
        "Reminder draft · Nothing has been sent",
        "",
        "Hi " + person.name + ",",
        "A reminder that your " +
          slot.round.toLowerCase() +
          " for " +
          job.title +
          " at " +
          company(job) +
          " is scheduled for " +
          date(slot.starts, true) +
          " (" +
          Intl.DateTimeFormat().resolvedOptions().timeZone +
          ").",
        "Venue or link: " + slot.venue,
        "Please let the placement office know if you have a scheduling conflict.",
        "",
        d.user.name,
        "Placement Office",
      ].join("\n"),
      context: { ...context, application: a.id },
      rows: [appRow(a)],
    };
  }
  const shortlist =
    /\bshortlist\b/.test(q) &&
    !/(show|who|list of|on the|in the|how many)/.test(q);
  const schedule =
    /\b(reschedule|arrange|book|set up|schedule)\b/.test(q) &&
    !/(interview schedule|my schedule|what|show|next interviews|today s schedule|today schedule|upcoming|agenda|list interviews)/.test(
      q,
    );
  const review = /\b(move|advance|start|put)\b/.test(q) && has("under review");
  if (shortlist || review || schedule) {
    if (!student && !referenced)
      return {
        text: "Tell me a student’s full name and company, or an application ID. I’ll show the exact record before any change.",
      };
    if ([shortlist, review, schedule].filter(Boolean).length > 1)
      return { text: "Ask me to perform one step at a time." };
    const ready = apps.filter((a) =>
      schedule
        ? ["Technical interview", "HR interview"].includes(a.status)
        : a.next.includes(shortlist ? "Shortlisted" : "Under review"),
    );
    if (!ready.length)
      return {
        text: !apps.length
          ? "I found no matching application."
          : schedule
            ? "Scheduling requires a technical or HR interview stage."
            : shortlist
              ? "Shortlisting requires an application under review."
              : "Only new applications can move to Under review.",
        rows: apps.map(appRow),
        context,
      };
    if ((!referenced && !one) || ready.length !== 1) {
      const verb = schedule
        ? "Schedule interview"
        : review
          ? "Move to under review"
          : "Shortlist";
      return {
        text: "Choose the exact application for " + student?.name + ".",
        rows: ready.map((a) => ({
          ...appRow(a),
          ask: verb + " for application #" + a.id,
          to: undefined,
        })),
        context,
      };
    }
    const a = ready[0],
      name = appTitle(a);
    if (schedule) {
      const slot = d.interviews.find(
        (i) => i.application_id === a.id && i.round === a.status,
      );
      const entered = timeParts(raw);
      return {
        text: "Check the time and venue. Saving this interview will notify the student.",
        context: { ...context, application: a.id },
        proposal: {
          action: "interview",
          id: a.id,
          label: slot ? "Reschedule interview" : "Schedule interview",
          description:
            name +
            "\n" +
            a.status +
            (slot
              ? "\nCurrent slot · " +
                date(slot.starts, true) +
                " · " +
                slot.venue
              : ""),
          body: {
            expected_round: a.status,
            previous_start: slot?.starts ?? null,
            previous_venue: slot?.venue ?? null,
          },
          slot: {
            starts: entered.starts,
            venue: entered.venue || slot?.venue || "",
          },
          success: "Interview saved for " + name + ".",
        },
      };
    }
    const status = shortlist ? "Shortlisted" : "Under review";
    return {
      text: "This update goes on the student’s timeline and sends an in-app notification.",
      context: { ...context, application: a.id },
      proposal: {
        action: "stage",
        id: a.id,
        body: { status },
        description: name + "\n" + a.status + " → " + status,
        label: shortlist ? "Confirm shortlist" : "Start review",
        success: name + " is now " + status.toLowerCase() + ".",
      },
    };
  }
  if (/\b(publish|release|select|offer to|promote)\b/.test(q))
    return {
      text: "Final decisions and publication stay with you. Open the relevant application to review the timeline and decide.",
      rows: apps.filter((a) => !a.published_at).map(appRow),
    };
  if (/\b(create|add|edit|send|change|update|extend|move|advance)\b/.test(q))
    return {
      text: "I can prepare a shortlist, start a review, book an interview, verify a profile or add a company. Please use the relevant workspace page for other changes.",
      suggest: examples,
    };
  let topic = classify(raw);
  if (/(eligible|eligibility|qualif|criteria|can .*apply)/.test(q))
    topic = "eligibility";
  else if (
    (/\b(pending|unverified|verification|awaiting approval)\b/.test(q) ||
      /who.*verify|left to verify/.test(q)) &&
    !has("applications")
  )
    topic = "pending";
  else if (/deadline|close soon|close this|closing|expire|last date/.test(q))
    topic = "closing";
  else if (
    /(analytics|statistics|conversion|placement rate|selection rate|how many offers|how many .*placed)/.test(
      q,
    )
  )
    topic = "stats";
  else if (
    /(applicant|applications?|applied|candidates?|under review|shortlisted|rejected|selected)/.test(
      q,
    ) ||
    referenced
  )
    topic = "applicants";
  else if (/(interview|meetings?|calendar|schedule)/.test(q))
    topic = "interviews";
  else if (/(student|cgpa|backlog|verified|profile)/.test(q) || student)
    topic = "students";
  else if (
    /(drives?|jobs?|opening|package|company|companies|employers)/.test(q) ||
    companyId ||
    driveId
  )
    topic = "drives";
  else if (follow && last.topic) topic = last.topic;
  if (!topic && branch) topic = "students";
  context.topic = topic;
  const pending = subset.filter((s) => !s.verified);
  const open = jobList.filter(openDrive);
  const slots = d.interviews
    .filter(
      (i) =>
        Date.parse(i.starts) > Date.now() &&
        apps.some((a) => a.id === i.application_id && a.status === i.round),
    )
    .sort((a, b) => Date.parse(a.starts) - Date.parse(b.starts));
  const windowDays = has("today") ? 0 : has("tomorrow") ? 1 : undefined;
  const inRange = (s: string) =>
    windowDays !== undefined
      ? localDate(s) === daysAhead(windowDays).toDateString()
      : has("week")
        ? Date.parse(s) < daysAhead(7).getTime()
        : true;
  if (topic === "brief") {
    const reviewCount = apps.filter((a) => a.status === "Applied").length;
    return {
      text: "Here’s your placement brief" + suffix + ".",
      context,
      rows: [
        {
          title: count(pending.length, "profile") + " awaiting verification",
          detail: "Check academic records",
          ask: examples[0],
        },
        {
          title:
            count(
              open.filter(
                (j) => Date.parse(j.deadline) < daysAhead(7).getTime(),
              ).length,
              "drive",
            ) + " closing within 7 days",
          detail: "Review application deadlines",
          ask: "Which drives close this week?",
        },
        {
          title: count(slots.length, "upcoming interview"),
          detail: slots.length
            ? "Next · " + date(slots[0].starts, true)
            : "No bookings",
          ask: examples[2],
        },
        {
          title: count(reviewCount, "new application"),
          detail: "Waiting for review",
          to: "/applications?status=Applied",
        },
      ],
    };
  }
  if (topic === "pending") {
    return {
      text:
        count(pending.length, "profile") +
        " awaiting verification" +
        suffix +
        ". Open a record to review it.",
      context,
      rows: pending.map(studentRow),
      suggest: pending.length ? ["Verify " + pending[0].email] : undefined,
    };
  }
  if (topic === "students") {
    if (!student && !isWrite) {
      const tokens = raw.split(/(\s+|[?!,.])/);
      const index = tokens.findIndex((t) => t.toUpperCase() === branch);
      if (index >= 0) tokens[index] = "{branch}";
      context.rosterQuery = index >= 0 ? tokens.join("") : raw + " {branch}";
    }
    if (student)
      return {
        text: [
          student.name + " · " + student.email,
          student.degree + " · " + student.branch + " · " + student.grad_year,
          student.cgpa + " CGPA · " + student.backlogs + " active backlogs",
          student.verified
            ? "Academic profile verified."
            : "Awaiting officer verification.",
          count(apps.length, "application"),
        ].join("\n"),
        context,
        rows: [studentRow(student)],
        suggest: [
          "Show their applications",
          "Which drives can they apply to?",
          ...(!student.verified ? ["Verify " + student.email] : []),
        ],
      };
    const found = has("verified") ? subset.filter((p) => p.verified) : subset;
    if (
      /^(find |look up |who is )/.test(q) &&
      !branch &&
      !cgpa &&
      !/students|verified|registered|backlog/.test(q)
    )
      return {
        text: "I couldn’t match that student. Try the full name or campus email.",
      };
    return {
      text: count(found.length, "matching student") + suffix + ".",
      rows: found.map(studentRow),
      context,
    };
  }
  if (
    topic === "drives" &&
    /companies|employers/.test(q) &&
    !companyId &&
    !driveId &&
    !/salary|highest|package/.test(q)
  ) {
    const active = new Set(open.map((j) => j.company_id));
    const list = d.companies.filter(
      (c) => !/open|recruiting|hiring|active/.test(q) || active.has(c.id),
    );
    return {
      text:
        count(list.length, "company", "companies") +
        " · " +
        count(open.length, "open drive") +
        ".",
      rows: list.map((c) => ({
        title: c.name,
        detail:
          c.sector +
          " · " +
          count(open.filter((j) => j.company_id === c.id).length, "open drive"),
        to: "/companies",
      })),
      context,
    };
  }
  if (topic === "drives" || topic === "closing") {
    const sorted = (
      has("closed") ? jobList.filter((j) => !openDrive(j)) : open
    ).filter((j) => inRange(j.deadline));
    if (topic === "closing")
      sorted.sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline));
    else if (/highest|salary|package|paying/.test(q))
      sorted.sort((a, b) => b.package - a.package);
    return {
      text:
        count(sorted.length, has("closed") ? "closed drive" : "open drive") +
        suffix +
        (topic === "closing" ? " · earliest deadlines first." : "."),
      context,
      rows: sorted.map(openingRow),
      suggest: one ? ["Show applicants for drive ID " + one.id] : undefined,
    };
  }
  if (topic === "eligibility") {
    const problems = (s: Student, j: Drive) =>
      [
        !openDrive(j) && "Deadline passed",
        !s.verified && "Academic review pending",
        s.cgpa < j.min_cgpa && "Minimum CGPA " + j.min_cgpa,
        !j.branches.includes(s.branch) && "Branch outside eligible list",
        s.backlogs > j.max_backlogs && "Maximum backlogs " + j.max_backlogs,
        s.grad_year !== j.grad_year && "Graduation year " + j.grad_year,
        apps.some((a) => a.student_id === s.id && a.drive_id === j.id) &&
          "Already applied",
      ].filter(Boolean);
    if (student) {
      const rows = jobList.map((j) => {
        const why = problems(student, j);
        return {
          ...openingRow(j),
          detail: why.length ? why.join(" · ") : "Can apply",
        };
      });
      const eligible = rows.filter((r) => r.detail === "Can apply");
      return {
        text:
          student.name +
          " can apply to " +
          count(eligible.length, "new drive") +
          "." +
          (!student.verified ? " Academic verification is pending." : ""),
        rows: one || has("why") || has("ineligible") ? rows : eligible,
        context,
      };
    }
    if (!one)
      return {
        text: "Choose a drive to check potential applicants, or name a student.",
        rows: open.map((j) => ({
          ...openingRow(j),
          to: undefined,
          ask: "Who is eligible for drive ID " + j.id + "?",
        })),
      };
    const eligible = subset.filter((s) => !problems(s, one).length);
    return {
      text:
        count(eligible.length, "student") +
        " can still apply for " +
        role(one) +
        ". Minimum CGPA " +
        one.min_cgpa +
        ", class of " +
        one.grad_year +
        ", up to " +
        one.max_backlogs +
        " backlogs. Branches · " +
        one.branches.join(", "),
      rows: eligible.map(studentRow),
      context,
    };
  }
  if (topic === "interviews") {
    const selected = slots.filter((i) => inRange(i.starts));
    return {
      text:
        count(selected.length, "upcoming interview") +
        suffix +
        " · " +
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      context,
      suggest: selected.length
        ? ["Draft a reminder for application #" + selected[0].application_id]
        : undefined,
      rows: selected.map((i) => ({
        title: appTitle(apps.find((a) => a.id === i.application_id)!),
        detail:
          i.round +
          " · " +
          date(i.starts, true) +
          " · " +
          i.venue +
          " · #" +
          i.application_id,
        to: "/applications?id=" + i.application_id,
      })),
    };
  }
  if (topic === "applicants") {
    const requested = stages.find((s) => has(s) && s !== "Applied");
    const list = apps.filter((a) =>
      requested
        ? a.status === requested
        : !has("new") || a.status === "Applied",
    );
    return {
      text:
        count(list.length, "application") +
        suffix +
        (requested ? " · " + requested : "") +
        ".",
      rows: list.map(appRow),
      context,
      suggest:
        one && !student && !branch && !cgpa && !requested
          ? ["Export drive ID " + one.id]
          : undefined,
    };
  }
  if (topic === "stats") {
    const offers = apps.filter(
      (a) => a.status === "Selected" && a.published_at,
    );
    const interviewCount = apps.filter((a) =>
      a.history.some((h) => h.status === "Technical interview"),
    ).length;
    const rate = (n: number) =>
      n ? ((100 * offers.length) / n).toFixed(1) + "%" : "No data";
    return {
      text: [
        "Placement statistics" + suffix,
        count(apps.length, "application"),
        count(offers.length, "published offer") +
          " · " +
          new Set(offers.map((a) => a.student_id)).size +
          " distinct students placed",
        "Selection rate · " + rate(apps.length),
        "Interview to offer · " + rate(interviewCount),
      ].join("\n"),
      rows: [
        {
          title: "Open analytics",
          detail: "Explore all branches and salary distribution",
          to: "/analytics",
        },
      ],
      context,
    };
  }
  if (topic === "audit")
    return {
      text: "Latest officer actions",
      rows: d.logs.slice(0, 10).map((x) => ({
        title: x.action,
        detail: x.by + " · " + date(x.at, true),
        to: "/audit",
      })),
      context,
    };
  return topic === "help"
    ? help()
    : {
        text: "I couldn’t match that to a placement task. Try asking about a student, an opening or a deadline.",
        suggest: examples,
      };
}
