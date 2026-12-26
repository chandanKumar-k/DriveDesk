import { useSearchParams } from "react-router-dom";
import { useRef, useState, type FormEvent } from "react";
import { Download, Upload, ShieldCheck } from "lucide-react";
import {
  academics,
  api,
  date,
  download,
  initials,
  type Student,
} from "./model";
import { Dialog, Status, Empty, useDesk } from "./shared";
import { SearchBox } from "./drives";
import { ProfileFields, fields } from "./public";
export function ResumeLink({ p }: { p: Student }) {
  const { run, busy } = useDesk();
  return p.resume ? (
    <button
      className="btn compact"
      disabled={busy}
      onClick={() =>
        run(
          () =>
            download(
              "/students/" + p.id + "/resume",
              "resume-" + p.id + ".pdf",
            ),
          "Résumé downloaded",
        )
      }
    >
      <Download /> Download résumé
    </button>
  ) : (
    <p className="small muted">No résumé uploaded</p>
  );
}
export function StudentCard({ p }: { p: Student }) {
  return (
    <div className="line">
      <span className="avatar">{initials(p.name)}</span>
      <div className="grow min-w-0">
        <h3>{p.name}</h3>
        <p className="muted small break-all">{p.email}</p>
      </div>
      <Status value={p.verified ? "Verified" : "Pending"} />
    </div>
  );
}
export function People() {
  const { data: d, busy, run } = useDesk();
  const [q, setQ] = useState(""),
    [show, setShow] = useState("All students");
  const [params, setParams] = useSearchParams();
  const id = Number(params.get("id"));
  const select = (key: number) => setParams(key ? { id: String(key) } : {});
  const students = d.students.filter(
    (p) =>
      (show === "All students" || (show === "Verified") === p.verified) &&
      [p.name, p.email, p.branch, p.university, ...p.skills]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const p = d.students.find((p) => p.id === id);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Students</h1>
          <p className="muted">
            {d.students.filter((s) => !s.verified).length} profiles awaiting
            verification
          </p>
        </div>
      </div>
      <div className="toolbar">
        <SearchBox
          value={q}
          set={setQ}
          placeholder="Search students, skills or branch"
        />
        <select
          value={show}
          aria-label="Verification"
          onChange={(e) => setShow(e.target.value)}
        >
          <option>All students</option>
          <option>Pending</option>
          <option>Verified</option>
        </select>
      </div>
      <div className="panel rows">
        {students.map((p) => (
          <button className="rowbtn" key={p.id} onClick={() => select(p.id)}>
            <StudentCard p={p} />
          </button>
        ))}
        {!students.length && <Empty>No students found.</Empty>}
      </div>
      {p && (
        <Dialog title="Student record" close={() => select(0)}>
          <div className="stack">
            <StudentCard p={p} />
            <div className="well stack">
              <strong>{p.university}</strong>
              <p>
                {p.degree} · {p.branch} · Class of {p.grad_year}
              </p>
              <p>
                CGPA {p.cgpa} · {p.backlogs} active backlogs
              </p>
              <p>{p.skills.join(" · ")}</p>
            </div>
            <ResumeLink p={p} />
            {!p.verified && (
              <>
                <p className="small">
                  Check the academic details against campus records before
                  verifying.
                </p>
                <button
                  disabled={busy}
                  className="btn primary"
                  onClick={() =>
                    run(
                      () =>
                        api(
                          "/students/" + p.id + "/verify",
                          "POST",
                          academics(p),
                        ),
                      "Academic profile verified",
                      () => select(0),
                    )
                  }
                >
                  <ShieldCheck /> Verify profile
                </button>
              </>
            )}
          </div>
        </Dialog>
      )}
    </>
  );
}
export function Profile() {
  const { data, run, busy } = useDesk();
  const p = data.students[0];
  const file = useRef<HTMLInputElement>(null);
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = fields(e.currentTarget);
    void run(() => api("/profile", "PUT", body), "Profile saved");
  }
  return (
    <>
      <div className="page-head">
        <h1>My profile</h1>
      </div>
      <div className="split">
        <div className="panel padded">
          <StudentCard p={p} />
          <p className="small muted my-5">
            Changes to your academic details need fresh verification. Editing
            your name or skills keeps your current status.
          </p>
          <form className="formgrid" onSubmit={save}>
            <ProfileFields p={p} />
            <div className="full actions">
              <button disabled={busy} className="btn primary">
                Save changes
              </button>
            </div>
          </form>
        </div>
        <div className="panel padded stack">
          <h2>Résumé</h2>
          <p className="small muted">
            Private to you and campus placement officers. Upload a PDF of up to
            2 MB and 10 pages.
          </p>
          {p.resume && <p className="small">Updated {date(p.resume, true)}</p>}
          <ResumeLink p={p} />
          <input
            ref={file}
            type="file"
            hidden
            accept="application/pdf,.pdf"
            aria-label="PDF résumé"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void run(() => api("/resume", "PUT", f), "Résumé updated");
              e.target.value = "";
            }}
          />
          <button
            disabled={busy}
            className="btn"
            onClick={() => file.current?.click()}
          >
            <Upload />
            {p.resume ? "Replace PDF" : "Upload PDF"}
          </button>
        </div>
      </div>
    </>
  );
}
