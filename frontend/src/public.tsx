import { useContext, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  ChevronDown,
  Menu,
  X,
  GraduationCap,
  UserRoundCheck,
  ListChecks,
  CalendarCheck2,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  Settings,
  Logo,
  Theme,
  DemoButtons,
  Facts,
  RoleHead,
  Empty,
} from "./shared";
import { message, type Student } from "./model";
import Campus from "./Campus";

export function Landing() {
  const { config } = useContext(Settings);
  const [all, setAll] = useState(false),
    [menu, setMenu] = useState(false);
  function jump(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    setMenu(false);
  }
  return (
    <div className="landing">
      <header className="container-x site-header">
        <Logo />
        <nav className={menu ? "shown" : ""}>
          {["Open drives", "How it works", "FAQ"].map((label) => (
            <button key={label} onClick={() => jump(label)}>
              {label}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <Theme />
          <Link className="sign" to="/login">
            Sign in
          </Link>
          <Link to="/register" className="btn ink">
            Get started <ArrowUpRight />
          </Link>
          <button
            className="mobile icon"
            aria-label="Menu"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main>
        <section className="container-x hero">
          <div className="intro">
            <div className="eyebrow">
              <GraduationCap size={19} /> Campus placement platform
            </div>
            <h1>
              From campus
              <br />
              to <em>career.</em>
            </h1>
            <p>
              Find drives you qualify for, track applications and stay on top of
              interviews. All in one place.
            </p>
            <DemoButtons />
            {config.demo && (
              <div className="small muted sample">
                <i />
                Explore with fictional campus data
              </div>
            )}
          </div>
          <Campus />
        </section>
        <section className="drive-strip" id="Open drives">
          <div className="container-x">
            <div className="between mb-6">
              <h2>Open drives</h2>
              {config.listings.length > 3 && (
                <button className="link" onClick={() => setAll(!all)}>
                  {all ? "Show fewer" : "View all drives"}
                  <ArrowUpRight />
                </button>
              )}
            </div>
            <div className="tiles">
              {config.listings.slice(0, all ? undefined : 3).map((d) => (
                <Link
                  className="panel job hoverable"
                  key={d.id}
                  to={"/login?drive=" + d.id}
                >
                  <RoleHead d={d} company={d.company} />
                  <Facts d={d} />
                  <div className="between divider-top small">
                    <span>Sign in to check eligibility</span>
                    <ArrowUpRight size={18} />
                  </div>
                </Link>
              ))}
            </div>
            {!config.listings.length && (
              <Empty>
                No open drives right now. Check back for the next announcement.
              </Empty>
            )}
          </div>
        </section>
        <section className="container-x explain" id="How it works">
          <h2>How it works</h2>
          <div className="tiles">
            <article>
              <UserRoundCheck />
              <h3>Build your profile</h3>
              <p>
                Add your academic details and résumé. Your placement officer
                verifies your records.
              </p>
            </article>
            <article>
              <ListChecks />
              <h3>Check eligibility</h3>
              <p>
                See how your profile matches each drive and apply before the
                deadline.
              </p>
            </article>
            <article>
              <CalendarCheck2 />
              <h3>Follow your application</h3>
              <p>
                Track each round, check interview details and see your results
                when they’re released.
              </p>
            </article>
          </div>
        </section>
        <section id="FAQ" className="container-x faq">
          <h2>Frequently asked questions</h2>
          {[
            [
              "Who can use DriveDesk?",
              "Students can register here. Placement officers sign in with an account provided by their campus administrator.",
            ],
            [
              "What determines eligibility?",
              "Each drive sets its own branches, graduation year, minimum CGPA and backlog limit. You’ll see any unmet requirements in the drive details.",
            ],
            [
              "Can I update my profile?",
              "Yes. Editing academic details requires fresh verification. You can change your skills, name or résumé without losing verification.",
            ],
            [
              "Who can access my résumé?",
              "You and authorized placement officers can download it. Other students cannot.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <ChevronDown size={18} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
      </main>
      <footer className="container-x between">
        <Logo />
        <Link className="link" to="/login">
          Sign in <ArrowUpRight />
        </Link>
      </footer>
    </div>
  );
}
export function ProfileFields({ p }: { p?: Student }) {
  const { config } = useContext(Settings);
  return (
    <>
      <label>
        Full name
        <input
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={80}
          defaultValue={p?.name}
        />
      </label>
      <label>
        University
        <input
          name="university"
          required
          minLength={2}
          maxLength={120}
          defaultValue={p?.university}
        />
      </label>
      <label>
        Degree
        <input
          name="degree"
          required
          defaultValue={p?.degree ?? "B.Tech"}
          maxLength={50}
        />
      </label>
      <label>
        Branch
        <select name="branch" defaultValue={p?.branch}>
          {config.branches.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
      </label>
      <label>
        CGPA
        <input
          name="cgpa"
          required
          type="number"
          step=".01"
          min="0"
          max="10"
          defaultValue={p?.cgpa}
        />
      </label>
      <label>
        Graduation year
        <input
          name="grad_year"
          required
          type="number"
          min="2000"
          max="2100"
          defaultValue={p?.grad_year ?? new Date().getFullYear() + 2}
        />
      </label>
      <label>
        Active backlogs
        <input
          name="backlogs"
          required
          type="number"
          min="0"
          max="99"
          defaultValue={p?.backlogs ?? 0}
        />
      </label>
      <label>
        Skills, comma separated
        <input
          name="skills"
          defaultValue={p?.skills.join(", ")}
          placeholder="Python, Java, SQL"
        />
      </label>
    </>
  );
}
export function fields(el: HTMLFormElement) {
  const data = Object.fromEntries(new FormData(el));
  return {
    ...data,
    skills: String(data.skills ?? "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean),
  };
}
export function AuthPage({ register = false }: { register?: boolean }) {
  const { authenticate, config } = useContext(Settings);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [show, setShow] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const data = register
      ? fields(e.currentTarget)
      : Object.fromEntries(new FormData(e.currentTarget));
    try {
      await authenticate(data, register);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth container-x">
      <header className="between">
        <Logo />
        <Theme />
      </header>
      <div className="authgrid">
        <aside>
          <h1>
            From campus
            <br />
            to <em>career.</em>
          </h1>
          <Campus />
        </aside>
        <section className="panel padded">
          <h2>{register ? "Create a student account" : "Welcome back"}</h2>
          <p className="muted mb-6">
            {register
              ? "An officer will verify your academic details."
              : "Sign in with your student or placement officer account."}
          </p>
          <form onSubmit={submit} className={register ? "formgrid" : "stack"}>
            {register && <ProfileFields />}
            <label>
              Email address
              <input
                type="email"
                autoComplete="email"
                name="email"
                required
                maxLength={254}
              />
            </label>
            <label>
              Password
              <div className="secret">
                <input
                  type={show ? "text" : "password"}
                  name="password"
                  autoComplete={register ? "new-password" : "current-password"}
                  required
                  maxLength={128}
                  minLength={register ? 12 : 1}
                />
                <button
                  className="icon"
                  aria-label={show ? "Hide password" : "Show password"}
                  type="button"
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </label>
            {register && (
              <p className="muted small full">
                Use 12+ characters, including a letter and a number.
              </p>
            )}
            {error && (
              <p className="error full" role="alert">
                {error}
              </p>
            )}
            <button className="btn primary full" disabled={busy}>
              {busy ? "One moment…" : register ? "Create account" : "Sign in"}
            </button>
          </form>
          <p className="small mt-5">
            {register ? "Already registered? " : "New student? "}
            <Link className="accent" to={register ? "/login" : "/register"}>
              {register ? "Sign in" : "Create account"}
            </Link>
          </p>
          {config.demo && !register && (
            <div className="divider-top">
              <p className="small muted mb-3">Try a fictional demo account</p>
              <DemoButtons />
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
