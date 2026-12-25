// The soft 3D pictures from scripts/demo-media/scenes.mjs.
export default function Illustration({ name, eager = false, className = "" }) {
  return <img src={`/art/${name}.webp`} alt="" width={1120} height={700} loading={eager ? "eager" : "lazy"} className={`h-auto w-full ${className}`} />;
}
