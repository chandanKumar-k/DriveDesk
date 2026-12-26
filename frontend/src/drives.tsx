import { useState, useContext, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Bookmark,
  BookmarkCheck,
  Download,
  Plus,
  Search,
  ArrowRight,
  CheckCircle2,
  Pencil,
  Trash2,
} from "lucide-react";
import {
  Settings,
  useDesk,
  Mark,
  RoleHead,
  Dialog,
  Status,
  Facts,
  Empty,
  Confirm,
} from "./shared";
import {
  type Company,
  type Drive,
  api,
  download,
  openDrive,
  inputDate,
  date,
} from "./model";

export function SearchBox({
  value,
  set,
  placeholder,
}: {
  value: string;
  set: (s: string) => void;
  placeholder: string;
}) {
  return (
    <div className="search">
      <Search />
      <input
        aria-label={placeholder}
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  );
}
function CompanyForm({ c, close }: { c?: Company; close: () => void }) {
  const { run, busy } = useDesk();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    void run(
      () =>
        api(c ? "/companies/" + c.id : "/companies", c ? "PUT" : "POST", body),
      "Company saved",
      close,
    );
  }
  return (
    <Dialog close={close} title={c ? "Edit company" : "New company"}>
      <form onSubmit={submit} className="stack">
        <label>
          Company name
          <input
            required
            name="name"
            maxLength={80}
            minLength={2}
            defaultValue={c?.name}
          />
        </label>
        <label>
          Sector
          <input
            required
            name="sector"
            maxLength={80}
            minLength={2}
            defaultValue={c?.sector}
          />
        </label>
        <button disabled={busy} className="btn primary">
          Save company
        </button>
      </form>
    </Dialog>
  );
}
export function Companies() {
  const { data, run } = useDesk();
  const [editing, setEditing] = useState<Company | null>(),
    [removing, setRemoving] = useState<Company>(),
    [q, setQ] = useState("");
  const list = data.companies.filter((x) =>
    (x.name + x.sector).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <div className="page-head">
        <h1>Companies</h1>
        <button className="btn primary" onClick={() => setEditing(null)}>
          <Plus /> New company
        </button>
      </div>
      <div className="toolbar">
        <SearchBox value={q} set={setQ} placeholder="Search companies" />
      </div>
      <div className="panel rows">
        {list.map((c) => (
          <div className="line" key={c.id}>
            <Mark id={c.id} />
            <div className="grow">
              <h3>{c.name}</h3>
              <p className="muted small">
                {c.sector} ·{" "}
                {data.drives.filter((d) => d.company_id === c.id).length} drives
              </p>
            </div>
            <button
              className="icon"
              aria-label={"Edit " + c.name}
              onClick={() => setEditing(c)}
            >
              <Pencil />
            </button>
            <button
              className="icon"
              aria-label={"Delete " + c.name}
              onClick={() => setRemoving(c)}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        {!list.length && <Empty>No companies found.</Empty>}
      </div>
      {editing !== undefined && (
        <CompanyForm
          c={editing ?? undefined}
          close={() => setEditing(undefined)}
        />
      )}
      {removing && (
        <Confirm
          title="Delete company?"
          text={
            removing.name +
            " can only be deleted if there are no associated drives."
          }
          close={() => setRemoving(undefined)}
          act={() =>
            run(
              () => api("/companies/" + removing.id, "DELETE"),
              "Company deleted",
              () => setRemoving(undefined),
            )
          }
        />
      )}
    </>
  );
}
function DriveForm({ d, close }: { d?: Drive; close: () => void }) {
  const { data, run, busy } = useDesk();
  const { config } = useContext(Settings);
  const [branches, set] = useState(d?.branches ?? []),
    [error, show] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!branches.length) {
      show("Select at least one eligible branch.");
      return;
    }
    const form = Object.fromEntries(new FormData(e.currentTarget));
    const body = {
      ...form,
      branches,
      deadline: new Date(String(form.deadline)).toISOString(),
    };
    void run(
      () => api(d ? "/drives/" + d.id : "/drives", d ? "PUT" : "POST", body),
      "Drive saved",
      close,
    );
  }
  return (
    <Dialog wide title={d ? "Edit drive" : "New drive"} close={close}>
      {!data.companies.length ? (
        <Link to="/companies" className="link">
          Add a company first <ArrowRight />
        </Link>
      ) : (
        <form className="formgrid" onSubmit={submit}>
          <label>
            Company
            <select name="company_id" defaultValue={d?.company_id}>
              {data.companies.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Job title
            <input
              name="title"
              defaultValue={d?.title}
              required
              minLength={2}
              maxLength={110}
            />
          </label>
          <label>
            Location
            <input
              name="location"
              defaultValue={d?.location}
              required
              minLength={2}
              maxLength={80}
            />
          </label>
          <label>
            Annual package (₹ LPA)
            <input
              name="package"
              type="number"
              defaultValue={d?.package}
              step=".01"
              min=".01"
              required
            />
          </label>
          <label className="full">
            Description
            <textarea
              name="description"
              defaultValue={d?.description}
              minLength={10}
              maxLength={4000}
              required
            />
          </label>
          <label>
            Deadline (local time)
            <input
              type="datetime-local"
              name="deadline"
              defaultValue={inputDate(d?.deadline)}
              required
            />
          </label>
          <label>
            Graduation year
            <input
              name="grad_year"
              type="number"
              min="2000"
              max="2100"
              required
              defaultValue={d?.grad_year ?? new Date().getFullYear() + 2}
            />
          </label>
          <label>
            Minimum CGPA
            <input
              type="number"
              name="min_cgpa"
              step=".01"
              min="0"
              max="10"
              required
              defaultValue={d?.min_cgpa ?? 7}
            />
          </label>
          <label>
            Maximum backlogs
            <input
              type="number"
              name="max_backlogs"
              min="0"
              max="99"
              required
              defaultValue={d?.max_backlogs ?? 0}
            />
          </label>
          <fieldset className="full">
            <legend>Eligible branches</legend>
            <div className="flex flex-wrap gap-2 mt-2">
              {config.branches.map((b) => (
                <button
                  type="button"
                  key={b}
                  className={
                    "btn compact " + (branches.includes(b) ? "ink" : "")
                  }
                  aria-pressed={branches.includes(b)}
                  onClick={() =>
                    set(
                      branches.includes(b)
                        ? branches.filter((x) => x !== b)
                        : [...branches, b],
                    )
                  }
                >
                  {b}
                </button>
              ))}
            </div>
            {error && !branches.length && (
              <small className="error">{error}</small>
            )}
          </fieldset>
          <div className="full actions">
            <button className="btn" type="button" onClick={close}>
              Cancel
            </button>
            <button disabled={busy} className="btn primary">
              Save drive
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
function pick(d: Drive, staff: boolean, applied: boolean) {
  return applied
    ? "Applied"
    : !openDrive(d)
      ? "Closed"
      : staff
        ? "Open"
        : d.reasons.length
          ? "Ineligible"
          : "Eligible";
}
export function Drives({ saved = false }: { saved?: boolean }) {
  const { data: d, run, busy } = useDesk(),
    staff = d.user.officer;
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(""),
    [filter, setFilter] = useState(params.get("filter") || "All"),
    [sort, setSort] = useState("Closing soon");
  const [editing, setEdit] = useState<Drive | null>(),
    [deleting, setDelete] = useState(false),
    [applying, setApply] = useState(false);
  function close() {
    setParams({});
    setDelete(false);
    setApply(false);
  }
  const company = (x: Drive) =>
    d.companies.find((c) => c.id === x.company_id)!.name;
  const applied = (x: Drive) =>
    !staff && d.applications.some((a) => a.drive_id === x.id);
  const status = (x: Drive) => pick(x, staff, applied(x));
  const list = d.drives
    .filter(
      (x) =>
        (!saved || x.saved) &&
        (filter === "All" ||
          (filter === "Open" ? openDrive(x) : status(x) === filter)) &&
        [x.title, company(x), x.location]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Highest package"
        ? b.package - a.package
        : sort === "Company"
          ? company(a).localeCompare(company(b))
          : Number(openDrive(b)) - Number(openDrive(a)) ||
            Date.parse(a.deadline) - Date.parse(b.deadline),
    );
  const item = d.drives.find((x) => x.id === Number(params.get("drive")));
  function save(x: Drive) {
    return (
      <button
        disabled={busy}
        className={"icon " + (x.saved ? "accent" : "")}
        aria-label={(x.saved ? "Unsave " : "Save ") + x.title}
        onClick={() =>
          run(
            () => api("/drives/" + x.id + "/save", "POST"),
            x.saved ? "Removed from saved" : "Drive saved",
          )
        }
      >
        {x.saved ? <BookmarkCheck /> : <Bookmark />}
      </button>
    );
  }
  return (
    <>
      <div className="page-head">
        <div>
          <h1>{saved ? "Saved drives" : "Placement drives"}</h1>
          <p className="muted">
            {list.length} {list.length === 1 ? "opportunity" : "opportunities"}
          </p>
        </div>
        {staff && (
          <button className="btn primary" onClick={() => setEdit(null)}>
            <Plus /> New drive
          </button>
        )}
      </div>
      <div className="toolbar">
        <SearchBox
          value={q}
          set={setQ}
          placeholder="Search jobs, companies, cities"
        />
        <select
          aria-label="Filter drives"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {(staff
            ? ["All", "Open", "Closed"]
            : ["All", "Open", "Eligible", "Ineligible", "Applied", "Closed"]
          ).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          aria-label="Sort drives"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option>Closing soon</option>
          <option>Highest package</option>
          <option>Company</option>
        </select>
      </div>
      <div className="tiles">
        {list.map((x) => (
          <article className="job panel" key={x.id}>
            <div className="between">
              <RoleHead d={x} company={company(x)} />
              {!staff && save(x)}
            </div>
            <Facts d={x} />
            <div className="divider-top between">
              <Status value={status(x)} />
              <button
                className="link"
                onClick={() => setParams({ drive: String(x.id) })}
              >
                View details <ArrowRight />
              </button>
            </div>
          </article>
        ))}
      </div>
      {!list.length && (
        <Empty>
          {saved && !d.drives.some((x) => x.saved)
            ? "Bookmark drives to keep them here."
            : "No matching drives. Try another filter."}
        </Empty>
      )}
      {editing !== undefined && (
        <DriveForm d={editing ?? undefined} close={() => setEdit(undefined)} />
      )}
      {item && (
        <Dialog
          title={applying ? "Submit your application?" : "Drive details"}
          close={close}
        >
          <RoleHead d={item} company={company(item)} />
          <Facts d={item} />
          <p className="mb-4">{item.description}</p>
          <div className="well stack small">
            <strong>Eligibility requirements</strong>
            <p>
              CGPA ≥ {item.min_cgpa} · Backlogs ≤ {item.max_backlogs} · Class of{" "}
              {item.grad_year}
            </p>
            <p>{item.branches.join(" · ")}</p>
            <p>Closes {date(item.deadline, true)} (local)</p>
          </div>
          {staff ? (
            <>
              <div className="actions">
                <Link className="link" to={"/applications?drive=" + item.id}>
                  Applicants <ArrowRight />
                </Link>
                <button
                  disabled={busy}
                  className="btn compact"
                  onClick={() =>
                    run(
                      () =>
                        download(
                          "/drives/" + item.id + "/export",
                          "drive-" + item.id + ".csv",
                        ),
                      "CSV downloaded",
                    )
                  }
                >
                  <Download /> CSV
                </button>
                <button
                  className="btn compact"
                  onClick={() => {
                    setEdit(item);
                    close();
                  }}
                >
                  Edit drive
                </button>
                <button
                  className="icon"
                  aria-label="Delete drive"
                  onClick={() => setDelete(true)}
                >
                  <Trash2 />
                </button>
              </div>
              {deleting && (
                <Confirm
                  title="Delete this drive?"
                  text="This permanently removes the opening. Drives with applications must be closed instead."
                  close={() => setDelete(false)}
                  act={() =>
                    run(
                      () => api("/drives/" + item.id, "DELETE"),
                      "Drive deleted",
                      close,
                    )
                  }
                />
              )}
            </>
          ) : (
            <>
              <div className="mt-5">
                <Status value={status(item)} />
                {!applied(item) &&
                  item.reasons.map((r) => (
                    <p key={r} className="small mt-2">
                      {r}
                    </p>
                  ))}
              </div>
              {applying && (
                <p className="small mt-3">
                  Your profile and any uploaded résumé will be available to the
                  placement office. You can apply only once.
                </p>
              )}
              <div className="actions">
                {save(item)}
                {applied(item) ? (
                  <Link to={"/applications?drive=" + item.id} className="btn">
                    View application
                  </Link>
                ) : applying ? (
                  <>
                    <button className="btn" onClick={() => setApply(false)}>
                      Back
                    </button>
                    <button
                      disabled={busy}
                      className="btn primary"
                      onClick={() =>
                        run(
                          () => api("/drives/" + item.id + "/apply", "POST"),
                          "Application submitted",
                          close,
                        )
                      }
                    >
                      <CheckCircle2 />
                      Confirm application
                    </button>
                  </>
                ) : (
                  <button
                    className="btn primary"
                    disabled={status(item) !== "Eligible"}
                    onClick={() => setApply(true)}
                  >
                    Apply now <ArrowRight />
                  </button>
                )}
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
