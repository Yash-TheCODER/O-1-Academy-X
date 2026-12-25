import { Link } from "react-router-dom";

const VARIANTS = {
  primary: "bg-accent text-on-accent hover:opacity-90",
  secondary: "bg-raised text-ink hover:bg-line",
  danger: "bg-bad text-bg hover:opacity-90",
  ghost: "text-body hover:bg-raised hover:text-ink",
};
const SIZES = { sm: "min-h-9 px-3 text-sm", md: "min-h-11 px-5", lg: "min-h-14 px-7 text-lg" };

// A link when given `to` (a page of ours) or `href` (another site), otherwise a button. `busy` disables it while keeping its label readable.
export default function Button({ to, href, variant = "primary", size = "md", busy = false, className = "", disabled, type = "button", children, ...rest }) {
  const classes = `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-medium transition duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;
  if (to) return <Link to={to} className={classes} {...rest}>{children}</Link>;
  if (href) return <a href={href} className={classes} {...rest}>{children}</a>;
  return (
    <button type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={classes} {...rest}>
      {children}
    </button>
  );
}
