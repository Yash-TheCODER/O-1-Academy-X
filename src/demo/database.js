import { toPaise } from "../../backend/shared/money.mjs";
import { ACCOUNT_TYPE, COURSE_STATUS } from "../utils/constants";
import { readStored, writeStored } from "../utils/storage";
import content from "./content.json";
import { createSampleBooks } from "./demoLedger";
import durations from "./durations.json";

// The data of guest mode. It lives in localStorage, and never reaches the server or other visitors.

const STORAGE_KEY = "demo-3"; // a new number when the shape of the data changes
const FALLBACK_VIDEO = "/demo/lessons/hash-maps-1.mp4";
const DAY = 24 * 60 * 60 * 1000;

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

export function toPerson({ id, firstName, lastName }) {
  return { _id: id, firstName, lastName, image: null };
}

const createCourses = () => content.courses.map((course) => ({
  _id: course.id,
  courseName: course.name,
  level: course.level,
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
    subSection: section.lectures.map(({ id, title, description, notes, quiz }) => ({
      _id: id, title, description, notes, quiz, videoUrl: `/demo/lessons/${id}.mp4`, timeDuration: `${durations[id]}`,
    })),
  })),
}));

const createDatabase = () => {
  const courses = createCourses();
  const guestOrders = [["express-apis", 9], ["two-pointers", 20]].map(([id, days], i) => {
    const { courseName, instructor, price, thumbnail } = courses.find(({ _id }) => _id === id);
    return {
      _id: `order-${i + 1}`, amount: toPaise(price), status: "paid", razorpayPaymentId: `pay_sample_${i + 1}`, paidAt: new Date(Date.now() - days * DAY).toISOString(),
      items: [{ course: { _id: id, thumbnail }, courseName, instructor, price: toPaise(price) }],
    };
  });
  const people = Object.fromEntries(content.instructors.map((person) => [person.id, toPerson(person)]));
  return {
    users: structuredClone(GUEST_USERS),
    courses,
    // The guest starts part-way through two courses, so the dashboard has something to show.
    enrollments: {
      "two-pointers": { completed: ["two-pointers-1", "two-pointers-2"], completedAt: null },
      "express-apis": { completed: ["express-apis-1"], completedAt: null },
    },
    orders: guestOrders,
    pendingOrders: {},
    ...createSampleBooks(courses, people, guestOrders, Object.fromEntries(content.students.map((person) => [person.id, toPerson(person)]))),
  };
};

export const newId = () => crypto.randomUUID();
export const lecturesOf = (course) => course.courseContent.flatMap((section) => section.subSection);

export let db;

export const load = () => {
  if (db) return;
  db = readStored(STORAGE_KEY, null) ?? createDatabase();
  // Videos a guest picked from their disk only exist until the tab is closed.
  for (const lecture of db.courses.flatMap(lecturesOf)) {
    if (lecture.videoUrl.startsWith("blob:")) lecture.videoUrl = FALLBACK_VIDEO;
  }
};
export const save = () => writeStored(STORAGE_KEY, db);

// Used by previews, where several students can take turns. Each finds their own courses again.
export const signInAs = (user) => {
  load();
  const role = user.accountType;
  const current = db.users[role];
  if (current._id !== user._id) {
    if (role === ACCOUNT_TYPE.STUDENT) {
      db.shelf = { ...db.shelf, [current._id]: { enrollments: db.enrollments, orders: db.orders } };
      Object.assign(db, db.shelf[user._id] ?? { enrollments: {}, orders: [] });
    }
    db.users[role] = user;
  } else Object.assign(current, { firstName: current.firstName === "Guest" ? user.firstName : current.firstName, email: user.email });
  save();
  return db.users[role];
};

export const resetDemo = () => {
  db = undefined;
  writeStored(STORAGE_KEY, null);
};
