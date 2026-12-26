import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import {
  Asterisk,
  Hexagon,
  Mountain,
  Sparkle,
  Layers,
  Flower,
  Orbit,
  Box,
  X,
  Moon,
  Sun,
  ArrowRight,
  MapPin,
  CalendarDays,
} from "lucide-react";
import {
  type Desk,
  type Config,
  type Listing,
  money,
  date,
  message,
} from "./model";
export type Action = (
  fn: () => Promise<unknown>,
  note: string,
  after?: () => void,
) => Promise<void>;
export const Settings = createContext<{
  config: Config;
  dark: boolean;
  toggle: () => void;
  authenticate: (body: object, register?: boolean) => Promise<void>;
}>(null!);
export const Workspace = createContext<{
  data: Desk;
  run: Action;
  busy: boolean;
  logout: () => void;
}>(null!);
export const useDesk = () => useContext(Workspace);
export function Logo() {
  return (
    <Link className="logo" to="/">
      <img src="/mark.svg" width="34" alt="" />
      DriveDesk
    </Link>
  );
}
export function Theme() {
  const { dark, toggle } = useContext(Settings);
  return (
    <button
      type="button"
      className="icon"
      onClick={toggle}
      aria-label={dark ? "Use light mode" : "Use dark mode"}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
export function Dialog({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const listener = (event: Event) => {
      if ([...document.querySelectorAll("dialog[open]")].at(-1) === ref.current)
        setError((event as CustomEvent<string>).detail);
    };
    window.addEventListener("action-error", listener);
    return () => window.removeEventListener("action-error", listener);
  }, []);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "wide" : ""}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="inside">
        <div className="between mb-5">
          <h2>{title}</h2>
          <button
            type="button"
            className="icon"
            aria-label="Close"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {children}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </div>
    </dialog>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
export function Mark({ id }: { id: number }) {
  const i = (id - 1) % 8;
  const Icon = [
    Orbit,
    Mountain,
    Asterisk,
    Hexagon,
    Layers,
    Flower,
    Sparkle,
    Box,
  ][i];
  return (
    <div
      className="mark"
      style={{
        background: [
          "#5546dc",
          "#177562",
          "#fc632e",
          "#2261ab",
          "#273448",
          "#b54478",
          "#997321",
          "#427aa0",
        ][i],
      }}
    >
      <Icon strokeWidth={2.6} />
    </div>
  );
}
export function RoleHead({ d, company }: { d: Listing; company: string }) {
  return (
    <div className="flex gap-3 items-center min-w-0">
      <Mark id={d.company_id} />
      <div className="min-w-0">
        <h3>{d.title}</h3>
        <p className="muted small">{company}</p>
      </div>
    </div>
  );
}
export function Facts({ d }: { d: Listing }) {
  return (
    <div className="facts">
      <span>
        <MapPin />
        {d.location}
      </span>
      <span>{money(d.package)}</span>
      <span>
        <CalendarDays />
        {date(d.deadline)}
      </span>
    </div>
  );
}
export function Status({ value }: { value: string }) {
  const type = [
    "Verified",
    "Eligible",
    "Open",
    "Selected",
    "Shortlisted",
  ].includes(value)
    ? "green"
    : ["Rejected", "Closed", "Ineligible"].includes(value)
      ? "grey"
      : value === "Applied"
        ? "blue"
        : "amber";
  return <span className={"pill " + type}>{value}</span>;
}
export function DemoButtons() {
  const { config, authenticate } = useContext(Settings);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState("");
  if (!config.demo)
    return (
      <Link to="/register" className="btn primary">
        Create student account <ArrowRight />
      </Link>
    );
  async function launch(role: string) {
    setBusy(role);
    setError("");
    try {
      await authenticate({
        email: role.toLowerCase() + "@demo.example",
        password: role + "Demo!26",
      });
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy("");
    }
  }
  return (
    <div>
      <div className="flex flex-wrap gap-3 demos">
        {["Student", "Officer"].map((role) => (
          <button
            key={role}
            disabled={!!busy}
            className={"btn " + (role === "Student" ? "primary" : "")}
            onClick={() => launch(role)}
          >
            {busy === role ? "Opening…" : role + " demo"}
            <ArrowRight />
          </button>
        ))}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
export function Confirm({
  title,
  text,
  close,
  act,
}: {
  title: string;
  text: string;
  close: () => void;
  act: () => void;
}) {
  const { busy } = useDesk();
  return (
    <Dialog title={title} close={close}>
      <p>{text}</p>
      <div className="actions">
        <button className="btn" onClick={close}>
          Cancel
        </button>
        <button className="btn danger" disabled={busy} onClick={act}>
          Confirm
        </button>
      </div>
    </Dialog>
  );
}
