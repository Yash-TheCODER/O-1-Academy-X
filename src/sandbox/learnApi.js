import content from "../../backend/content/courses.json";
import durations from "../../backend/content/durations.json";
import { call } from "../console/client";
import { RequestError } from "../services/RequestError";
import { SANDBOX_USER } from "../slices/authSlice";
import { readStored, writeStored } from "../utils/storage";

// The learning side of the sandbox. It answers the same paths with the same shapes as the
// server, so the course pages do not know whether the visitor has an account. Progress lives
// in localStorage. Payments go through the payments engine, like every other payment.

const STORAGE_KEY = "nodal-learn";
const DAY = 24 * 60 * 60 * 1000;
const PUBLISHED = "Published";

const person = ({ id, firstName, lastName, about }) => ({ _id: id, firstName, lastName, image: null, ...(about && { additionalDetails: { about } }) });
const categories = new Map(content.categories.map(({ id, name, description }) => [id, { _id: id, name, description }]));
const instructors = new Map(content.instructors.map((item) => [item.id, person(item)]));
const students = new Map(content.students.map((item) => [item.id, person(item)]));

const courses = content.courses.map((item) => ({
  _id: item.id,
  courseName: item.name,
  courseDescription: item.description,
  whatYouWillLearn: item.learn.join("\n"),
  price: item.price,
  tag: item.tags,
  level: item.level,
  instructions: item.requirements,
  category: categories.get(item.category),
  instructor: instructors.get(item.instructor),
  thumbnail: `/media/covers/${item.id}.webp`,
  status: PUBLISHED,
  createdAt: new Date(Date.now() - item.daysAgo * DAY).toISOString(),
  sampleStudents: item.students,
  reviews: item.reviews.map(({ by, rating, text }, i) => ({ _id: `${item.id}-${i}`, rating, review: text, user: students.get(by) })),
  courseContent: item.sections.map((section, i) => ({
    _id: `${item.id}-section-${i + 1}`,
    sectionName: section.name,
    subSection: section.lectures.map(({ id, title, summary, notes, quiz, lab }) => ({
      _id: id, title, description: summary, notes, quiz, lab, videoUrl: `/media/lessons/${id}.mp4`, timeDuration: `${durations[id]}`,
    })),
  })),
}));

const newState = () => ({
  // Visitors start part-way through one course, so "continue learning" has something to show.
  enrollments: { payments: { completed: ["payments-1", "payments-2"], completedAt: null } },
  orders: [],
  reviews: {},
});
let state;
const load = () => (state ??= readStored(STORAGE_KEY, null) ?? newState());
export const resetLearning = () => {
  state = undefined;
  writeStored(STORAGE_KEY, null);
};

const lecturesOf = (course) => course.courseContent.flatMap((section) => section.subSection);
const duration = (course) => {
  const seconds = lecturesOf(course).reduce((sum, { timeDuration }) => sum + Number(timeDuration), 0);
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
};
const reviewsOf = (course) => [...(state.reviews[course._id] ? [state.reviews[course._id]] : []), ...course.reviews];
const average = (reviews) => Math.round((reviews.reduce((sum, { rating }) => sum + rating, 0) / reviews.length) * 10) / 10;
const find = (id) => {
  const course = courses.find(({ _id }) => _id === id);
  if (!course) throw new RequestError("We could not find that course", 404);
  return course;
};

const toCourse = ({ sampleStudents, reviews: _reviews, ...course }) => {
  const reviews = reviewsOf(find(course._id));
  return {
    ...course,
    ratingAndReviews: reviews,
    ratingCount: reviews.length,
    averageRating: average(reviews),
    studentCount: sampleStudents + (state.enrollments[course._id] ? 1 : 0),
    totalLectures: lecturesOf(course).length,
    totalDuration: duration(course),
  };
};
const toCard = (course) => {
  const { courseContent, ratingAndReviews, whatYouWillLearn, instructions, ...card } = toCourse(course);
  return card;
};
const lock = (course) => {
  const [first] = lecturesOf(course);
  return {
    ...course,
    courseContent: course.courseContent.map((section) => ({
      ...section,
      subSection: section.subSection.map(({ videoUrl, notes, quiz, lab, ...lecture }) =>
        lecture._id === first._id ? { ...lecture, videoUrl, notes, quiz, lab, isPreview: true } : { ...lecture, isPreview: false }
      ),
    })),
  };
};

const SORTS = {
  popular: (a, b) => b.studentCount - a.studentCount,
  newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  rating: (a, b) => b.averageRating - a.averageRating || b.ratingCount - a.ratingCount,
  "price-low": (a, b) => a.price - b.price,
  "price-high": (a, b) => b.price - a.price,
};

const enroll = (ids, payment) => {
  for (const id of ids) state.enrollments[id] ??= { completed: [], completedAt: null };
  if (!payment) return;
  state.orders.unshift({
    _id: payment.id, amount: payment.amount, status: "paid", razorpayPaymentId: payment.id, paidAt: payment.capturedAt,
    items: ids.map(find).map(({ _id, courseName, price, thumbnail }) => ({ course: { _id, thumbnail }, courseName, price: price * 100 })),
  });
};

const routes = {
  "GET /course/showAllCategories": () => ({
    data: [...categories.values()].map((category) => ({ ...category, courseCount: courses.filter((course) => course.category._id === category._id).length })),
  }),
  "GET /course/getAllCourses": ({ params = {} }) => {
    const { search = "", category, price, sort = "popular", page = 1, limit = 12 } = params;
    const term = search.trim().toLowerCase();
    const found = courses
      .filter((course) => (!category || course.category._id === category) && (!price || (price === "free") === (course.price === 0)))
      .filter((course) => [course.courseName, course.courseDescription, ...course.tag].some((text) => text.toLowerCase().includes(term)))
      .map(toCard)
      .sort(SORTS[sort] ?? SORTS.popular);
    const [current, size] = [Number(page), Number(limit)];
    return { data: found.slice((current - 1) * size, current * size), pagination: { page: current, limit: size, total: found.length, totalPages: Math.ceil(found.length / size) } };
  },
  "POST /course/getCourseDetails": ({ body }) => {
    const course = find(body.courseId);
    return { data: { courseDetails: lock(toCourse(course)), totalDuration: duration(course), isEnrolled: Boolean(state.enrollments[course._id]), isOwner: false } };
  },
  "POST /course/getFullCourseDetails": ({ body }) => {
    const enrollment = state.enrollments[find(body.courseId)._id];
    if (!enrollment) throw new RequestError("Enroll in this course to watch it", 403);
    return { data: { courseDetails: toCourse(find(body.courseId)), completedVideos: enrollment.completed } };
  },
  "POST /course/updateCourseProgress": ({ body }) => {
    const enrollment = state.enrollments[body.courseId];
    if (!enrollment) throw new RequestError("Enroll in this course to track progress", 403);
    if (!enrollment.completed.includes(body.subsectionId)) enrollment.completed.push(body.subsectionId);
    if (lecturesOf(find(body.courseId)).every(({ _id }) => enrollment.completed.includes(_id))) enrollment.completedAt ??= new Date().toISOString();
    return { data: { completedVideos: enrollment.completed } };
  },
  "POST /course/createRating": ({ body }) => {
    if (state.reviews[body.courseId]) throw new RequestError("You have already reviewed this course", 409);
    state.reviews[body.courseId] = { _id: "yours", rating: Number(body.rating), review: body.review, user: SANDBOX_USER };
    return {};
  },

  "POST /payment/capturePayment": ({ body }) => {
    const chosen = body.courses.map(find);
    const owned = chosen.find(({ _id }) => state.enrollments[_id]);
    if (owned) throw new RequestError(`You are already enrolled in ${owned.courseName}`, 409);
    const amount = chosen.reduce((sum, { price }) => sum + price * 100, 0);
    if (amount === 0) enroll(body.courses);
    return { enrolled: amount === 0, message: { amount, description: chosen.length > 1 ? `${chosen.length} courses` : chosen[0].courseName } };
  },
  // The browser says it paid. Ask the payments engine, as a real shop should.
  "POST /payment/verifyPayment": async ({ body }) => {
    const { payment } = await call("getPayment", body.paymentId);
    const expected = body.courses.map(find).reduce((sum, { price }) => sum + price * 100, 0);
    if (!payment.capturedAt || payment.amount !== expected || state.orders.some(({ _id }) => _id === payment.id)) throw new RequestError("We could not verify that payment", 400);
    enroll(body.courses, payment);
    return {};
  },
  "GET /payment/history": () => ({ data: state.orders }),
  "POST /payment/refund": async ({ body }) => {
    const item = state.orders.find(({ _id }) => _id === body.orderId)?.items.find(({ course }) => course._id === body.courseId);
    if (!item || item.refundedAt) throw new RequestError("There is nothing to refund here", 409);
    const total = lecturesOf(find(body.courseId)).length;
    if (state.enrollments[body.courseId].completed.length / total >= 0.5) throw new RequestError("Refunds are available until half of the course is done", 400);
    await call("refund", body.orderId, { amount: item.price, reason: "Asked for by the learner" });
    item.refundedAt = new Date().toISOString();
    delete state.enrollments[body.courseId];
    return { message: "Refunded. You can see it in the console" };
  },

  "GET /profile/getEnrolledCourses": () => ({
    data: Object.entries(state.enrollments).map(([id, { completed, completedAt }]) => {
      const course = toCourse(find(id));
      return { ...course, completedVideos: completed, completedLectures: completed.length, completedAt, progressPercentage: Math.round((completed.length / course.totalLectures) * 100) };
    }),
  }),
};

export async function handleSandboxRequest(method, path, { body, params }) {
  load();
  const route = routes[`${method} ${path}`];
  if (!route) throw new RequestError("You need an account for this", 403);
  const result = await route({ body, params });
  if (method !== "GET") writeStored(STORAGE_KEY, state);
  // A copy, so a page cannot change the sandbox by changing a response.
  return structuredClone({ success: true, ...result });
}
