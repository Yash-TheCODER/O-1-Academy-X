import { forwardRef, useId, useState } from "react";
import { HiOutlineEye, HiOutlineEyeSlash } from "react-icons/hi2";

// A labelled input, textarea or select with its hint and error wired up for screen readers.
const Field = forwardRef(function Field({ label, error, hint, as: Tag = "input", type = "text", optional = false, className = "", children, ...rest }, ref) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  const note = error || hint;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-richblack-25">
        {label} {optional && <span className="font-normal text-richblack-300">(optional)</span>}
      </label>
      <div className="relative">
        <Tag
          ref={ref}
          id={id}
          type={Tag === "input" ? (isPassword && visible ? "text" : type) : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          className={`field ${isPassword ? "pr-12" : ""}`}
          {...rest}
        >
          {children}
        </Tag>
        {isPassword && (
          <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center text-xl text-richblack-200 hover:text-richblack-5">
            {visible ? <HiOutlineEyeSlash /> : <HiOutlineEye />}
          </button>
        )}
      </div>
      {note && <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? "text-pink-50" : "text-richblack-300"}`}>{note}</p>}
    </div>
  );
});

export default Field;
