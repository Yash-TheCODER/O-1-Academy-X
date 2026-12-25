import { useState } from "react";
import { fullName } from "../../utils/format";
import { imageUrl } from "../../utils/media";

const COLORS = ["bg-accent-soft", "bg-info-soft", "bg-raised"];

// Initials when there is no photo, or when the photo fails to load.
export default function Avatar({ person, size = 40, className = "" }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const name = fullName(person);
  const box = { width: size, height: size };

  if (person?.image && person.image !== failedUrl) {
    return (
      <img src={imageUrl(person.image, size * 2)} alt="" loading="lazy" style={box} onError={() => setFailedUrl(person.image)}
        className={`shrink-0 rounded-full object-cover ${className}`} />
    );
  }
  const color = COLORS[[...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % COLORS.length];
  return (
    <span aria-hidden="true" style={{ ...box, fontSize: size * 0.38 }}
      className={`grid shrink-0 select-none place-items-center rounded-full font-semibold text-ink ${color} ${className}`}>
      {name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
    </span>
  );
}
