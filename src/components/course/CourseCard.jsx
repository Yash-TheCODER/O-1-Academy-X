import { useEffect, useRef, useState } from "react";
import { Link, useViewTransitionState } from "react-router-dom";
import { getCourse } from "../../services/courses";
import { previewLecture } from "../../utils/course";
import { formatPrice, fullName, plural } from "../../utils/format";
import { imageUrl } from "../../utils/media";
import { Stars } from "../ui/Stars";

const HOVER_DELAY = 250;
const canHover = () => window.matchMedia?.("(hover: hover) and (prefers-reduced-motion: no-preference)").matches;

export default function CourseCard({ course }) {
  const path = `/courses/${course._id}`;
  const opening = useViewTransitionState(path);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [playing, setPlaying] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Pointing at a card starts its free lesson, muted, right on the cover. It also loads the page
  // behind it, so the click feels instant.
  const startPreview = () => {
    if (!canHover()) return;
    timer.current = setTimeout(async () => {
      import("../../pages/CourseDetails").catch(() => {}); // the click tries again
      try {
        const { data } = await getCourse(course._id);
        if (timer.current) setPreviewUrl(previewLecture(data.courseDetails)?.videoUrl ?? null);
      } catch {
        // The cover is still there. The course page will explain the problem.
      }
    }, HOVER_DELAY);
  };
  const stopPreview = () => {
    clearTimeout(timer.current);
    timer.current = null;
    setPreviewUrl(null);
    setPlaying(false);
  };

  return (
    <Link to={path} viewTransition state={{ card: course }} onPointerEnter={startPreview} onPointerLeave={stopPreview}
      className="group flex h-full flex-col rounded-lg outline-offset-4">
      <div className="relative aspect-video overflow-hidden rounded-lg bg-richblack-700" style={{ viewTransitionName: opening ? "course-cover" : undefined }}>
        <img src={imageUrl(course.thumbnail, 640)} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 ease-out group-hover:scale-105" />
        {previewUrl && (
          <video src={previewUrl} muted playsInline loop autoPlay onPlaying={() => setPlaying(true)}
            className={`absolute inset-0 h-full w-full bg-richblack-900 object-cover transition-opacity duration-300 ${playing ? "opacity-100" : "opacity-0"}`} />
        )}
      </div>
      <h3 className="mt-4 text-xl font-bold leading-tight group-hover:text-accent">{course.courseName}</h3>
      <p className="mt-1 text-sm text-richblack-200">{fullName(course.instructor)}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {course.ratingCount > 0 ? (
          <span className="flex items-center gap-1.5"><Stars value={course.averageRating} /> {(course.averageRating ?? 0).toFixed(1)}</span>
        ) : (
          <span className="text-richblack-200">No reviews yet</span>
        )}
        {course.totalLectures > 0 && <span className="text-richblack-200">{plural(course.totalLectures, "lesson")}{course.level && `, ${course.level.toLowerCase()}`}</span>}
      </div>
      <p className={`mt-auto pt-3 text-lg font-semibold ${course.price > 0 ? "text-richblack-5" : "text-caribbeangreen-100"}`}>{formatPrice(course.price)}</p>
    </Link>
  );
}

export function CourseCardSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="skeleton aspect-video" />
      <div className="skeleton mt-4 h-6 w-4/5" />
      <div className="skeleton mt-3 h-4 w-1/2" />
      <div className="skeleton mt-5 h-6 w-1/4" />
    </div>
  );
}
