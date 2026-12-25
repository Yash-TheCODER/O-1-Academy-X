import { useEffect, useRef, useState } from "react";
import { BANKS } from "../../content/platform";
import { formatRupees } from "../../utils/format";
import { cssColor, useTheme } from "../../utils/theme";

// A working copy of the platform. Every dot is a real payment made by the engine in
// backend/core, and it moves the way the engine decided. Nothing here is scripted.

const WIDE = { shop: [0.06, 0.5], risk: [0.25, 0.5], router: [0.44, 0.5], banyan: [0.7, 0.15], teak: [0.7, 0.5], neem: [0.7, 0.85], ledger: [0.94, 0.5] };
const NARROW = { shop: [0.5, 0.05], risk: [0.5, 0.2], router: [0.5, 0.36], banyan: [0.17, 0.62], teak: [0.5, 0.62], neem: [0.83, 0.62], ledger: [0.5, 0.94] };
const EDGES = [["shop", "risk"], ["risk", "router"], ...Object.keys(BANKS).flatMap((bank) => [["router", bank], [bank, "ledger"]])];
const PAUSE = 690; // not a multiple of MOVE, so the dots do not all hide behind a box at once
const MOVE = 520;
const RECONCILE_EVERY = 7000;
const MERCHANT = "hero";
const ZERO = { paid: 0, rerouted: 0, found: 0, doubled: 0, debits: 0, credits: 0 };

const curve = ([x1, y1], [x2, y2], vertical) => (t) => {
  const ease = t * t * (3 - 2 * t);
  return vertical ? [x1 + (x2 - x1) * ease, y1 + (y2 - y1) * t] : [x1 + (x2 - x1) * t, y1 + (y2 - y1) * ease];
};

// The route one payment took, as moves between nodes.
const movesFor = (payment) => {
  const moves = [["shop", "risk", "ink"]];
  if (payment.failure?.code === "blocked_by_risk") return [...moves, ["risk", null, "bad"]];
  moves.push(["risk", "router", "ink"]);
  for (const { processor, outcome } of payment.attempts) {
    moves.push(["router", processor, "ink"]);
    if (outcome === "unavailable") moves.push([processor, "router", "warn"]);
    else if (outcome === "declined") moves.push([processor, null, "bad"]);
    else if (outcome === "timeout") moves.push([processor, null, "warn"]);
    else moves.push([processor, "ledger", "accent"]);
  }
  return moves;
};

export default function LiveNetwork() {
  const root = useRef(null);
  const canvas = useRef(null);
  const engine = useRef(null);
  const [counts, setCounts] = useState(ZERO);
  const [down, setDown] = useState([]);
  const [skipped, setSkipped] = useState([]);
  const [narrow, setNarrow] = useState(false);
  const theme = useTheme();
  const nodes = narrow ? NARROW : WIDE;

  // The engine: one payment every half second, while the picture is on screen.
  useEffect(() => {
    let alive = true;
    const timers = [];
    (async () => {
      const { createMemoryStore, createPlatform, randomOrder } = await import("../../../backend/core/index.mjs");
      if (!alive) return;
      const store = createMemoryStore();
      const platform = createPlatform({ store });
      const state = { platform, dots: [], visible: true };
      engine.current = state;

      const isDoubled = async ({ id }) => (await Promise.all(Object.keys(BANKS).map((bank) => store.records.find(bank, id)))).filter(Boolean).length > 1;
      const tick = async () => {
        if (!state.visible || document.hidden) return;
        const order = randomOrder(Math.random);
        const chance = Math.random();
        if (chance < 0.05) order.instrument = { test: "stolen" };
        else if (chance < 0.12) order.instrument = { test: "lost_reply" };
        order.customer = { ...order.customer, email: `${crypto.randomUUID().slice(0, 8)}@example.com` };
        const { payment } = await platform.createPayment(MERCHANT, order);
        const moves = movesFor(payment);
        state.dots.push({ moves, start: performance.now() });
        const doubled = await isDoubled(payment);
        timers.push(setTimeout(async () => {
          const [{ debits, credits }, { processors }] = await Promise.all([platform.ledger(MERCHANT, { limit: 1 }), platform.settings(MERCHANT)]);
          if (!alive) return;
          setCounts((old) => ({ ...old, debits, credits, paid: old.paid + (payment.capturedAt ? 1 : 0), rerouted: old.rerouted + (payment.capturedAt && payment.attempts.length > 1 ? 1 : 0), doubled: old.doubled + (doubled ? 1 : 0) }));
          setSkipped(processors.filter(({ breaker }) => breaker === "open").map(({ id }) => id));
        }, moves.length * MOVE));
      };
      timers.push(setInterval(tick, PAUSE));
      timers.push(setInterval(async () => {
        const { captured } = await platform.reconcile(MERCHANT, { stuckAfter: 3000 });
        if (!alive || !captured.length) return;
        for (const { processor } of captured) state.dots.push({ moves: [[processor, "ledger", "info"]], start: performance.now() });
        setCounts((old) => ({ ...old, found: old.found + captured.length, paid: old.paid + captured.length }));
      }, RECONCILE_EVERY));
    })();
    return () => {
      alive = false;
      engine.current = null;
      timers.forEach(clearInterval);
    };
  }, []);

  // The drawing. Lines are drawn once per size and theme, dots on every frame.
  useEffect(() => {
    const context = canvas.current.getContext?.("2d");
    if (!context) return undefined;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lines = document.createElement("canvas");
    const colors = Object.fromEntries(["ink", "bad", "warn", "accent", "info"].map((name) => [name, cssColor(name)]));
    let frame;
    let size;
    let paths;

    const layout = () => {
      const { width, height } = root.current.getBoundingClientRect();
      const isNarrow = width < 720;
      setNarrow(isNarrow);
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      size = { width, height };
      for (const target of [canvas.current, lines]) {
        target.width = width * scale;
        target.height = height * scale;
        target.getContext("2d").setTransform(scale, 0, 0, scale, 0, 0);
      }
      const at = (name) => (isNarrow ? NARROW : WIDE)[name].map((share, axis) => share * (axis ? height : width));
      paths = new Map();
      const ground = lines.getContext("2d");
      ground.clearRect(0, 0, width, height);
      ground.strokeStyle = cssColor("raised");
      ground.lineWidth = 16;
      ground.lineCap = "round";
      for (const [from, to] of EDGES) {
        const path = curve(at(from), at(to), isNarrow);
        paths.set(`${from}-${to}`, path);
        paths.set(`${to}-${from}`, (t) => path(1 - t));
        ground.beginPath();
        for (let i = 0; i <= 60; i++) ground.lineTo(...path(i / 60));
        ground.stroke();
      }
    };

    const draw = (now) => {
      frame = requestAnimationFrame(draw);
      const state = engine.current;
      if (state && !state.visible) return;
      context.clearRect(0, 0, size.width, size.height);
      context.drawImage(lines, 0, 0, size.width, size.height);
      if (!state) return;
      state.dots = state.dots.filter(({ moves, start }) => {
        const elapsed = (now - start) / MOVE;
        const index = Math.floor(elapsed);
        if (index >= moves.length) return false;
        if (index < 0) return true;
        const [from, to, tone] = moves[index];
        const t = elapsed - index;
        context.fillStyle = colors[tone];
        if (to) {
          const [x, y] = paths.get(`${from}-${to}`)(t);
          context.beginPath();
          context.arc(x, y, 5, 0, Math.PI * 2);
          context.fill();
        } else {
          // It ends here: a ring that grows and fades at the edge of the node.
          const [x, y] = (size.width < 720 ? NARROW : WIDE)[from].map((share, axis) => share * (axis ? size.height : size.width));
          context.strokeStyle = colors[tone];
          context.globalAlpha = 1 - t;
          context.lineWidth = 2;
          context.beginPath();
          context.arc(x, y, 34 + t * 26, 0, Math.PI * 2);
          context.stroke();
          context.globalAlpha = 1;
        }
        return true;
      });
    };

    layout();
    if (still) context.drawImage(lines, 0, 0, size.width, size.height);
    else frame = requestAnimationFrame(draw);
    const resizer = new ResizeObserver(() => {
      layout();
      if (still) context.drawImage(lines, 0, 0, size.width, size.height);
    });
    resizer.observe(root.current);
    const watcher = new IntersectionObserver(([entry]) => {
      if (engine.current) engine.current.visible = entry.isIntersecting;
    });
    watcher.observe(root.current);
    return () => {
      cancelAnimationFrame(frame);
      resizer.disconnect();
      watcher.disconnect();
    };
  }, [theme]);

  const toggle = async (id) => {
    const isDown = down.includes(id);
    setDown(isDown ? down.filter((other) => other !== id) : [...down, id]);
    await engine.current?.platform.updateSettings(MERCHANT, { processor: { id, up: isDown } });
  };

  const place = (name) => ({ left: `${nodes[name][0] * 100}%`, top: `${nodes[name][1] * 100}%` });
  const node = "absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-2xl border bg-bg px-3.5 py-2.5 text-center text-sm font-medium text-ink";
  const stats = [["Paid", counts.paid], ["Sent to another bank", counts.rerouted], ["Lost, then found", counts.found], ["Charged twice", counts.doubled]];

  return (
    <figure className="panel overflow-hidden">
      <div ref={root} className="relative h-[34rem] sm:h-[24rem]">
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />
        <div className={`${node} border-line`} style={place("shop")}>Shop</div>
        <div className={`${node} border-line`} style={place("risk")}>Risk</div>
        <div className={`${node} border-line`} style={place("router")}>Router</div>
        <div className={`${node} border-line`} style={place("ledger")}>Ledger</div>
        {Object.entries(BANKS).map(([id, name]) => {
          const isDown = down.includes(id);
          return (
            <button key={id} type="button" aria-pressed={isDown} onClick={() => toggle(id)} style={place(id)} className={`${node} w-[6.6rem] transition sm:w-40 ${isDown ? "border-bad" : "border-accent hover:bg-accent-soft"}`}>
              {name}
              <span className={`text-xs font-normal ${isDown ? "text-bad" : "text-muted"}`}>{isDown ? (skipped.includes(id) ? "Down, now skipped" : "Down") : skipped.includes(id) ? "Coming back" : "Working"}</span>
              <span className="mt-1 text-xs text-accent underline underline-offset-2">{isDown ? "Bring it back" : "Take it down"}</span>
            </button>
          );
        })}
      </div>
      <figcaption className="grid gap-x-8 gap-y-4 border-t border-line px-5 py-4 sm:grid-cols-[1fr_auto]">
        <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:flex">
          {stats.map(([label, value]) => <div key={label} className="flex flex-col-reverse"><dt className="text-sm">{label}</dt><dd className="number text-2xl text-ink">{value}</dd></div>)}
        </dl>
        <p className="self-end text-sm sm:text-right">Ledger<span className="number block text-ink">{formatRupees(counts.debits / 100)} = {formatRupees(counts.credits / 100)}</span></p>
      </figcaption>
    </figure>
  );
}
