// The soft clay pictures from scripts/media/scenes.mjs. The hero has a version for each theme,
// because it blends into the page. The others have their own background.
export default function Illustration({ name, dark = false, eager = false, width = 1120, height = 700, className = "" }) {
  const image = (file, visibility) => (
    <img src={`/media/art/${file}.webp`} alt="" width={width} height={height} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} className={`h-auto ${visibility} ${className}`} />
  );
  if (!dark) return image(name, "dark-dim");
  return <>{image(name, "only-light")}{image(`${name}-dark`, "only-dark")}</>;
}
