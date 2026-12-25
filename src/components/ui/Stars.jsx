import { useState } from "react";
import { HiStar } from "react-icons/hi2";

export function Stars({ value, size = 16 }) {
  return (
    <span role="img" aria-label={`${value} out of 5`} className="relative inline-flex text-richblack-600" style={{ fontSize: size }}>
      {[1, 2, 3, 4, 5].map((n) => <HiStar key={n} />)}
      <span className="absolute inset-0 inline-flex overflow-hidden text-yellow-50" style={{ width: `${(value / 5) * 100}%` }}>
        {[1, 2, 3, 4, 5].map((n) => <HiStar key={n} className="shrink-0" />)}
      </span>
    </span>
  );
}

export function StarInput({ value, onChange }) {
  const [hovered, setHovered] = useState(0);
  return (
    <fieldset className="flex" onMouseLeave={() => setHovered(0)}>
      <legend className="sr-only">Your rating</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} onMouseEnter={() => setHovered(n)} className={`relative cursor-pointer rounded p-1 text-4xl transition has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-yellow-50 hover:scale-110 ${n <= (hovered || value) ? "text-yellow-50" : "text-richblack-600"}`}>
          <input type="radio" name="rating" value={n} checked={value === n} onChange={() => onChange(n)} className="sr-only" />
          <HiStar aria-hidden="true" />
          <span className="sr-only">{n} out of 5</span>
        </label>
      ))}
    </fieldset>
  );
}
