import { ArrowRight, Bell, History, Mail, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { Dialog, useDesk } from "./shared";
import { initials, date } from "./model";

export function OfficerProfile({ close }: { close: () => void }) {
  const { data: d } = useDesk();
  const u = d.user;
  const activity = d.logs.filter((a) => a.officer_id === u.id).slice(0, 3);
  const unread = d.notices.filter((n) => !n.seen).length;
  return (
    <Dialog title="Officer profile" close={close}>
      <div className="identity">
        <div className="avatar">{initials(u.name)}</div>
        <div className="min-w-0">
          <h2>{u.name}</h2>
          <div className="line muted small">
            <ShieldCheck size={16} />
            Placement officer
          </div>
        </div>
      </div>
      <div className="identity-email">
        <Mail size={17} />
        {u.email}
      </div>
      <Link to="/notifications" className="profile-shortcut" onClick={close}>
        <Bell size={17} />
        Notifications
        <div className="spacer" />
        {unread} unread
        <ArrowRight size={16} />
      </Link>
      <div className="profile-shortcut">
        <History size={17} />
        <strong>Recent activity</strong>
        <div className="spacer" />
        <Link to="/audit" className="link" onClick={close}>
          Audit log <ArrowRight size={15} />
        </Link>
      </div>
      {activity.map((l) => (
        <div className="my-3" key={l.id}>
          <p>{l.action}</p>
          <p className="small muted">{date(l.at, true)}</p>
        </div>
      ))}
      {!activity.length && (
        <p className="muted small">No recent actions for this account.</p>
      )}
    </Dialog>
  );
}
