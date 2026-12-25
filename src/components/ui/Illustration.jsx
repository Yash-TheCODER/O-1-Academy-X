// The soft clay pictures from scripts/demo-media/scenes.mjs. They are turned down a little at night.
export default function Illustration({ name, eager = false, className = "" }) {
  return <img src={`/art/${name}.webp`} alt="" width={1120} height={700} loading={eager ? "eager" : "lazy"} className={`dark-dim h-auto w-full ${className}`} />;
}
