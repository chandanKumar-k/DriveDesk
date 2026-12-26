import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  Users,
  ClipboardList,
  ArrowUpRight,
  CheckCheck,
  Clock,
  CheckCircle2,
  Award,
  ChevronRight,
  Download,
} from "lucide-react";
import {
  date,
  openDrive,
  api,
  stages,
  inputDate,
  type Entry,
  type Slot,
  type Desk,
  download,
  money,
} from "./model";
import {
  Status,
  Dialog,
  Empty,
  useDesk,
  RoleHead,
  Mark,
  Settings,
} from "./shared";
import { useContext } from "react";
import { ResumeLink, StudentCard } from "./students";
import { SearchBox } from "./drives";

function nextSlots(d: Desk) {
  return d.interviews.filter(
    (i) =>
      Date.parse(i.starts) > Date.now() &&
      d.applications.find((a) => a.id === i.application_id)?.status === i.round,
  );
}
function job(data: Desk, a: Entry) {
  const d = data.drives.find((d) => d.id === a.drive_id)!;
  return {
    d,
    c: data.companies.find((c) => c.id === d.company_id)!,
    p: data.students.find((p) => p.id === a.student_id)!,
  };
}
function SlotCard({ item }: { item: Slot }) {
  const { data } = useDesk();
  const a = data.applications.find((x) => x.id === item.application_id)!;
  const { d, c, p } = job(data, a),
    t = new Date(item.starts);
  return (
    <Link className="line rowbtn" to={"/applications?id=" + a.id}>
      <div className="datebox">
        <span>{t.toLocaleString("en", { month: "short" })}</span>
        {t.getDate()}
      </div>
      <div className="grow min-w-0">
        <h3>
          {data.user.officer ? p.name + " · " : ""}
          {c.name}
        </h3>
        <p className="small">
          {item.round} ·{" "}
          {t.toLocaleTimeString("en-IN", {
            hour: "numeric",
            minute: "2-digit",
          })}
        </p>
        <p className="small muted">
          {d.title} · {item.venue}
        </p>
      </div>
      <ChevronRight size={17} />
    </Link>
  );
}
export function Overview() {
  const { data: d } = useDesk();
  const { config } = useContext(Settings);
  const staff = d.user.officer;
  const slots = nextSlots(d);
  const open = d.drives.filter(openDrive);
  const fresh = open.filter(
    (x) =>
      !x.reasons.length && !d.applications.some((a) => a.drive_id === x.id),
  );
  const selected = d.applications.filter(
    (a) => a.status === "Selected" && a.published_at,
  );
  const stats: [string, number, typeof Users, string][] = [
    [
      staff ? "Open drives" : "Eligible drives",
      staff ? open.length : fresh.length,
      BriefcaseBusiness,
      staff ? "/drives?filter=Open" : "/drives?filter=Eligible",
    ],
    [
      staff ? "Applications received" : "Applications",
      d.applications.length,
      ClipboardList,
      "/applications",
    ],
    [
      staff ? "Registered students" : "Upcoming interviews",
      staff ? d.students.length : slots.length,
      staff ? Users : CalendarDays,
      staff ? "/students" : "/interviews",
    ],
    [
      staff ? "Published offers" : "Offers",
      selected.length,
      Award,
      staff
        ? "/applications?status=Published"
        : "/applications?status=Selected",
    ],
  ];
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Welcome back, {d.user.name.split(" ")[0]}</h1>
          <p className="muted">
            {staff
              ? "A look at your placement cycle."
              : "Here’s what’s happening with your placements."}
          </p>
        </div>
        {config.demo && <span className="pill amber">Fictional demo data</span>}
      </div>
      {!staff && !d.students[0].verified && (
        <Link className="banner" to="/profile">
          Your academic profile is awaiting officer verification. Review details{" "}
          <ArrowRight size={16} />
        </Link>
      )}
      <div className="metrics">
        {stats.map(([label, value, I, to]) => (
          <Link to={to} key={label} className="panel stat hoverable">
            <div className="between">
              <span className="stat-icon">
                <I size={19} />
              </span>
              <ArrowUpRight size={16} />
            </div>
            <strong>{value}</strong>
            <span>{label}</span>
          </Link>
        ))}
      </div>
      <div className="split">
        <section className="panel">
          <div className="panel-title">
            <h2>{staff ? "Closing soon" : "Recommended drives"}</h2>
            <Link to="/drives" className="link">
              View all <ArrowRight />
            </Link>
          </div>
          <div className="rows">
            {(staff ? open : fresh).slice(0, 5).map((x) => (
              <Link
                key={x.id}
                to={"/drives?drive=" + x.id}
                className="between rowbtn"
              >
                <RoleHead
                  d={x}
                  company={d.companies.find((c) => c.id === x.company_id)!.name}
                />
                <div className="text-right shrink-0 small">
                  <strong>{money(x.package)}</strong>
                  <p className="muted">{date(x.deadline)}</p>
                </div>
              </Link>
            ))}
            {!(staff ? open : fresh).length && (
              <Empty>No new matching opportunities.</Empty>
            )}
          </div>
        </section>
        <section className="panel">
          <div className="panel-title">
            <h2>Next interviews</h2>
            <Link aria-label="All interviews" className="icon" to="/interviews">
              <ArrowRight />
            </Link>
          </div>
          <div className="rows">
            {slots.slice(0, 3).map((i) => (
              <SlotCard key={i.id} item={i} />
            ))}
            {!slots.length && <Empty>No upcoming interviews.</Empty>}
          </div>
          <div className="padded">
            <Link
              className="well between small"
              to={staff ? "/students" : "/saved"}
            >
              {staff
                ? d.students.filter((p) => !p.verified).length +
                  " profiles to verify"
                : d.drives.filter((x) => x.saved).length + " saved drives"}
              <ArrowRight size={17} />
            </Link>
          </div>
        </section>
      </div>
      <section className="panel mt-5">
        <div className="panel-title">
          <h2>Recent applications</h2>
          <Link className="link" to="/applications">
            View all <ArrowRight />
          </Link>
        </div>
        <div className="rows">
          {d.applications.slice(0, 4).map((a) => (
            <AppRow key={a.id} entry={a} onClick={undefined} />
          ))}
          {!d.applications.length && (
            <Empty>Applications will appear here once submitted.</Empty>
          )}
        </div>
      </section>
    </>
  );
}
function AppRow({
  entry: a,
  onClick,
}: {
  entry: Entry;
  onClick?: (id: number) => void;
}) {
  const { data } = useDesk();
  const { d, c, p } = job(data, a);
  const contents = (
    <>
      <Mark id={c.id} />
      <div className="grow min-w-0">
        <h3>{data.user.officer ? p.name : d.title}</h3>
        <p className="small muted">
          {c.name}
          {data.user.officer ? " · " + d.title : ""} · {date(a.applied_at)}
        </p>
      </div>
      <Status value={a.status} />
      <ChevronRight size={16} />
    </>
  );
  return onClick ? (
    <button className="rowbtn line" onClick={() => onClick(a.id)}>
      {contents}
    </button>
  ) : (
    <Link to={"/applications?id=" + a.id} className="rowbtn line">
      {contents}
    </Link>
  );
}
function Detail({ a, close }: { a: Entry; close: () => void }) {
  const { data, run, busy } = useDesk(),
    staff = data.user.officer;
  const { d, c, p } = job(data, a);
  const [stage, setStage] = useState("");
  const base = "/applications/" + a.id;
  const slot = data.interviews.find(
    (x) => x.application_id === a.id && x.round === a.status,
  );
  const [scheduling, schedule] = useState(false);
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    void run(
      () =>
        api(base + "/interview", "PUT", {
          venue: fd.get("venue"),
          starts: new Date(String(fd.get("starts"))).toISOString(),
        }),
      "Interview saved",
      () => schedule(false),
    );
  }
  return (
    <Dialog title="Application details" close={close}>
      <RoleHead d={d} company={c.name} />
      {staff && (
        <div className="well stack mt-4">
          <StudentCard p={p} />
          <p className="small">
            {p.degree} · {p.branch} · {p.cgpa} CGPA · {p.grad_year}
          </p>
          <p className="small">{p.skills.join(" · ")}</p>
          <ResumeLink p={p} />
        </div>
      )}
      <h3 className="mt-6 mb-3">Application timeline</h3>
      <ol className="timeline">
        {a.history.map((h) => (
          <li key={h.status}>
            <CheckCircle2 size={18} />
            <span>{h.status}</span>
            <small className="muted">{date(h.at, true)}</small>
          </li>
        ))}
      </ol>
      {a.published_at && (
        <p className="small muted">Published {date(a.published_at, true)}</p>
      )}
      {slot && (
        <div className="well small">
          <strong>{slot.round}</strong>
          <p>
            {date(slot.starts, true)} · {slot.venue}
          </p>
        </div>
      )}
      {staff && (
        <div className="divider-top">
          {["Technical interview", "HR interview"].includes(a.status) &&
            !scheduling && (
              <button className="btn mb-4" onClick={() => schedule(true)}>
                <CalendarDays />
                {slot ? "Reschedule interview" : "Schedule interview"}
              </button>
            )}
          {scheduling ? (
            <form className="stack" onSubmit={save}>
              <label>
                Start time (local)
                <input
                  name="starts"
                  required
                  type="datetime-local"
                  min={inputDate(new Date().toISOString())}
                  defaultValue={inputDate(slot?.starts)}
                />
              </label>
              <label>
                Venue or meeting link
                <input
                  name="venue"
                  required
                  minLength={2}
                  maxLength={160}
                  defaultValue={slot?.venue}
                />
              </label>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => schedule(false)}
                >
                  Cancel
                </button>
                <button disabled={busy} className="btn primary">
                  Save interview
                </button>
              </div>
            </form>
          ) : a.next.length ? (
            <>
              <label>
                Next stage
                <select
                  value={stage}
                  onChange={(e) => setStage(e.target.value)}
                >
                  <option value="">Choose a stage</option>
                  {a.next.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              {["Selected", "Rejected"].includes(stage) && (
                <p className="small muted mt-2">
                  This decision is final. Publish separately when ready.
                </p>
              )}
              <div className="actions">
                <button
                  disabled={!stage || busy}
                  className="btn primary"
                  onClick={() =>
                    run(
                      () => api(base + "/stage", "POST", { status: stage }),
                      "Status updated",
                      () => setStage(""),
                    )
                  }
                >
                  Update status
                </button>
              </div>
            </>
          ) : (
            !a.published_at && (
              <>
                <p className="small">
                  The student cannot see this decision until you publish it.
                </p>
                <button
                  disabled={busy}
                  className="btn primary mt-4"
                  onClick={() =>
                    run(
                      () => api(base + "/publish", "POST"),
                      "Result published",
                    )
                  }
                >
                  Publish result
                </button>
              </>
            )
          )}
        </div>
      )}
    </Dialog>
  );
}
export function Applications() {
  const { data: d, busy, run } = useDesk(),
    staff = d.user.officer;
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(""),
    [status, setStatus] = useState(params.get("status") ?? ""),
    [drive, setDrive] = useState(params.get("drive") ?? ""),
    [limit, setLimit] = useState(20);
  const filtered = d.applications.filter((a) => {
    const { d: role, c, p } = job(d, a);
    return (
      (!drive || String(a.drive_id) === drive) &&
      (status === "Published"
        ? a.published_at && a.status === "Selected"
        : !status || status === a.status) &&
      [role.title, c.name, p.name, p.email]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase())
    );
  });
  const active = d.applications.find((a) => a.id === Number(params.get("id")));
  return (
    <>
      <div className="page-head">
        <div>
          <h1>{staff ? "Applicants" : "My applications"}</h1>
          <p className="muted">{filtered.length} matching applications</p>
        </div>
        {staff && drive && (
          <button
            className="btn"
            disabled={busy}
            onClick={() =>
              run(
                () =>
                  download(
                    "/drives/" + drive + "/export",
                    "drive-" + drive + ".csv",
                  ),
                "Drive CSV downloaded",
              )
            }
          >
            <Download />
            Export full drive
          </button>
        )}
      </div>
      <div className="toolbar">
        <SearchBox
          value={q}
          set={setQ}
          placeholder={
            staff ? "Search applicants or roles" : "Search applications"
          }
        />
        <select
          aria-label="Choose drive"
          value={drive}
          onChange={(e) => setDrive(e.target.value)}
        >
          <option value="">All drives</option>
          {d.drives.map((r) => (
            <option key={r.id} value={r.id}>
              {r.title} · {d.companies.find((c) => c.id === r.company_id)?.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Application status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All stages</option>
          {staff && <option value="Published">Published offers</option>}
          {stages.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <div className="panel rows">
        {filtered.slice(0, limit).map((a) => (
          <AppRow
            key={a.id}
            entry={a}
            onClick={(id) => setParams({ id: String(id) })}
          />
        ))}
        {!filtered.length && <Empty>No matching applications.</Empty>}
      </div>
      {filtered.length > limit && (
        <button className="btn mt-4" onClick={() => setLimit(limit + 20)}>
          Show more
        </button>
      )}
      {active && <Detail a={active} close={() => setParams({})} />}
    </>
  );
}
export function Interviews() {
  const { data } = useDesk(),
    slots = nextSlots(data);
  const [q, set] = useState("");
  const list = slots.filter((i) => {
    const { c, d, p } = job(
      data,
      data.applications.find((a) => a.id === i.application_id)!,
    );
    return [p.name, d.title, c.name, i.round, i.venue]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase());
  });
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Upcoming interviews</h1>
          <p className="muted">
            Times shown in {Intl.DateTimeFormat().resolvedOptions().timeZone}
          </p>
        </div>
        {data.user.officer && (
          <Link className="btn" to="/applications?status=Technical%20interview">
            <Clock />
            Schedule from applicants
          </Link>
        )}
      </div>
      <div className="toolbar">
        <SearchBox value={q} set={set} placeholder="Search interviews" />
      </div>
      <div className="panel rows">
        {list.map((i) => (
          <SlotCard key={i.id} item={i} />
        ))}
        {!list.length && <Empty>No upcoming interviews found.</Empty>}
      </div>
    </>
  );
}
export function Notifications() {
  const { data, run, busy } = useDesk();
  return (
    <>
      <div className="page-head">
        <h1>Notifications</h1>
        <button
          className="btn"
          disabled={busy || data.notices.every((n) => n.seen)}
          onClick={() =>
            run(() => api("/notifications/read", "POST"), "Marked as read")
          }
        >
          <CheckCheck />
          Mark all read
        </button>
      </div>
      <div className="panel rows">
        {data.notices.map((n) => (
          <div key={n.id} className="line">
            {!n.seen && <i className="dot" />}
            <div>
              <p className={n.seen ? "muted" : "font-semibold"}>{n.message}</p>
              <p className="small muted">{date(n.at, true)}</p>
            </div>
          </div>
        ))}
        {!data.notices.length && <Empty>You’re all caught up.</Empty>}
      </div>
    </>
  );
}
