import { useContext, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  AreaChart,
  Area,
} from "recharts";
import { stages } from "./model";
import { Empty, Settings, useDesk } from "./shared";
type Series = { name: string; value: number }[];
function group(labels: string[]): Series {
  const counts = new Map<string, number>();
  for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1);
  return [...counts.entries()].map(([name, value]) => ({ name, value }));
}
function Plot({
  title,
  data,
  line = false,
  explain,
}: {
  title: string;
  data: Series;
  line?: boolean;
  explain: string;
}) {
  const parts = (
    <>
      <CartesianGrid
        vertical={false}
        stroke="var(--line)"
        strokeDasharray="3 4"
      />
      <XAxis
        dataKey="name"
        fontSize={11}
        axisLine={false}
        tickLine={false}
        tick={{ fill: "var(--muted)" }}
      />
      <YAxis
        width={32}
        allowDecimals={false}
        tickLine={false}
        axisLine={false}
        fontSize={11}
        tick={{ fill: "var(--muted)" }}
      />
      <Tooltip
        cursor={{ fill: "var(--soft)" }}
        contentStyle={{
          background: "var(--card)",
          border: "1px solid var(--line)",
          borderRadius: 12,
          color: "var(--ink)",
        }}
      />
    </>
  );
  return (
    <article className="panel padded">
      <h3>{title}</h3>
      <p className="small muted mb-5">{explain}</p>
      {data.length ? (
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            {line ? (
              <AreaChart data={data}>
                {parts}
                <Area
                  dataKey="value"
                  name="Applications"
                  stroke="#ec5424"
                  fill="#fb6d35"
                  fillOpacity={0.16}
                  strokeWidth={3}
                  type="monotone"
                  dot
                />
              </AreaChart>
            ) : (
              <BarChart data={data}>
                {parts}
                <Bar
                  dataKey="value"
                  name="Count"
                  radius={[6, 6, 0, 0]}
                  fill="#f46532"
                  maxBarSize={48}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      ) : (
        <Empty>No matching data yet.</Empty>
      )}
      {data.length > 0 && (
        <details className="small mt-3">
          <summary>Show values</summary>
          {data.map((row) => (
            <p className="between py-1" key={row.name}>
              {row.name}
              <b>{row.value}</b>
            </p>
          ))}
        </details>
      )}
    </article>
  );
}
export default function Analytics() {
  const { data: d } = useDesk();
  const { config } = useContext(Settings);
  const [branch, set] = useState("");
  const people = d.students.filter((x) => !branch || x.branch === branch);
  const apps = d.applications.filter((a) =>
    people.some((p) => p.id === a.student_id),
  );
  const offers = apps.filter((a) => a.status === "Selected" && a.published_at);
  const interviewed = apps.filter((a) =>
    a.history.some((h) => h.status === "Technical interview"),
  );
  const pct = (n: number, base: number) =>
    base ? ((n / base) * 100).toFixed(1) + "%" : "—";
  const branchPlacements = group(
    people
      .filter((p) => offers.some((a) => a.student_id === p.id))
      .map((p) => p.branch),
  );
  const byCompany = group(
    apps.map(
      (a) =>
        d.companies.find(
          (c) => c.id === d.drives.find((x) => x.id === a.drive_id)!.company_id,
        )!.name,
    ),
  ).sort((a, b) => b.value - a.value);
  const packages = offers.map(
    (a) => d.drives.find((x) => x.id === a.drive_id)!.package,
  );
  const salary = ["< 8", "8–<12", "12–<16", "16–<20", "20+"].map((name, i) => ({
    name,
    value: packages.filter(
      (p) => p >= [0, 8, 12, 16, 20][i] && p < [8, 12, 16, 20, Infinity][i],
    ).length,
  }));
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Placement analytics</h1>
          <p className="muted">
            {config.demo ? "Fictional demo data · " : ""}Offers count published
            selections only.
          </p>
        </div>
        <select
          className="fit"
          aria-label="Filter analytics by branch"
          value={branch}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">All branches</option>
          {[...new Set(d.students.map((p) => p.branch))].map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
      </div>
      <div className="metrics">
        {[
          ["Applications", apps.length],
          ["Published offers", offers.length],
          ["Selection rate", pct(offers.length, apps.length)],
          ["Interview to offer", pct(offers.length, interviewed.length)],
        ].map(([k, v]) => (
          <div key={k} className="panel stat">
            <span>{k}</span>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="chart-grid">
        <Plot
          title="Applications by company"
          explain="All submissions per employer"
          data={byCompany}
        />
        <Plot
          title="Monthly applications"
          explain="Submission month in UTC"
          line
          data={group(
            apps.map((a) => new Date(a.applied_at).toISOString().slice(0, 7)),
          ).reverse()}
        />
        <Plot
          title="Students placed by branch"
          explain="Each placed student counted once"
          data={branchPlacements}
        />
        <Plot
          title="Salary distribution"
          explain="Published offers by annual package in ₹ LPA"
          data={offers.length ? salary : []}
        />
        <Plot
          title="Hiring funnel"
          explain="Applications reaching each round, including past rounds"
          data={
            apps.length
              ? stages.slice(0, 6).map((name) => ({
                  name,
                  value: apps.filter((a) =>
                    a.history.some((h) => h.status === name),
                  ).length,
                }))
              : []
          }
        />
        <article className="panel padded">
          <h3>Conversion rates</h3>
          <p className="small muted mb-5">
            The branch filter updates these ratios.
          </p>
          {(
            [
              ["Application to interview", interviewed.length, apps.length],
              ["Interview to offer", offers.length, interviewed.length],
              ["Application to offer", offers.length, apps.length],
            ] as const
          ).map(([label, n, base]) => (
            <div className="mb-5" key={label}>
              <p className="between mb-2">
                <strong>{label}</strong>
                <strong>{pct(n, base)}</strong>
              </p>
              <div className="rate-track" aria-hidden="true">
                <div
                  className="rate-fill"
                  style={{ width: base ? (100 * n) / base + "%" : "0%" }}
                />
              </div>
              <p className="small muted mt-1">
                {base
                  ? n + " of " + base + " applications"
                  : "No matching applications"}
              </p>
            </div>
          ))}
        </article>
      </div>
    </>
  );
}
