const NODES = [
  { id: "console", x: 40, y: 66, title: "Console", sub: "React" },
  { id: "copy", x: 40, y: 176, title: "Engine", sub: "in the browser", strong: true },
  { id: "shop", x: 40, y: 366, title: "A shop's server", sub: "any backend", outside: true },
  { id: "claude", x: 330, y: 176, title: "Claude", sub: "facts in, words out" },
  { id: "api", x: 330, y: 286, title: "API", sub: "log in, limits, checks" },
  { id: "banks", x: 580, y: 176, title: "Three banks", sub: "simulated" },
  { id: "engine", x: 580, y: 286, title: "Engine", sub: "the same code", strong: true },
  { id: "receiver", x: 580, y: 40, title: "Webhook receiver", sub: "at the shop", outside: true },
  { id: "worker", x: 830, y: 176, title: "Worker", sub: "webhooks, repair" },
  { id: "database", x: 830, y: 286, title: "MongoDB", sub: "events, ledger, views" },
];
const W = 170;
const H = 62;
// Each arrow is a path between the edges of two boxes, with an optional label.
const ARROWS = [
  { d: "M125 128V172", label: ["No account", 135, 155, "start"] },
  { d: "M210 97H270V307H326", label: ["With an account", 276, 88, "start"] },
  { d: "M210 397H270V327H326", label: ["API key", 262, 388, "end"] },
  { d: "M415 286V242" },
  { d: "M500 317H576" },
  { d: "M665 286V242" },
  { d: "M750 317H826" },
  { d: "M915 242V282", both: true },
  { d: "M915 176V71H754" },
];

// What runs where. Hidden from screen readers, which get the same facts as text.
export default function SystemDiagram() {
  return (
    <div className="panel overflow-x-auto p-4 sm:p-6">
      <svg viewBox="0 0 1040 444" role="img" aria-labelledby="system-title" className="min-w-[46rem] font-sans">
        <title id="system-title">Without an account, the console runs the engine in the browser. With one, it calls the API on the server, which runs the same engine, asks the banks, saves to MongoDB, and lets a worker send webhooks. Claude only receives facts and returns words.</title>
        <defs>
          <marker id="tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L8 4L0 8Z" className="fill-muted" /></marker>
        </defs>
        <rect x="16" y="20" width="218" height="246" rx="22" className="fill-raised" opacity="0.6" />
        <text x="36" y="48" className="fill-muted text-[13px]">Visitor's browser</text>
        <rect x="306" y="130" width="718" height="246" rx="22" className="fill-raised" opacity="0.6" />
        <text x="326" y="160" className="fill-muted text-[13px]">Server</text>
        {ARROWS.map(({ d, label, both }) => (
          <g key={d}>
            <path d={d} fill="none" strokeWidth="1.6" strokeLinejoin="round" className="stroke-muted" markerEnd="url(#tip)" markerStart={both ? "url(#tip)" : undefined} />
            {label && <text x={label[1]} y={label[2]} textAnchor={label[3]} className="fill-muted text-[13px]">{label[0]}</text>}
          </g>
        ))}
        {NODES.map(({ id, x, y, title, sub, strong, outside }) => (
          <g key={id}>
            <rect x={x} y={y} width={W} height={H} rx="16" className={strong ? "fill-accent-soft" : outside ? "fill-raised" : "fill-surface"} />
            <text x={x + W / 2} y={y + 27} textAnchor="middle" className="fill-ink text-[16px] font-medium">{title}</text>
            <text x={x + W / 2} y={y + 46} textAnchor="middle" className="fill-body text-[13px]">{sub}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
