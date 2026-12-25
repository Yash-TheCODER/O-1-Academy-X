import { Link } from "react-router-dom";

const VARIANTS = {
  primary: "bg-yellow-50 text-richblack-900 hover:bg-yellow-25",
  secondary: "border border-richblack-500 text-richblack-5 hover:border-richblack-300 hover:bg-richblack-700",
  dark: "bg-richblack-900 text-richblack-5 hover:bg-richblack-700",
  outlineDark: "border-2 border-richblack-900 text-richblack-900 hover:bg-richblack-900 hover:text-richblack-5",
  danger: "bg-pink-200 text-white hover:bg-pink-300",
  ghost: "text-richblack-50 hover:bg-richblack-700 hover:text-richblack-5",
};
const SIZES = { sm: "min-h-9 px-3 text-sm", md: "min-h-11 px-5", lg: "min-h-14 px-7 text-lg" };

// A link when given `to`, otherwise a button. `busy` disables it while keeping its label readable.
export default function Button({ to, variant = "primary", size = "md", busy = false, className = "", disabled, type = "button", children, ...rest }) {
  const classes = `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-semibold transition duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;
  if (to) return <Link to={to} className={classes} {...rest}>{children}</Link>;
  return (
    <button type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={classes} {...rest}>
      {children}
    </button>
  );
}
