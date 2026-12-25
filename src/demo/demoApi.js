import { RequestError } from "../services/RequestError";
import { guestToken } from "../slices/authSlice";
import { ACCOUNT_TYPE, COURSE_STATUS } from "../utils/constants";
import { fullName } from "../utils/format";
import { readStored, writeStored } from "../utils/storage";
import content from "./content.json";
import {
  createSampleBooks, instructorAccount, instructorBalance, MIN_PAYOUT, recordPayout, recordPurchase, recordRefund,
  REFUND_WINDOW_DAYS, statementFor, trialBalance,
} from "./demoLedger";
import durations from "./durations.json";

// The guest sandbox: an in-browser version of the backend. It answers the same paths with the
// same response shapes, so every page works for guests without knowing about guest mode.
// Its data lives in localStorage and never reaches the server or other visitors.

const STORAGE_KEY = "demo";
const FALLBACK_VIDEO = "/demo/lessons/big-o-3.mp4";
const DAY = 24 * 60 * 60 * 1000;
// New enrollments per month for the sample instructor. Adds up to her sample students.
const SAMPLE_TREND = [38, 71, 96, 112, 124, 136];

export const GUEST_USERS = {
  [ACCOUNT_TYPE.STUDENT]: {
    _id: "guest", firstName: "Guest", lastName: "Student", email: "guest@example.com", accountType: ACCOUNT_TYPE.STUDENT,
    image: null, additionalDetails: { about: "", gender: "", dateOfBirth: "", contactNumber: "" },
  },
  [ACCOUNT_TYPE.INSTRUCTOR]: {
    ...toPerson(content.instructors[0]), email: content.instructors[0].email, accountType: ACCOUNT_TYPE.INSTRUCTOR,
    additionalDetails: { about: content.instructors[0].about, gender: "", dateOfBirth: "", contactNumber: "" },
  },
  [ACCOUNT_TYPE.ADMIN]: {
    _id: "finance", firstName: "Finance", lastName: "Admin", email: "finance@example.com", accountType: ACCOUNT_TYPE.ADMIN,
    image: null, additionalDetails: { about: "", gender: "", dateOfBirth: "", contactNumber: "" },
  },
};

function toPerson({ id, firstName, lastName }) {
  return { _id: id, firstName, lastName, image: null };
}

const createCourses = () => content.courses.map((course) => ({
  _id: course.id,
  courseName: course.name,
  courseDescription: course.description,
  whatYouWillLearn: course.learn,
  price: course.price,
  tag: course.tags,
  instructions: course.requirements,
  category: course.category,
  instructor: course.instructor,
  thumbnail: `/demo/covers/${course.id}.webp`,
  status: COURSE_STATUS.PUBLISHED,
  createdAt: new Date(Date.now() - course.daysAgo * DAY).toISOString(),
  sampleStudents: course.students,
  ratingAndReviews: course.reviews.map((review, i) => ({
    _id: `${course.id}-review-${i}`,
    rating: review.rating,
    review: review.text,
    user: toPerson(content.students.find((student) => student.id === review.by)),
  })),
  courseContent: course.sections.map((section, i) => ({
    _id: `${course.id}-section-${i + 1}`,
    sectionName: section.name,
    subSection: section.lectures.map(({ id, title, description }) => ({
      _id: id, title, description, videoUrl: `/demo/lessons/${id}.mp4`, timeDuration: `${durations[id]}`,
    })),
  })),
}));

const createDatabase = () => {
  const courses = createCourses();
  const guestOrder = {
    _id: "order-1", amount: 69900, status: "paid", razorpayPaymentId: "pay_sample", paidAt: new Date(Date.now() - 9 * DAY).toISOString(),
    items: [{
      course: { _id: "express-apis", thumbnail: "/demo/covers/express-apis.webp" },
      courseName: "REST APIs with Express", instructor: "sara", price: 69900,
    }],
  };
  const people = Object.fromEntries(content.instructors.map((person) => [person.id, toPerson(person)]));
  return {
    users: structuredClone(GUEST_USERS),
    courses,
    // The guest starts part-way through two courses, so the dashboard has something to show.
    enrollments: {
      "big-o": { completed: ["big-o-1", "big-o-2", "big-o-3"], completedAt: null },
      "express-apis": { completed: ["express-apis-1"], completedAt: null },
    },
    orders: [guestOrder],
    pendingOrders: {},
    ...createSampleBooks(courses, people, guestOrder),
  };
};

let db;

const load = () => {
  if (db) return db;
  db = readStored(STORAGE_KEY, null) ?? createDatabase();
  // Videos a guest picked from their disk only exist until the tab is closed.
  for (const lecture of db.courses.flatMap(lecturesOf)) {
    if (lecture.videoUrl.startsWith("blob:")) lecture.videoUrl = FALLBACK_VIDEO;
  }
  return db;
};

export const resetDemo = () => {
  db = undefined;
  writeStored(STORAGE_KEY, null);
};

// ---------- helpers ----------

const newId = () => crypto.randomUUID();
const lecturesOf = (course) => course.courseContent.flatMap((section) => section.subSection);
const secondsOf = (course) => lecturesOf(course).reduce((sum, lecture) => sum + (parseFloat(lecture.timeDuration) || 0), 0);
const formatDuration = (total) => {
  const [h, m, s] = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), Math.floor(total % 60)];
  if (h) return `${h}h ${m}m`;
  return m ? `${m}m ${s}s` : `${s}s`;
};
const studentCount = (course) => course.sampleStudents + (db.enrollments[course._id] ? 1 : 0);
const averageRating = ({ ratingAndReviews: reviews }) =>
  reviews.length ? Math.round((reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length) * 10) / 10 : 0;
const personOf = (id) => {
  const { _id, firstName, lastName, image } =
    Object.values(db.users).find((user) => user._id === id) ?? toPerson(content.instructors.find((person) => person.id === id));
  return { _id, firstName, lastName, image };
};
const categoryOf = (id) => {
  const { name, description } = content.categories.find((category) => category.id === id);
  return { _id: id, name, description };
};

const toCard = (course) => ({
  _id: course._id,
  courseName: course.courseName,
  courseDescription: course.courseDescription,
  price: course.price,
  thumbnail: course.thumbnail,
  tag: course.tag,
  status: course.status,
  createdAt: course.createdAt,
  instructor: personOf(course.instructor),
  category: categoryOf(course.category),
  studentCount: studentCount(course),
  averageRating: averageRating(course),
  ratingCount: course.ratingAndReviews.length,
  totalLectures: lecturesOf(course).length,
  totalDuration: formatDuration(secondsOf(course)),
});

const toFullCourse = ({ sampleStudents, ...course }) => ({
  ...course,
  instructor: {
    ...personOf(course.instructor),
    additionalDetails: { about: content.instructors.find((person) => person.id === course.instructor)?.about ?? "" },
  },
  category: categoryOf(course.category),
  studentCount: studentCount({ ...course, sampleStudents }),
  averageRating: averageRating(course),
  ratingCount: course.ratingAndReviews.length,
  totalLectures: lecturesOf(course).length,
});

const lockLectures = (course) => {
  const [first] = lecturesOf(course);
  return {
    ...course,
    courseContent: course.courseContent.map((section) => ({
      ...section,
      subSection: section.subSection.map(({ videoUrl, ...lecture }) =>
        lecture._id === first._id ? { ...lecture, isPreview: true, videoUrl } : { ...lecture, isPreview: false }
      ),
    })),
  };
};

const findCourse = (id) => {
  const course = db.courses.find(({ _id }) => _id === id);
  if (!course) throw new RequestError("We could not find that course", 404);
  return course;
};
const findOwnCourse = (id, user) => {
  const course = findCourse(id);
  if (course.instructor !== user._id) throw new RequestError("You can only change your own courses", 403);
  return course;
};
const findOwnSection = (id, user) => {
  const course = db.courses.find((c) => c.instructor === user._id && c.courseContent.some((section) => section._id === id));
  if (!course) throw new RequestError("We could not find that section", 404);
  return course.courseContent.find((section) => section._id === id);
};

const readForm = (body) => (body instanceof FormData ? Object.fromEntries(body) : { ...body });
const parseCourseForm = (body) => {
  const form = readForm(body);
  const fields = {};
  for (const key of ["courseName", "courseDescription", "whatYouWillLearn", "category", "status"]) {
    if (form[key] !== undefined) fields[key] = form[key];
  }
  for (const key of ["tag", "instructions"]) if (form[key] !== undefined) fields[key] = JSON.parse(form[key]);
  if (form.price !== undefined) fields.price = Number(form.price);
  return { fields, courseId: form.courseId, thumbnail: form.thumbnailImage };
};

// Shrinks a picked image to a data URL small enough for localStorage.
const readImage = async (file) => {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 800 / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/webp", 0.8);
};
const readVideo = (file) =>
  new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const videoUrl = URL.createObjectURL(file);
    video.onloadedmetadata = () => resolve({ videoUrl, timeDuration: `${video.duration}` });
    video.onerror = () => reject(new RequestError("That video could not be read. Try an MP4 file", 400));
    video.src = videoUrl;
  });

// ---------- routes, in the same order as the backend ----------

const SORTS = {
  popular: (a, b) => b.studentCount - a.studentCount,
  newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  rating: (a, b) => b.averageRating - a.averageRating || b.ratingCount - a.ratingCount,
  "price-low": (a, b) => a.price - b.price,
  "price-high": (a, b) => b.price - a.price,
};

const routes = {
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

  "GET /course/getInstructorCourses": ({ user }) => ({
    data: db.courses.filter((course) => course.instructor === user._id).map(toCard).sort(SORTS.newest),
  }),

  "POST /course/createCourse": async ({ body, user }) => {
    const { fields, thumbnail } = parseCourseForm(body);
    const course = {
      _id: newId(),
      ...fields,
      status: COURSE_STATUS.DRAFT,
      instructor: user._id,
      thumbnail: await readImage(thumbnail),
      createdAt: new Date().toISOString(),
      sampleStudents: 0,
      ratingAndReviews: [],
      courseContent: [],
    };
    db.courses.push(course);
    return { data: { ...course, category: course.category } };
  },

  "POST /course/editCourse": async ({ body, user }) => {
    const { fields, courseId, thumbnail } = parseCourseForm(body);
    const course = findOwnCourse(courseId, user);
    if (fields.status === COURSE_STATUS.PUBLISHED && course.status !== COURSE_STATUS.PUBLISHED) {
      const { courseContent: sections } = course;
      if (!sections.length || sections.some((section) => !section.subSection.length)) {
        throw new RequestError("Add at least one lecture to every section before you publish", 400);
      }
    }
    if (thumbnail) fields.thumbnail = await readImage(thumbnail);
    Object.assign(course, fields);
    return { data: toFullCourse(course) };
  },

  "DELETE /course/deleteCourse": ({ body, user }) => {
    if (studentCount(findOwnCourse(body.courseId, user)) > 0) {
      throw new RequestError("Students are enrolled in this course. Unpublish it instead", 409);
    }
    db.courses = db.courses.filter((course) => course._id !== body.courseId);
    return {};
  },

  "POST /course/addSection": ({ body, user }) => {
    const course = findOwnCourse(body.courseId, user);
    course.courseContent.push({ _id: newId(), sectionName: body.sectionName, subSection: [] });
    return { data: toFullCourse(course) };
  },
  "POST /course/updateSection": ({ body, user }) => {
    findOwnSection(body.sectionId, user).sectionName = body.sectionName;
    return { data: toFullCourse(findCourse(body.courseId)) };
  },
  "POST /course/deleteSection": ({ body, user }) => {
    const course = findOwnCourse(body.courseId, user);
    course.courseContent = course.courseContent.filter((section) => section._id !== body.sectionId);
    return { data: toFullCourse(course) };
  },

  "POST /course/addSubSection": async ({ body, user }) => {
    const { sectionId, title, description, video } = readForm(body);
    const section = findOwnSection(sectionId, user);
    section.subSection.push({ _id: newId(), title, description, ...(await readVideo(video)) });
    return { data: section };
  },
  "POST /course/updateSubSection": async ({ body, user }) => {
    const { sectionId, subSectionId, video, title, description } = readForm(body);
    const section = findOwnSection(sectionId, user);
    const lecture = section.subSection.find(({ _id }) => _id === subSectionId);
    if (title !== undefined) lecture.title = title;
    if (description !== undefined) lecture.description = description;
    if (video) Object.assign(lecture, await readVideo(video));
    return { data: section };
  },
  "POST /course/deleteSubSection": ({ body, user }) => {
    const section = findOwnSection(body.sectionId, user);
    section.subSection = section.subSection.filter(({ _id }) => _id !== body.subSectionId);
    return { data: section };
  },

  "POST /payment/capturePayment": ({ body, user }) => {
    if (user.accountType !== ACCOUNT_TYPE.STUDENT) throw new RequestError("This action is only available to Student accounts", 403);
    const courses = body.courses.map(findCourse);
    const owned = courses.find((course) => db.enrollments[course._id]);
    if (owned) throw new RequestError(`You are already enrolled in ${owned.courseName}`, 409);
    const amount = courses.reduce((sum, course) => sum + course.price * 100, 0);
    if (amount === 0) {
      completeOrder(courses);
      return { enrolled: true, message: "You're enrolled" };
    }
    const id = newId();
    db.pendingOrders[id] = courses.map((course) => course._id);
    return { enrolled: false, message: { id, amount, currency: "INR" } };
  },
  "POST /payment/verifyPayment": ({ body }) => {
    const pending = db.pendingOrders[body.razorpay_order_id];
    if (!pending) throw new RequestError("We could not find that order", 404);
    completeOrder(pending.map(findCourse));
    delete db.pendingOrders[body.razorpay_order_id];
    return {};
  },
  "GET /payment/history": () => ({ data: db.orders }),
  "POST /payment/refund": ({ body }) => {
    const order = db.orders.find(({ _id }) => _id === body.orderId);
    const item = order?.items.find(({ course }) => course._id === body.courseId);
    if (!item) throw new RequestError("We could not find that purchase", 404);
    if (item.refundedAt) throw new RequestError("This course was already refunded", 409);
    if (item.price === 0) throw new RequestError("Free courses have nothing to refund", 400);
    if (Date.now() - new Date(order.paidAt) > REFUND_WINDOW_DAYS * DAY) {
      throw new RequestError(`Refunds are available for ${REFUND_WINDOW_DAYS} days after purchase`, 400);
    }
    const total = lecturesOf(findCourse(body.courseId)).length;
    if (db.enrollments[body.courseId].completed.length / total >= 0.5) {
      throw new RequestError("Refunds are available until half of the course is done", 400);
    }
    recordRefund(db.ledger, order, item);
    item.refundedAt = new Date().toISOString();
    delete db.enrollments[body.courseId];
    return { message: "Refund recorded. In guest mode no real money moves" };
  },

  "GET /finance/earnings": ({ user }) => ({
    data: {
      ...instructorBalance(db.ledger, user._id),
      payouts: db.payouts.filter(({ instructor }) => instructor._id === user._id),
      statement: statementFor(db.ledger, user._id),
    },
  }),
  "POST /finance/payouts": ({ user }) => {
    if (db.payouts.some(({ instructor, status }) => instructor._id === user._id && status === "requested")) {
      throw new RequestError("You already have a payout on its way", 409);
    }
    const { available } = instructorBalance(db.ledger, user._id);
    if (available < MIN_PAYOUT) throw new RequestError(`You need at least ₹${MIN_PAYOUT / 100} available to withdraw`, 400);
    const payout = { _id: newId(), instructor: personOf(user._id), amount: available, status: "requested", createdAt: new Date().toISOString() };
    db.payouts.unshift(payout);
    recordPayout(db.ledger, payout, "requested");
    return { data: payout };
  },
  "GET /finance/overview": () => ({
    data: { ...trialBalance(db.ledger), names: accountNames(), payouts: [...db.payouts].sort((a, b) => b.status.localeCompare(a.status)) },
  }),
  "GET /finance/journal": ({ params }) => {
    const limit = 25;
    const page = Number(params?.page ?? 1);
    const sorted = [...db.ledger].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return {
      data: sorted.slice((page - 1) * limit, page * limit),
      names: accountNames(),
      pagination: { page, limit, total: sorted.length, totalPages: Math.ceil(sorted.length / limit) },
    };
  },
  "POST /finance/payouts/settle": ({ body }) => {
    const payout = db.payouts.find(({ _id }) => _id === body.payoutId);
    if (payout?.status !== "requested") throw new RequestError("This payout was already settled", 409);
    if (body.decision === "paid" && !body.bankReference) throw new RequestError("Add the bank reference for this transfer", 400);
    Object.assign(payout, { status: body.decision, bankReference: body.bankReference });
    recordPayout(db.ledger, payout, body.decision);
    return { message: body.decision === "paid" ? "Payout marked as paid" : "Payout returned to the instructor" };
  },
  "POST /finance/reconcile": () => {
    const lost = db.lostOrders.splice(0);
    for (const order of lost) order.items.forEach((item) => recordPurchase(db.ledger, order, item));
    const { balanced, debits, credits } = trialBalance(db.ledger);
    return {
      data: {
        ranAt: new Date().toISOString(),
        orders: { checked: lost.length, recovered: lost.length },
        ledger: { events: db.ledger.length, repaired: 0 },
        balanced,
        difference: debits - credits,
      },
    };
  },

  "GET /profile/getUserDetails": ({ user }) => ({ data: user }),
  "GET /profile/getEnrolledCourses": () => ({
    data: Object.entries(db.enrollments).map(([courseId, { completed, completedAt }]) => {
      const course = findCourse(courseId);
      const lectures = lecturesOf(course);
      const done = lectures.filter((lecture) => completed.includes(lecture._id)).length;
      return {
        ...toFullCourse(course),
        completedVideos: completed,
        completedLectures: done,
        completedAt,
        totalDuration: formatDuration(secondsOf(course)),
        progressPercentage: lectures.length ? Math.round((done / lectures.length) * 100) : 0,
      };
    }),
  }),
  "GET /profile/instructorDashboard": ({ user }) => {
    const own = db.courses.filter((course) => course.instructor === user._id);
    const newStudents = own.filter((course) => db.enrollments[course._id]).length;
    const now = new Date();
    return {
      courses: own.map((course) => ({
        _id: course._id,
        courseName: course.courseName,
        price: course.price,
        totalStudentsEnrolled: studentCount(course),
        totalAmountGenerated: studentCount(course) * course.price,
      })),
      monthly: SAMPLE_TREND.map((count, i) => ({
        month: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (SAMPLE_TREND.length - 1 - i), 1)).toISOString().slice(0, 7),
        enrollments: count + (i === SAMPLE_TREND.length - 1 ? newStudents : 0),
      })),
    };
  },
  "PUT /profile/updateProfile": ({ body, user }) => {
    const { firstName, lastName, ...details } = body;
    Object.assign(user, { firstName, lastName, additionalDetails: { ...user.additionalDetails, ...details } });
    return { updatedUserDetails: user };
  },
  "PUT /profile/updateDisplayPicture": async ({ body, user }) => {
    user.image = await readImage(body.get("displayPicture"));
    return { data: user };
  },
};

const accountNames = () =>
  Object.fromEntries(content.instructors.map(({ id }) => [instructorAccount(id), fullName(personOf(id))]));

function completeOrder(courses) {
  const items = courses.map(({ _id, thumbnail, courseName, instructor, price }) => ({
    course: { _id, thumbnail }, courseName, instructor, price: price * 100,
  }));
  const amount = items.reduce((sum, item) => sum + item.price, 0);
  const order = {
    _id: newId(), amount, items, status: "paid", razorpayPaymentId: amount ? "simulated" : undefined, paidAt: new Date().toISOString(),
  };
  for (const item of items) {
    db.enrollments[item.course._id] ??= { completed: [], completedAt: null };
    if (item.price > 0) recordPurchase(db.ledger, order, item, order.paidAt);
  }
  db.orders.unshift(order);
}

const LATENCY = import.meta.env.MODE === "test" ? 0 : 180;

export async function handleDemoRequest(method, path, { body, params, token }) {
  load();
  const route = routes[`${method} ${path}`];
  if (!route) throw new RequestError("This part needs a real account", 403);

  const role = Object.values(ACCOUNT_TYPE).find((type) => guestToken(type) === token);
  await new Promise((resolve) => setTimeout(resolve, LATENCY)); // long enough for loading states to show
  const result = await route({ body, params, user: db.users[role] });
  if (method !== "GET") writeStored(STORAGE_KEY, db);
  // A copy, so the pages cannot change the database by changing a response.
  return structuredClone({ success: true, ...result });
}
