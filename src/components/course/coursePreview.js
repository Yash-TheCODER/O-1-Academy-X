import { api } from "../../services/apiconnector";
import { store } from "../../store";
import { completeCourse } from "../../utils/course";

const details = new Map();
const MAX_AGE = 60 * 1000;

// After buying or returning a course, the old answers are wrong.
export const forgetCourses = () => details.clear();

// Loads a course page ahead of time when someone points at its card. The same answer
// feeds the hover preview, so a hover costs one small request and the click feels instant.
export function prefetchCourse(courseId) {
  // The answer says whether you own the course, so it is only good for the person who asked.
  const key = `${store.getState().auth.token}:${courseId}`;
  const cached = details.get(key);
  if (cached && Date.now() - cached.at < MAX_AGE) return cached.promise;
  const promise = api.post("/course/getCourseDetails", { courseId }).then((response) => ({ ...response, data: { ...response.data, courseDetails: completeCourse(response.data.courseDetails) } }));
  promise.catch(() => details.delete(key));
  details.set(key, { at: Date.now(), promise });
  import("../../pages/CourseDetails");
  return promise;
}

export const previewLecture = (course) => course.courseContent.flatMap((section) => section.subSection).find((lecture) => lecture.isPreview);
