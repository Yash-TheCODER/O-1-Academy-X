// Adds the sample courses to a database. Safe to run again: courses that exist are skipped.
//   npm run seed                      on your machine: add the courses, with sample people and reviews
//   npm run seed -- --instructor you@example.com
//                                     on a public database: add the courses to your own instructor
//                                     account. No sample people and no made-up reviews
//   npm run seed -- --hide-others     and unpublish every other course (nothing is deleted)
require("dotenv").config();
const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const content = require("../../src/demo/content.json");
const durations = require("../../src/demo/durations.json");
const Category = require("../models/Category");
const Course = require("../models/Course");
const CourseProgress = require("../models/CourseProgress");
const Profile = require("../models/Profile");
const RatingAndReview = require("../models/RatingAndReview");
const Section = require("../models/Section");
const SubSection = require("../models/SubSection");
const User = require("../models/User");

const isLocal = /127\.0\.0\.1|localhost/.test(process.env.MONGODB_URL ?? "") || process.env.SEED_SAMPLE_PEOPLE === "yes"; // or a test server
const PASSWORD = process.env.SEED_PASSWORD || "academy-demo";
const flag = process.argv.indexOf("--instructor");
const ownerEmail = flag > 0 ? process.argv[flag + 1] : undefined;
const DAY = 24 * 60 * 60 * 1000;

const createUser = async ({ firstName, lastName, email, about = "" }, accountType) => {
  const existing = await User.findOne({ email });
  if (existing) return existing;
  const profile = await Profile.create({ about });
  return User.create({
    firstName, lastName, email, accountType, password: await bcrypt.hash(PASSWORD, 10), additionalDetails: profile._id,
    image: `https://api.dicebear.com/5.x/initials/svg?seed=${encodeURIComponent(`${firstName} ${lastName}`)}`,
  });
};

const addCourse = async (item, { category, instructor, reviewers }) => {
  const sections = [];
  for (const section of item.sections) {
    const lectures = await SubSection.create(
      section.lectures.map(({ id, title, description, notes, quiz }) => ({
        title, description, notes, quiz, videoUrl: `/demo/lessons/${id}.mp4`, timeDuration: `${durations[id]}`,
      }))
    );
    sections.push(await Section.create({ sectionName: section.name, subSection: lectures.map(({ _id }) => _id) }));
  }
  const course = await Course.create({
    courseName: item.name, courseDescription: item.description, whatYouWillLearn: item.learn, level: item.level, price: item.price, tag: item.tags,
    instructions: item.requirements, category: category._id, instructor: instructor._id, thumbnail: `/demo/covers/${item.id}.webp`, status: "Published",
    createdAt: new Date(Date.now() - item.daysAgo * DAY), courseContent: sections.map(({ _id }) => _id), studentsEnrolled: reviewers.map(({ _id }) => _id),
  });
  await Category.updateOne({ _id: category._id }, { $addToSet: { courses: course._id } });
  await User.updateOne({ _id: instructor._id }, { $addToSet: { courses: course._id } });

  for (const [i, reviewer] of reviewers.entries()) {
    const { rating, text } = item.reviews[i];
    const user = reviewer._id;
    const progress = await CourseProgress.create({ courseID: course._id, userId: user });
    await User.updateOne({ _id: user }, { $addToSet: { courses: course._id, courseProgress: progress._id } });
    const review = await RatingAndReview.create({ user, course: course._id, rating, review: text });
    await Course.updateOne({ _id: course._id }, { $addToSet: { ratingAndReviews: review._id } });
  }
};

const seed = async () => {
  if (!process.env.MONGODB_URL) throw new Error("Set MONGODB_URL first");
  await mongoose.connect(process.env.MONGODB_URL);

  const byId = async (list, create) => new Map(await Promise.all(list.map(async (item) => [item.id, await create(item)])));
  const categories = await byId(content.categories, async ({ name, description }) => (await Category.findOne({ name })) ?? Category.create({ name, description }));
  // Real people pay on a public site, so it gets a real teacher and only real reviews.
  let owner;
  if (!isLocal) {
    owner = ownerEmail && (await User.findOne({ email: ownerEmail, accountType: "Instructor" }));
    if (!owner) throw new Error("This is a public database. Say who teaches the courses: npm run seed -- --instructor <email of an instructor account>");
  }
  const instructors = isLocal && (await byId(content.instructors, (person) => createUser(person, "Instructor")));
  const students = isLocal && (await byId(content.students, (person) => createUser(person, "Student")));

  let added = 0;
  for (const item of content.courses) {
    if (await Course.exists({ courseName: item.name })) continue;
    const people = isLocal ? { instructor: instructors.get(item.instructor), reviewers: item.reviews.map(({ by }) => students.get(by)) } : { instructor: owner, reviewers: [] };
    await addCourse(item, { category: categories.get(item.category), ...people });
    added += 1;
  }
  console.log(`Added ${added} of ${content.courses.length} courses.`);

  if (process.argv.includes("--hide-others")) {
    const names = content.courses.map(({ name }) => name);
    const { modifiedCount } = await Course.updateMany({ courseName: { $nin: names }, status: "Published" }, { status: "Draft" });
    console.log(`Unpublished ${modifiedCount} other courses. Enrolled students keep their access.`);
  }
  if (added && isLocal) console.log(`Sample accounts: ${content.students[0].email} (student), ${content.instructors[0].email} (instructor). Password for new ones: ${PASSWORD}`);
};

seed()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
