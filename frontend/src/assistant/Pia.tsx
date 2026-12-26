import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  CalendarClock,
  ChevronRight,
  ClipboardCheck,
  FilePenLine,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
  Clock3,
  Check,
  MessagesSquare,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useDesk } from "../shared";
import { api, download, inputDate, message, type Desk } from "../model";
import {
  examples,
  resolve,
  type Answer,
  type Context,
  type Proposal,
} from "./resolve";

type Turn = Answer & { question: string };
function Badge() {
  return (
    <svg
      aria-hidden="true"
      className="pia-badge"
      width="34"
      height="34"
      viewBox="0 0 36 36"
      fill="none"
    >
      <path
        d="M6 9.5C2.2 13.6 2 22.2 6.8 26.5L5.9 32l6.5-2.5c11.8 3.2 19.4-2.1 19.4-11.1 0-2.3-.5-4.3-1.6-5.9-1.3 2-3.2 2.6-5.2 1.9-1.2-.4-1.9-1.7-2.5-3.3l-2.6-1c-1.5-.7-2.1-1.8-2-3.4C13 5.9 8.7 6.8 6 9.5Z"
        fill="currentColor"
      />
      <rect
        x="10"
        y="15"
        width="3.1"
        height="6.6"
        rx="1.5"
        fill="var(--pia-base)"
      />
      <rect
        x="20"
        y="15"
        width="3.1"
        height="6.6"
        rx="1.5"
        fill="var(--pia-base)"
      />
      <path
        d="M26 0Q27.4 6 33.4 7.1Q27.5 8.3 26 14Q24.8 8.4 19 7.1Q24.7 6 26 0"
        fill="#ff7544"
      />
    </svg>
  );
}
function Review({
  task,
  confirm,
  cancel,
  disabled,
}: {
  task: Proposal;
  confirm: (t: Proposal) => void;
  cancel: () => void;
  disabled: boolean;
}) {
  const [checked, check] = useState(false);
  const [problem, setProblem] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!task.slot) return confirm(task);
    const f = new FormData(e.currentTarget);
    const start = new Date(String(f.get("starts")));
    const venue = String(f.get("venue")).trim();
    if (!Number.isFinite(start.valueOf()) || start.valueOf() <= Date.now())
      return setProblem("Choose a future time.");
    if (venue.length < 2) return setProblem("Enter a venue or a meeting link.");
    confirm({
      ...task,
      body: { ...task.body, starts: start.toISOString(), venue },
    });
  }
  return (
    <form className="pia-review" onSubmit={submit}>
      <strong>{task.description}</strong>
      {task.action === "verify" && (
        <label className="pia-check">
          <input
            required
            type="checkbox"
            checked={checked}
            onChange={(e) => check(e.target.checked)}
          />
          I checked the official academic record.
        </label>
      )}
      {task.slot && (
        <>
          <label>
            Start time · {Intl.DateTimeFormat().resolvedOptions().timeZone}
            <input
              name="starts"
              type="datetime-local"
              required
              defaultValue={task.slot.starts ? inputDate(task.slot.starts) : ""}
            />
          </label>
          <label>
            Venue or link
            <input
              name="venue"
              defaultValue={task.slot.venue}
              required
              minLength={2}
              maxLength={160}
            />
          </label>
        </>
      )}
      {problem && (
        <p role="alert" className="error">
          {problem}
        </p>
      )}
      <div className="flex gap-2 flex-wrap">
        <button
          className="btn primary compact"
          disabled={disabled || (task.action === "verify" && !checked)}
        >
          {task.label}
        </button>
        <button
          className="btn compact"
          disabled={disabled}
          type="button"
          onClick={cancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
async function perform(task: Proposal) {
  const { action, id, body } = task;
  switch (action) {
    case "company":
      return api("/companies", "POST", body);
    case "read":
      return api("/notifications/read", "POST");
    case "verify":
      return api("/students/" + id + "/verify", "POST", body);
    case "export":
      return download("/drives/" + id + "/export", "drive-" + id + ".csv");
    case "interview":
      return api("/applications/" + id + "/interview", "PUT", body);
    case "stage":
      return api("/applications/" + id + "/stage", "POST", body);
  }
}
function Options({
  answer,
  ask,
  open,
  disabled,
  latest,
}: {
  answer: Answer;
  ask: (text: string) => void;
  open: (url: string) => void;
  disabled: boolean;
  latest: boolean;
}) {
  const [limit, setLimit] = useState(4);
  const rows = answer.rows ?? [];
  return (
    <>
      {rows.length > 0 && (
        <div className="pia-options">
          {rows.slice(0, limit).map((row, i) => (
            <button
              key={i}
              disabled={disabled}
              onClick={() => (row.ask ? ask(row.ask) : row.to && open(row.to))}
            >
              <span>
                <b>{row.title}</b>
                <small>{row.detail}</small>
              </span>
              {row.ask ? (
                <ChevronRight size={16} />
              ) : (
                <ArrowUpRight size={16} />
              )}
            </button>
          ))}
          {rows.length > limit && (
            <button className="pia-more" onClick={() => setLimit(limit + 8)}>
              Show more ({rows.length - limit} left)
            </button>
          )}
        </div>
      )}
      {latest && answer.suggest && (
        <div className="pia-follow">
          {answer.suggest.map((s) => (
            <button key={s} disabled={disabled} onClick={() => ask(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
export function Pia({ hidden }: { hidden: boolean }) {
  const { data, run, busy } = useDesk();
  const [open, show] = useState(false),
    [turns, setTurns] = useState<Turn[]>([]),
    [input, edit] = useState("");
  const [working, setWorking] = useState(false),
    [draft, setDraft] = useState(false);
  const context = useRef<Context>({});
  const dialog = useRef<HTMLDialogElement>(null),
    composer = useRef<HTMLTextAreaElement>(null),
    body = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const latest = turns.at(-1);
  const active = latest?.proposal;
  const locked = busy || working;
  const visible = open && !hidden;
  useEffect(() => {
    const el = dialog.current!;
    if (visible) {
      el.showModal();
      composer.current?.focus();
    }
    return () => el.close();
  }, [visible]);
  useEffect(() => {
    const log = body.current;
    if (visible && log) {
      const target = log.lastElementChild as HTMLElement | null;
      if (target)
        log.scrollTop = Math.min(log.scrollHeight, target.offsetTop - 12);
      if (!locked && !active && turns.length) composer.current?.focus();
    }
  }, [visible, turns, locked, active]);
  function add(turn: Turn) {
    setTurns((t) => [...t.slice(-19), turn]);
  }
  async function ask(text: string) {
    const question = text.trim();
    if (!question || locked) return;
    if (
      active &&
      /^(cancel|no|stop|never mind|nevermind)[.!]?$/i.test(question)
    ) {
      edit("");
      cancel();
      return;
    }
    if (active && /^(yes|ok|confirm|do it|sure)[.!]?$/i.test(question)) {
      edit("");
      setTurns((previous) =>
        previous.map((t) =>
          t === latest
            ? {
                ...t,
                text:
                  "Review the details below, then press “" +
                  active.label +
                  "” to confirm. No change has been made yet.",
              }
            : t,
        ),
      );
      return;
    }
    edit("");
    setWorking(true);
    try {
      if (draft) {
        const answer = await api<{ text: string }>("/assistant/draft", "POST", {
          text: question,
        });
        add({ question, text: "Draft for review\n" + answer.text });
        return;
      }
      const desk = await api<Desk>("/desk");
      if (!desk.user.officer || desk.user.id !== data.user.id)
        throw new Error("Account changed. Sign in again.");
      const answer = resolve(desk, question, context.current);
      context.current = answer.context ?? {};
      add({ question, ...answer });
    } catch (e) {
      add({ question, text: message(e) });
    } finally {
      setWorking(false);
    }
  }
  function cancel() {
    add({ question: "", text: "Cancelled. Nothing was changed." });
  }
  async function confirm(task: Proposal) {
    if (locked || !active) return;
    let completed = false;
    await run(
      async () => {
        try {
          const fresh = await api<Desk>("/desk");
          if (!fresh.user.officer || fresh.user.id !== data.user.id)
            throw new Error("Account changed. Sign in again.");
          await perform(task);
          completed = true;
        } catch (e) {
          add({ question: "", text: message(e) });
          throw e;
        }
      },
      task.success,
      () => add({ question: "", text: task.success }),
    );
    if (completed) composer.current?.focus();
  }
  function clear() {
    setTurns([]);
    context.current = {};
    edit("");
    setDraft(false);
    composer.current?.focus();
  }
  function go(path: string) {
    show(false);
    navigate(path);
  }
  const starters = [
    { icon: ClipboardCheck, text: "Give me a daily brief" },
    { icon: ShieldCheck, text: examples[0] },
    { icon: Clock3, text: examples[1] },
    { icon: CalendarClock, text: examples[2] },
  ];
  return (
    <>
      <button
        className="pia-launch"
        aria-label="Ask Pia"
        title="Ask Pia"
        aria-haspopup="dialog"
        aria-expanded={visible}
        onClick={() => show(true)}
      >
        <Badge />
        <span>Ask Pia</span>
      </button>
      <dialog
        className="pia"
        ref={dialog}
        aria-label="Pia placement assistant"
        onCancel={(e) => {
          e.preventDefault();
          show(false);
        }}
        onClick={(e) => {
          if (e.target === dialog.current) show(false);
        }}
      >
        <div className="pia-shell">
          <header className="pia-head">
            <div className="pia-stamp">
              <Badge />
            </div>
            <div className="grow">
              <h2>Pia</h2>
              <small>Placement assistant</small>
            </div>
            {data.writing_enabled && (
              <button
                title={draft ? "Placement tools" : "Local writing mode"}
                aria-label={draft ? "Placement tools" : "Local writing mode"}
                className="icon"
                disabled={locked}
                onClick={() => {
                  setDraft(!draft);
                  setTurns([]);
                  context.current = {};
                  edit("");
                }}
              >
                {draft ? <MessagesSquare /> : <FilePenLine />}
              </button>
            )}
            <button
              title="New chat"
              className="icon"
              aria-label="New chat"
              disabled={locked}
              onClick={clear}
            >
              <RotateCcw />
            </button>
            <button
              className="icon"
              aria-label="Close assistant"
              onClick={() => show(false)}
            >
              <X />
            </button>
          </header>
          <div className="pia-body" role="log" aria-live="polite" ref={body}>
            {!turns.length && !working && (
              <div className="pia-welcome">
                <Sparkles size={25} />
                <h2>
                  {draft
                    ? "What should I draft?"
                    : "Hi " +
                      data.user.name.split(" ")[0] +
                      ", how can I help?"}
                </h2>
                <p>
                  {draft
                    ? "Your message goes to the local model. No campus records are attached. Check its wording before sharing."
                    : "Ask about a student or drive, or let me prepare a task for your approval."}
                </p>
                {(draft
                  ? [
                      {
                        icon: FilePenLine,
                        text: "Draft a short interview reminder with blanks for time and venue.",
                      },
                    ]
                  : starters
                ).map(({ icon: Icon, text }) => (
                  <button
                    key={text}
                    className="pia-starter"
                    onClick={() => ask(text)}
                  >
                    <Icon size={18} />
                    {text}
                    <ChevronRight size={16} />
                  </button>
                ))}
                {!draft && (
                  <button
                    className="pia-link"
                    onClick={() => ask("What can you do?")}
                  >
                    Explore more tasks <ArrowUpRight size={14} />
                  </button>
                )}
              </div>
            )}
            {turns.map((t, i) => (
              <div className="pia-turn" key={i + "-" + t.question}>
                {t.question && <p className="pia-question">{t.question}</p>}
                <div className="pia-answer">
                  <span className="pia-by">
                    <Sparkles size={14} />
                    Pia
                  </span>
                  <p>{t.text}</p>
                  <Options
                    answer={t}
                    ask={ask}
                    open={go}
                    disabled={locked}
                    latest={t === latest}
                  />
                  {t === latest && active && (
                    <Review
                      task={active}
                      disabled={locked}
                      confirm={confirm}
                      cancel={cancel}
                    />
                  )}
                </div>
              </div>
            ))}
            {working && (
              <div className="pia-by">
                <Sparkles size={15} />
                {draft ? "Writing locally…" : "Checking records…"}
              </div>
            )}
          </div>
          <footer className="pia-bottom">
            <form
              className="pia-input"
              onSubmit={(e) => {
                e.preventDefault();
                void ask(input);
              }}
            >
              <textarea
                aria-label="Message Pia"
                ref={composer}
                maxLength={draft ? 1200 : 400}
                value={input}
                onChange={(e) => edit(e.target.value)}
                placeholder={
                  draft ? "Ask for a draft…" : "Ask Pia about placements…"
                }
                rows={2}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    void ask(input);
                  }
                }}
              />
              <button
                aria-label="Send message"
                disabled={locked || !input.trim()}
              >
                <ArrowUp size={19} />
              </button>
            </form>
            <small>
              <Check size={13} />
              {draft
                ? "Writing only · No changes or messages sent"
                : "Local assistant · You confirm each action"}
            </small>
          </footer>
        </div>
      </dialog>
    </>
  );
}
