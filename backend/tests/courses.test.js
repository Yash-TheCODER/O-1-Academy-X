const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { api, connect, disconnect, reset, createUser, createCourse } = require("./helpers");
const Category = require("../models/Category");
const Course = require("../models/Course");
const SubSection = require("../models/SubSection");
const CourseProgress = require("../models/CourseProgress");
const RatingAndReview = require("../models/RatingAndReview");
const User = require("../models/User");

before(() => connect("courses"));
after(disconnect);
beforeEach(reset);

const enroll = async (student, course) => {
  await Course.updateOne({ _id: course._id }, { $push: { studentsEnrolled: student.id } });
  await CourseProgress.create({ courseID: course._id, userId: student.id });
  await User.updateOne({ _id: student.id }, { $push: { courses: course._id } });
};

test("catalog: searches, filters, sorts and pages", async () => {
  const teacher = await createUser("Instructor");
  const web = await Category.create({ name: "Web" });
  const data = await Category.create({ name: "Data" });
  await createCourse(teacher, { courseName: "React (advanced)", price: 900, category: web._id });
  await createCourse(teacher, { courseName: "HTML", price: 0, category: web._id });
  await createCourse(teacher, { courseName: "Pandas", price: 300, category: data._id, tag: ["python"] });
  await createCourse(teacher, { courseName: "Secret draft", status: "Draft", category: web._id });

  const names = async (query) => (await api("get", "/course/getAllCourses").query(query)).body.data.map((c) => c.courseName);
  assert.equal((await names({})).length, 3);
  assert.deepEqual(await names({ search: "python" }), ["Pandas"]);
  assert.deepEqual(await names({ search: "react (" }), ["React (advanced)"]); // regex characters are escaped
  assert.deepEqual(await names({ category: String(web._id), sort: "price-low" }), ["HTML", "React (advanced)"]);
  assert.deepEqual(await names({ price: "free" }), ["HTML"]);

  const paged = await api("get", "/course/getAllCourses").query({ limit: 2, page: 2 });
  assert.equal(paged.body.data.length, 1);
  assert.deepEqual(paged.body.pagination, { page: 2, limit: 2, total: 3, totalPages: 2 });
});

test("catalog: cards carry counts, not student lists or instructor secrets", async () => {
  const teacher = await createUser("Instructor");
  const student = await createUser();
  const course = await createCourse(teacher);
  await enroll(student, course);
  await RatingAndReview.create({ user: student.id, course: course._id, rating: 4, review: "Good" });

  const res = await api("get", "/course/getAllCourses").query({ sort: "rating" });
  const [card] = res.body.data;
  assert.equal(card.studentCount, 1);
  assert.equal(card.averageRating, 4);
  assert.equal(card.ratingCount, 1);
  assert.equal(card.totalLectures, 2);
  assert.equal(card.totalDuration, "3m 0s");
  assert.equal(card.studentsEnrolled, undefined);
  assert.deepEqual(Object.keys(card.instructor).sort(), ["_id", "firstName", "image", "lastName"]);
});

test("details: only the first lecture is watchable without enrolling", async () => {
  const course = await createCourse(await createUser("Instructor"));
  const res = await api("post", "/course/getCourseDetails").send({ courseId: course._id });
  const [intro, paid] = res.body.data.courseDetails.courseContent[0].subSection;
  assert.equal(intro.isPreview, true);
  assert.equal(intro.videoUrl, "https://cdn/intro.mp4");
  assert.equal(paid.isPreview, false);
  assert.ok(!JSON.stringify(res.body).includes("paid.mp4"));
  assert.equal(res.body.data.isEnrolled, false);
});

test("lessons: notes and questions are for enrolled students, and so is the helper", async () => {
  const course = await createCourse(await createUser("Instructor"));
  const lectures = await SubSection.find().sort({ title: 1 });
  const [deepDive, intro] = lectures;
  await SubSection.updateOne({ _id: deepDive._id }, { notes: ["The event loop runs callbacks when the stack is empty."], quiz: { question: "secret question" } });
  const page = await api("post", "/course/getCourseDetails").send({ courseId: course._id });
  assert.ok(!/event loop|secret question/.test(JSON.stringify(page.body)));

  const student = await createUser();
  const ask = (lectureId) => api("post", "/course/askLesson").set(student.auth).send({ courseId: course._id, lectureId, question: "When do callbacks run?" });
  assert.equal((await ask(deepDive._id)).status, 403);
  await Course.updateOne({ _id: course._id }, { $addToSet: { studentsEnrolled: student.id } });
  const { body } = await ask(deepDive._id);
  assert.equal(body.data.source, "rules");
  assert.match(body.data.answer, /stack is empty/);
  assert.equal((await ask(course._id)).status, 404);
  assert.ok(intro);
});

test("details: drafts are only visible to their owner", async () => {
  const teacher = await createUser("Instructor");
  const course = await createCourse(teacher, { status: "Draft" });
  assert.equal((await api("post", "/course/getCourseDetails").send({ courseId: course._id })).status, 404);
  assert.equal((await api("post", "/course/getCourseDetails").set(teacher.auth).send({ courseId: course._id })).status, 200);
});

test("player: needs enrollment", async () => {
  const course = await createCourse(await createUser("Instructor"));
  const student = await createUser();
  const open = () => api("post", "/course/getFullCourseDetails").set(student.auth).send({ courseId: course._id });
  assert.equal((await open()).status, 403);
  await enroll(student, course);
  assert.equal((await open()).status, 200);
});

test("progress: is saved once per lecture and shows as a percentage", async () => {
  const course = await createCourse(await createUser("Instructor"));
  const student = await createUser();
  await enroll(student, course);
  const { courseContent } = await Course.findById(course._id).populate("courseContent");
  const [subsectionId] = courseContent[0].subSection;

  for (let i = 0; i < 2; i++) {
    const res = await api("post", "/course/updateCourseProgress").set(student.auth).send({ courseId: course._id, subsectionId });
    assert.equal(res.status, 200);
  }
  const { body } = await api("get", "/profile/getEnrolledCourses").set(student.auth);
  assert.equal(body.data[0].progressPercentage, 50);
  assert.equal(body.data[0].completedLectures, 1);

  assert.equal(body.data[0].completedAt, null);

  await api("post", "/course/updateCourseProgress").set(student.auth).send({ courseId: course._id, subsectionId: courseContent[0].subSection[1] });
  const finished = (await api("get", "/profile/getEnrolledCourses").set(student.auth)).body.data[0];
  assert.equal(finished.progressPercentage, 100);
  assert.ok(finished.completedAt);

  const foreign = await api("post", "/course/updateCourseProgress").set(student.auth).send({ courseId: course._id, subsectionId: course._id });
  assert.equal(foreign.status, 404);
});

test("instructors can only change their own courses", async () => {
  const owner = await createUser("Instructor");
  const other = await createUser("Instructor");
  const course = await createCourse(owner);
  const sectionId = course.courseContent[0];

  assert.equal((await api("delete", "/course/deleteCourse").send({ courseId: course._id })).status, 401);
  assert.equal((await api("delete", "/course/deleteCourse").set(other.auth).send({ courseId: course._id })).status, 403);
  assert.equal((await api("post", "/course/editCourse").set(other.auth).send({ courseId: course._id, price: 1 })).status, 403);
  assert.equal((await api("post", "/course/deleteSection").set(other.auth).send({ courseId: course._id, sectionId })).status, 403);

  // Owning some course must not give access to a section of someone else's.
  const theirs = await createCourse(other);
  assert.equal((await api("post", "/course/deleteSection").set(other.auth).send({ courseId: theirs._id, sectionId })).status, 404);
  assert.ok(await Course.exists({ _id: course._id, courseContent: sectionId }));
});

test("edit: ignores fields an instructor must not set", async () => {
  const owner = await createUser("Instructor");
  const other = await createUser("Instructor");
  const course = await createCourse(owner);
  const res = await api("post", "/course/editCourse").set(owner.auth)
    .send({ courseId: course._id, courseName: "Renamed", instructor: other.id, studentsEnrolled: [other.id] });
  assert.equal(res.status, 200);
  const saved = await Course.findById(course._id);
  assert.equal(saved.courseName, "Renamed");
  assert.equal(String(saved.instructor), owner.id);
  assert.equal(saved.studentsEnrolled.length, 0);
});

test("publish: needs a lecture in every section", async () => {
  const owner = await createUser("Instructor");
  const course = await createCourse(owner, { status: "Draft" });
  const publish = () => api("post", "/course/editCourse").set(owner.auth).send({ courseId: course._id, status: "Published" });
  await api("post", "/course/addSection").set(owner.auth).send({ courseId: course._id, sectionName: "Empty" });
  assert.equal((await publish()).status, 400);
  await Course.updateOne({ _id: course._id }, { $pop: { courseContent: 1 } });
  assert.equal((await publish()).status, 200);
});

test("delete: is refused once students are enrolled", async () => {
  const owner = await createUser("Instructor");
  const course = await createCourse(owner);
  const empty = await createCourse(owner);
  await enroll(await createUser(), course);
  const remove = (target) => api("delete", "/course/deleteCourse").set(owner.auth).send({ courseId: target._id });
  assert.equal((await remove(course)).status, 409);
  assert.equal((await remove(empty)).status, 200);
  assert.equal(await Course.countDocuments(), 1);
});

test("reviews: enrolled students get one each", async () => {
  const course = await createCourse(await createUser("Instructor"));
  const student = await createUser();
  const review = () => api("post", "/course/createRating").set(student.auth).send({ courseId: course._id, rating: 5, review: "Great" });
  assert.equal((await review()).status, 403);
  await enroll(student, course);
  assert.equal((await review()).status, 201);
  assert.equal((await review()).status, 409);
  const { body } = await api("get", "/course/getReviews");
  assert.equal(body.data[0].user.email, undefined);
});

test("instructor dashboard: totals and a six-month trend", async () => {
  const owner = await createUser("Instructor");
  const course = await createCourse(owner);
  await enroll(await createUser(), course);
  await enroll(await createUser(), course);
  const { body } = await api("get", "/profile/instructorDashboard").set(owner.auth);
  assert.equal(body.courses[0].totalStudentsEnrolled, 2);
  assert.equal(body.courses[0].totalAmountGenerated, 1000);
  assert.equal(body.monthly.length, 6);
  assert.equal(body.monthly.at(-1).enrollments, 2);
});

test("errors: bad ids and unknown routes use the standard shape", async () => {
  const bad = await api("post", "/course/getCourseDetails").send({ courseId: "42" });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.success, false);
  assert.equal((await api("get", "/nope")).status, 404);
});
