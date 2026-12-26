import { answerFromLesson } from "../../../backend/shared/assistant.mjs";
import { RequestError } from "../../services/RequestError";
import { ACCOUNT_TYPE, COURSE_STATUS } from "../../utils/constants";
import content from "../content.json";
import { categoryOf, findCourse, formatDuration, lockLectures, personOf, secondsOf, toCard, toFullCourse } from "../courseViews";
import { db, lecturesOf, newId } from "../database";

export const SORTS = {
  popular: (a, b) => b.studentCount - a.studentCount,
  newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  rating: (a, b) => b.averageRating - a.averageRating || b.ratingCount - a.ratingCount,
  "price-low": (a, b) => a.price - b.price,
  "price-high": (a, b) => b.price - a.price,
};

// Finding a course, and learning from it.
export const courseRoutes = {
  "GET /course/showAllCategories": () => ({
    data: content.categories.map(({ id }) => ({
      ...categoryOf(id),
      courseCount: db.courses.filter((course) => course.category === id && course.status === COURSE_STATUS.PUBLISHED).length,
    })),
  }),

  "GET /course/getAllCourses": ({ params = {} }) => {
    const { search = "", category, price, sort = "popular", page = 1, limit = 12 } = params;
    const term = search.trim().toLowerCase();
    const found = db.courses
      .filter((course) => course.status === COURSE_STATUS.PUBLISHED)
      .filter((course) => !category || course.category === category)
      .filter((course) => !price || (price === "free") === (course.price === 0))
      .filter((course) => [course.courseName, course.courseDescription, ...course.tag].some((text) => text.toLowerCase().includes(term)))
      .map(toCard)
      .sort(SORTS[sort] ?? SORTS.popular);
    const [current, size] = [Number(page), Number(limit)];
    return {
      data: found.slice((current - 1) * size, current * size),
      pagination: { page: current, limit: size, total: found.length, totalPages: Math.ceil(found.length / size) },
    };
  },

  "POST /course/getCourseDetails": ({ body, user }) => {
    const course = findCourse(body.courseId);
    const isOwner = course.instructor === user._id;
    if (course.status !== COURSE_STATUS.PUBLISHED && !isOwner) throw new RequestError("We could not find that course", 404);
    return {
      data: {
        courseDetails: lockLectures(toFullCourse(course)),
        totalDuration: formatDuration(secondsOf(course)),
        isEnrolled: user.accountType === ACCOUNT_TYPE.STUDENT && Boolean(db.enrollments[course._id]),
        isOwner,
      },
    };
  },

  "GET /course/getReviews": () => ({
    data: db.courses.flatMap((course) =>
      course.ratingAndReviews.map((review) => ({ ...review, course: { _id: course._id, courseName: course.courseName } }))
    ),
  }),

  "POST /course/getFullCourseDetails": ({ body, user }) => {
    const course = findCourse(body.courseId);
    const enrollment = db.enrollments[course._id];
    if (course.instructor !== user._id && !enrollment) throw new RequestError("Enroll in this course to watch it", 403);
    return {
      data: {
        courseDetails: toFullCourse(course),
        totalDuration: formatDuration(secondsOf(course)),
        completedVideos: enrollment?.completed ?? [],
      },
    };
  },

  "POST /course/updateCourseProgress": ({ body }) => {
    const course = findCourse(body.courseId);
    const enrollment = db.enrollments[course._id];
    if (!enrollment) throw new RequestError("Enroll in this course to track progress", 403);
    if (!enrollment.completed.includes(body.subsectionId)) enrollment.completed.push(body.subsectionId);
    if (lecturesOf(course).every((lecture) => enrollment.completed.includes(lecture._id))) {
      enrollment.completedAt ??= new Date().toISOString();
    }
    return { data: { completedVideos: enrollment.completed } };
  },

  "POST /course/askLesson": ({ body, user }) => {
    const course = findCourse(body.courseId);
    if (course.instructor !== user._id && !db.enrollments[course._id]) throw new RequestError("Enroll in this course to ask about it", 403);
    const lecture = lecturesOf(course).find(({ _id }) => _id === body.lectureId);
    if (!lecture) throw new RequestError("We could not find that lesson", 404);
    return { data: { source: "rules", answer: answerFromLesson(body.question, lecture) } };
  },

  "POST /course/createRating": ({ body, user }) => {
    const course = findCourse(body.courseId);
    if (!db.enrollments[course._id]) throw new RequestError("Enroll in this course to review it", 403);
    if (course.ratingAndReviews.some((review) => review.user._id === user._id)) {
      throw new RequestError("You have already reviewed this course", 409);
    }
    const review = { _id: newId(), rating: Number(body.rating), review: body.review, user: personOf(user._id) };
    course.ratingAndReviews.unshift(review);
    return { ratingReview: review };
  },
};
