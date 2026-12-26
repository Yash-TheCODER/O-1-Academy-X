import { useCallback, useEffect, useRef, useState } from "react";
import Button from "../ui/Button";
import { binarySearchSteps } from "./searchRace";

const COLORS = { ground: "#0B1019", cell: "#121926", text: "#3D4656", hover: "#27303E", linear: "143, 188, 212", binary: "#7CC7AC" };
const LINEAR_MS = 3200; // time a scan of the whole grid takes
const BINARY_STEP_MS = 170;
const RIPPLE_MS = 900;
const AUTO_RACES = 3;

const LANES = [
  { key: "linear", name: "Linear search", complexity: "O(n)", color: "text-blue-50", note: "starts at 1 and checks each number" },
  { key: "binary", name: "Binary search", complexity: "O(log n)", color: "text-caribbeangreen-100", note: "halves what is left" },
  { key: "hash", name: "Hash lookup", complexity: "O(1)", color: "text-accent", note: "knows where to look" },
];

// Lays out a grid that fills the canvas and leaves out the cells behind the text.
const buildGrid = (canvas, hole) => {
  const { width, height } = canvas.getBoundingClientRect();
  const size = width < 640 ? 38 : 50;
  const columns = Math.ceil(width / size);
  const rows = Math.ceil(height / size);
  const left = (width - columns * size) / 2;
  const origin = canvas.getBoundingClientRect();
  const box = hole.getBoundingClientRect();
  const cells = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = left + column * size;
      const y = row * size;
      const behindText =
        x + size > box.left - origin.left - 14 && x < box.right - origin.left + 14 && y + size > box.top - origin.top - 14 && y < box.bottom - origin.top + 14;
      if (!behindText) cells.push({ x, y });
    }
  }
  const text = { x: box.left - origin.left - 14, y: box.top - origin.top - 14, width: box.width + 28, height: box.height + 28 };
  return { width, height, size, cells, text };
};

export default function Hero() {
  const canvasRef = useRef(null);
  const copyRef = useRef(null);
  const counters = useRef({});
  const engine = useRef(null);
  const [result, setResult] = useState("");
  const [picked, setPicked] = useState(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext?.("2d");
    if (!context) return undefined;
    const base = document.createElement("canvas");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let grid, race, hovered = -1, frame = 0, visible = true, autoLeft = still ? 1 : AUTO_RACES, autoTimer;

    const paintCell = (target, cell, fill) => {
      target.fillStyle = fill;
      target.beginPath();
      target.roundRect(cell.x + 2, cell.y + 2, grid.size - 4, grid.size - 4, 6);
      target.fill();
    };
    const paintNumber = (target, index, color) => {
      const cell = grid.cells[index];
      target.fillStyle = color;
      target.fillText(index + 1, cell.x + grid.size / 2, cell.y + grid.size / 2 + 1);
    };
    const setFont = (target, weight) => {
      target.font = `${weight} ${grid.size < 45 ? 12 : 14}px "JetBrains Mono Variable", monospace`;
      target.textAlign = "center";
      target.textBaseline = "middle";
    };

    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent");

    const layout = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      grid = buildGrid(canvas, copyRef.current);
      for (const target of [canvas, base]) {
        target.width = grid.width * scale;
        target.height = grid.height * scale;
        target.getContext("2d").setTransform(scale, 0, 0, scale, 0, 0);
      }
      // The resting grid is drawn once. Each frame copies it and paints only what is active.
      const ground = base.getContext("2d");
      ground.fillStyle = COLORS.ground;
      ground.fillRect(0, 0, grid.width, grid.height);
      setFont(ground, 500);
      grid.cells.forEach((cell, index) => {
        paintCell(ground, cell, COLORS.cell);
        paintNumber(ground, index, COLORS.text);
      });
      race = null;
    };

    const draw = (now) => {
      frame = 0;
      context.drawImage(base, 0, 0, grid.width, grid.height);
      setFont(context, 700);

      if (hovered >= 0 && (!race || hovered !== race.target)) {
        paintCell(context, grid.cells[hovered], COLORS.hover);
        paintNumber(context, hovered, "#E9ECF5");
      }
      if (!race) return;

      const elapsed = still ? Infinity : now - race.start;
      const { target, steps } = race;
      const scanned = Math.min(target + 1, Math.floor((elapsed / LINEAR_MS) * grid.cells.length) + 1);
      const halved = Math.min(steps.length, Math.floor(elapsed / BINARY_STEP_MS) + 1);
      const center = grid.cells[target];

      for (let i = 0; i < scanned; i++) {
        const glow = Math.max(0, 1 - (scanned - i) / 26);
        paintCell(context, grid.cells[i], `rgba(${COLORS.linear}, ${0.1 + glow * 0.75})`);
      }
      if (elapsed < RIPPLE_MS) {
        const radius = (elapsed / RIPPLE_MS) * grid.size * 9;
        for (const cell of grid.cells) {
          const distance = Math.hypot(cell.x - center.x, cell.y - center.y);
          const strength = 1 - Math.abs(distance - radius) / (grid.size * 1.6);
          if (strength > 0) paintCell(context, cell, `rgb(${accent} / ${strength * 0.5 * (1 - elapsed / RIPPLE_MS)})`);
        }
      }

      // The path of the binary search runs behind the text, not through it.
      context.save();
      context.beginPath();
      context.rect(0, 0, grid.width, grid.height);
      context.rect(grid.text.x, grid.text.y, grid.text.width, grid.text.height);
      context.clip("evenodd");
      context.strokeStyle = COLORS.binary;
      context.lineWidth = 2.5;
      context.beginPath();
      steps.slice(0, halved).forEach((index, i) => {
        const x = grid.cells[index].x + grid.size / 2;
        const y = grid.cells[index].y + grid.size / 2;
        if (i === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.stroke();
      context.restore();
      for (const index of steps.slice(0, halved)) {
        paintCell(context, grid.cells[index], COLORS.binary);
        paintNumber(context, index, COLORS.ground);
      }
      paintCell(context, center, `rgb(${accent})`);
      paintNumber(context, target, COLORS.ground);

      // Written straight to the page: these change on every frame.
      const { linear, binary, hash } = counters.current;
      linear.textContent = scanned.toLocaleString("en-IN");
      binary.textContent = halved;
      hash.textContent = 1;

      if (scanned <= target || halved < steps.length || elapsed < RIPPLE_MS) {
        request();
      } else if (!race.finished) {
        race.finished = true;
        setResult(`Found ${target + 1}. Linear search took ${scanned} steps, binary search ${steps.length}, hash lookup 1.`);
        clearTimeout(autoTimer);
        if (autoLeft > 0) autoTimer = setTimeout(startRandom, 2600);
      }
    };
    const request = () => {
      if (grid && !frame && visible) frame = requestAnimationFrame(draw);
    };

    const start = (target) => {
      clearTimeout(autoTimer);
      setPicked(target + 1);
      race = { target, steps: binarySearchSteps(grid.cells.length, target), start: performance.now(), finished: false };
      request();
    };
    const startRandom = () => {
      autoLeft -= 1;
      const count = grid.cells.length;
      start(Math.floor(count * (0.55 + Math.random() * 0.44)));
    };
    const cellAt = (event) => {
      const box = canvas.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      return grid.cells.findIndex((cell) => x >= cell.x && x < cell.x + grid.size && y >= cell.y && y < cell.y + grid.size);
    };

    const onMove = (event) => {
      const index = cellAt(event);
      if (index === hovered) return;
      hovered = index;
      canvas.style.cursor = index >= 0 ? "pointer" : "";
      request();
    };
    const onLeave = () => {
      hovered = -1;
      request();
    };
    const onClick = (event) => {
      const index = cellAt(event);
      if (index < 0) return;
      autoLeft = 0; // the visitor is playing now, so stop the demo races
      start(index);
    };

    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("click", onClick);
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      request();
    });
    watcher.observe(canvas);
    const resizer = new ResizeObserver(([{ contentRect }]) => {
      // It also reports once when it starts watching, which must not cancel the first race.
      if (contentRect.width === grid.width && contentRect.height === grid.height) return;
      layout();
      startRandom();
    });

    document.fonts.ready.then(() => {
      if (!engine.current) return;
      layout();
      resizer.observe(canvas);
      startRandom();
    });
    engine.current = { again: () => ((autoLeft = 1), startRandom()) };

    return () => {
      engine.current = null;
      clearTimeout(autoTimer);
      cancelAnimationFrame(frame);
      watcher.disconnect();
      resizer.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick);
    };
  }, []);

  const raceAgain = useCallback(() => engine.current?.again(), []);

  return (
    <section className="relative">
      <div className="relative flex min-h-[min(46rem,calc(100svh-11rem))] flex-col justify-end overflow-hidden pt-44 sm:justify-center sm:pt-0">
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full touch-manipulation" />
        <div className="page pointer-events-none relative py-8">
          <div ref={copyRef} className="pointer-events-auto w-fit max-w-3xl">
            <h1 className="text-[clamp(2.75rem,8vw,6.5rem)] font-extrabold leading-[0.92] tracking-tight">
              <span className="block overflow-hidden pb-[0.12em]"><span className="block animate-unmask">Learn it once.</span></span>{" "}
              <span className="block overflow-hidden pb-[0.12em]">
                <span className="block animate-unmask [animation-delay:120ms]">Recall it in <span className="whitespace-nowrap text-accent">O(1).</span></span>
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-lg text-richblack-25 sm:text-xl">
              Short visual courses on algorithms, backend and fintech, on a platform that lets you look inside. Buy a course, then follow the money through the ledger.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button to="/guest" size="lg">Try it as a guest</Button>
              <Button to="/catalog" size="lg" variant="secondary" className="bg-richblack-900">Browse courses</Button>
            </div>
            <p className="mt-3 text-sm text-richblack-200">No sign-up, no email. It opens right away.</p>
          </div>
        </div>
      </div>

      <div className="border-y border-richblack-700 bg-richblack-900">
        <div className="page grid gap-x-8 gap-y-4 py-5 md:grid-cols-[1.1fr_2fr] md:items-center">
          <div className="flex items-center justify-between gap-4 md:block">
            <p className="font-medium text-richblack-5">{picked ? `Looking for ${picked}. ` : ""}Pick any number, and three searches race to find it.</p>
            <button type="button" onClick={raceAgain} className="link min-h-11 shrink-0 md:min-h-0">Race again</button>
          </div>
          <dl className="grid grid-cols-3 gap-4">
            {LANES.map(({ key, name, complexity, color, note }) => (
              <div key={key} className="flex flex-col-reverse justify-end">
                <dt className="text-sm">
                  <span className="block font-medium text-richblack-5">{name} <span className={`font-mono ${color}`}>{complexity}</span></span>
                  <span className="hidden text-richblack-200 sm:block">{note}</span>
                </dt>
                <dd className={`font-mono text-3xl font-bold tabular-nums sm:text-5xl ${color}`} ref={(node) => (counters.current[key] = node)}>0</dd>
              </div>
            ))}
          </dl>
        </div>
        <p className="sr-only" aria-live="polite">{result}</p>
      </div>
    </section>
  );
}
