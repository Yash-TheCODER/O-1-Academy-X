import { store } from "../store";
import { completeCourse } from "../utils/course";
import { api } from "./apiconnector";

// Finding a course, and learning from it.

export const listCategories = () => api.get("/course/showAllCategories");
export const listCourses = (filters) => api.get("/course/getAllCourses", filters);

const details = new Map();
const MAX_AGE = 60 * 1000;

// After buying or returning a course, the old answers are wrong.
export const forgetCourses = () => details.clear();

// The public page of a course. The answer is kept for a minute: pointing at a card asks for it,
// so the preview on the card and the page after the click share one small request.
export function getCourse(courseId) {
  // The answer says whether you own the course, so it is only good for the person who asked.
  const key = `${store.getState().auth.token}:${courseId}`;
  const cached = details.get(key);
  if (cached && Date.now() - cached.at < MAX_AGE) return cached.promise;
  const promise = api
    .post("/course/getCourseDetails", { courseId })
    .then((response) => ({ ...response, data: { ...response.data, courseDetails: completeCourse(response.data.courseDetails) } }));
  promise.catch(() => details.delete(key));
  details.set(key, { at: Date.now(), promise });
  return promise;
}

export const listEnrolledCourses = () => api.get("/profile/getEnrolledCourses");

// With every video, for its students and its instructor.
export const openCourse = (courseId) => api.post("/course/getFullCourseDetails", { courseId });
export const completeLecture = (courseId, lectureId) => api.post("/course/updateCourseProgress", { courseId, subsectionId: lectureId });
export const askAboutLecture = (courseId, lectureId, question) => api.post("/course/askLesson", { courseId, lectureId, question });
export const reviewCourse = (courseId, { rating, review }) => api.post("/course/createRating", { courseId, rating, review });
