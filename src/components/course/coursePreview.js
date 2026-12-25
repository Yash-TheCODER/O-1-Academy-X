import { api } from "../../services/apiconnector";

const details = new Map();
const MAX_AGE = 60 * 1000;

// Loads a course page ahead of time when someone points at its card. The same answer
// feeds the hover preview, so a hover costs one small request and the click feels instant.
export function prefetchCourse(courseId) {
  const cached = details.get(courseId);
  if (cached && Date.now() - cached.at < MAX_AGE) return cached.promise;
  const promise = api.post("/course/getCourseDetails", { courseId });
  promise.catch(() => details.delete(courseId));
  details.set(courseId, { at: Date.now(), promise });
  import("../../pages/CourseDetails");
  return promise;
}

export const previewLecture = (course) => course.courseContent.flatMap((section) => section.subSection).find((lecture) => lecture.isPreview);
