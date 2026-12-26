import {
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
  lazy,
  Suspense,
} from "react";
import { createRoot } from "react-dom/client";
import {
  HashRouter,
  Routes,
  Route,
  NavLink,
  Navigate,
  Link,
  useNavigate,
  useLocation,
} from "react-router-dom";
import {
  PanelLeftClose,
  PanelLeftOpen,
  Bell,
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  BriefcaseBusiness,
  ClipboardList,
  CalendarDays,
  Bookmark,
  UserRound,
  Users,
  Building2,
  ChartColumn,
  History,
  Check,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import {
  type Config,
  type Desk,
  api,
  ApiError,
  initials,
  message,
  date,
} from "./model";
import {
  type Action,
  Settings,
  Workspace,
  Logo,
  Theme,
  Dialog,
  Empty,
  useDesk,
} from "./shared";
import { Landing, AuthPage } from "./public";
import { Overview, Applications, Interviews, Notifications } from "./progress";
import { Drives, Companies } from "./drives";
import { People, Profile } from "./students";
import "./style.css";
import { OfficerProfile } from "./OfficerProfile";
import { Pia } from "./assistant/Pia";
import "./assistant/pia.css";
const Analytics = lazy(() => import("./analytics"));
function Skeleton() {
  return (
    <div role="status" aria-label="Loading" className="skeleton">
      {[0, 1, 2].map((i) => (
        <div key={i} />
      ))}
    </div>
  );
}
function Shell() {
  const { data: d, logout, run, busy } = useDesk();
  const [mini, setMini] = useState(false),
    [mobile, setMobile] = useState(false),
    [signout, setSignout] = useState(false);
  const loc = useLocation();
  const u = d.user;
  const staff = u.officer;
  const navigate = useNavigate();
  const [profile, setProfile] = useState(false);
  function openProfile() {
    setMobile(false);
    if (staff) setProfile(true);
    else navigate("/profile");
  }
  const profileLabel = "Open profile for " + u.name;
  const nav: [string, string, typeof Menu, ReactNode][] = [
    ["/desk", "Overview", LayoutDashboard, <Overview />],
    ["/drives", "Placement drives", BriefcaseBusiness, <Drives key="all" />],
    [
      "/applications",
      staff ? "Applicants" : "Applications",
      ClipboardList,
      <Applications />,
    ],
    ["/interviews", "Interviews", CalendarDays, <Interviews />],
  ];
  if (staff)
    nav.push(
      ["/companies", "Companies", Building2, <Companies />],
      ["/students", "Students", Users, <People />],
      [
        "/analytics",
        "Analytics",
        ChartColumn,
        <Suspense fallback={<Skeleton />}>
          <Analytics />
        </Suspense>,
      ],
      [
        "/audit",
        "Audit log",
        History,
        <div className="panel rows">
          {d.logs.map((l) => (
            <div key={l.id}>
              <h3>{l.action}</h3>
              <p className="muted small">
                {l.by} · {date(l.at, true)}
              </p>
            </div>
          ))}
          {!d.logs.length && (
            <Empty>Administrative activity will appear here.</Empty>
          )}
        </div>,
      ],
    );
  else
    nav.push(
      ["/saved", "Saved drives", Bookmark, <Drives saved key="saved" />],
      ["/profile", "My profile", UserRound, <Profile />],
    );
  nav.push(["/notifications", "Notifications", Bell, <Notifications />]);
  const active = nav.find(([url]) => url === loc.pathname);
  const count = d.notices.filter((x) => !x.seen).length;
  useEffect(() => {
    setMobile(false);
    window.scrollTo(0, 0);
  }, [loc]);
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") setMobile(false);
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, []);
  if (!active) return <Navigate replace to="/desk" />;
  return (
    <div
      className={"shell " + (mini ? "mini " : "") + (mobile ? "opened" : "")}
    >
      {mobile && (
        <button
          aria-label="Dismiss menu"
          className="backdrop"
          onClick={() => setMobile(false)}
        />
      )}
      <aside className="rail">
        <div className="between">
          <Logo />
          <button
            className="icon mobile"
            aria-label="Close menu"
            onClick={() => setMobile(false)}
          >
            <X />
          </button>
        </div>
        <div className="rail-body">
          <span className="eyebrow">
            {staff ? "Officer" : "Student"} workspace
          </span>
          {nav.map(([url, label, Icon]) => (
            <NavLink key={url} title={label} aria-label={label} to={url}>
              <Icon />
              <span>{label}</span>
              {url === "/notifications" && count > 0 && <b>{count}</b>}
            </NavLink>
          ))}
        </div>
        <div className="rail-foot">
          <button
            aria-label={profileLabel}
            title={profileLabel}
            onClick={openProfile}
            className="account-shortcut"
          >
            <span className="avatar">{initials(u.name)}</span>
            <div className="min-w-0 flex-1">
              <strong className="block truncate">{u.name}</strong>
              <p className="small muted">
                {staff ? "Placement officer" : "Student"}
              </p>
            </div>
          </button>
          <button
            className="icon"
            aria-label="Sign out"
            title="Sign out"
            onClick={() => setSignout(true)}
          >
            <LogOut />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="top">
          <button
            className="icon desktop"
            aria-label="Toggle sidebar"
            onClick={() => setMini(!mini)}
          >
            {mini ? <PanelLeftOpen /> : <PanelLeftClose />}
          </button>
          <button
            className="icon mobile"
            aria-label="Open menu"
            onClick={() => setMobile(true)}
          >
            <Menu />
          </button>
          <span className="font-semibold">{active[1]}</span>
          <div className="spacer" />
          <button
            className="icon"
            disabled={busy}
            aria-label="Refresh data"
            title="Refresh data"
            onClick={() => run(async () => {}, "Up to date")}
          >
            <RefreshCw />
          </button>
          <Theme />
          <Link
            to="/notifications"
            aria-label="View notifications"
            className="icon relative"
          >
            <Bell />
            {count > 0 && <i className="dot" />}
          </Link>
          <button
            aria-label={profileLabel}
            title={profileLabel}
            onClick={openProfile}
            className="avatar"
          >
            {initials(u.name)}
          </button>
        </header>
        <main className="content">{active[3]}</main>
      </div>
      {staff && <Pia key={u.id} hidden={mobile || profile || signout} />}
      {staff && profile && <OfficerProfile close={() => setProfile(false)} />}
      {signout && (
        <Dialog title="Sign out?" close={() => setSignout(false)}>
          <p>You can sign back in any time.</p>
          <div className="actions">
            <button className="btn" onClick={() => setSignout(false)}>
              Cancel
            </button>
            <button className="btn ink" onClick={logout}>
              Sign out
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
function App() {
  const [config, setConfig] = useState<Config>(),
    [data, setData] = useState<Desk>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [dark, setDark] = useState(
    () => localStorage.getItem("dd-theme") === "dark",
  );
  const [toast, setToast] = useState({ message: "", bad: false });
  const nav = useNavigate(),
    loc = useLocation();
  const pending = useRef(false);
  const load = useCallback(async () => {
    setError("");
    try {
      const config = await api<Config>("/config");
      const desk = await api<Desk>("/desk").catch((e) => {
        if (e.status !== 401) throw e;
        return undefined;
      });
      setData(desk);
      setConfig(config);
    } catch (e) {
      setError(message(e));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("dd-theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    if (!toast.message) return;
    const id = setTimeout(() => setToast({ message: "", bad: false }), 4500);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  async function authenticate(body: object, register = false) {
    await api(register ? "/register" : "/login", "POST", body);
    const desk = await api<Desk>("/desk");
    setData(desk);
    nav(loc.search.includes("drive=") ? "/drives" + loc.search : "/desk", {
      replace: true,
    });
  }
  const run: Action = async (fn, note, after) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await fn();
      const desk = await api<Desk>("/desk");
      setData(desk);
      after?.();
      setToast({ message: note, bad: false });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setData(undefined);
        nav("/login");
      }
      if (
        document.querySelector("dialog[open]") &&
        !(e instanceof ApiError && e.status === 401)
      )
        window.dispatchEvent(
          new CustomEvent("action-error", { detail: message(e) }),
        );
      else setToast({ message: message(e), bad: true });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  async function logout() {
    try {
      await api("/logout", "POST");
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401)) {
        setToast({ message: message(e), bad: true });
        return;
      }
    }
    setData(undefined);
    nav("/");
    void load();
  }
  if (error)
    return (
      <div className="container-x py-16">
        <p role="alert">{error}</p>
        <button className="btn" onClick={load}>
          Try again
        </button>
      </div>
    );
  if (!config) return <Skeleton />;
  return (
    <Settings.Provider
      value={{ config, dark, toggle: () => setDark(!dark), authenticate }}
    >
      {data ? (
        <Workspace.Provider value={{ data, run, busy, logout }}>
          <Shell />
        </Workspace.Provider>
      ) : (
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<AuthPage key="login" />} />
          <Route
            path="/register"
            element={<AuthPage key="register" register />}
          />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      )}
      {toast.message && (
        <div role="status" className={"toast " + (toast.bad ? "bad" : "")}>
          {toast.bad ? <AlertCircle /> : <Check />}
          {toast.message}
        </div>
      )}
    </Settings.Provider>
  );
}
createRoot(document.getElementById("root")!).render(
  <HashRouter>
    <App />
  </HashRouter>,
);
