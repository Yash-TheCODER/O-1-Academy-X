// Fills an empty database with the same sample courses that guest mode uses.
//   npm run seed            add the sample data (stops if there are already courses)
//   npm run seed -- --force add it anyway, next to what is there
// It never deletes or changes existing documents.
require("dotenv").config();
const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const content = require("../../src/demo/content.json");
const Category = require("../models/Category");
const Course = require("../models/Course");
const CourseProgress = require("../models/CourseProgress");
const Profile = require("../models/Profile");
const RatingAndReview = require("../models/RatingAndReview");
const Section = require("../models/Section");
const SubSection = require("../models/SubSection");
const User = require("../models/User");
const durations = require("../../src/demo/durations.json");

const PASSWORD = process.env.SEED_PASSWORD || "academy-demo";
const DAY = 24 * 60 * 60 * 1000;

const createUser = async ({ firstName, lastName, email, about = "" }, accountType) => {
  const existing = await User.findOne({ email });
  if (existing) return existing;
  const profile = await Profile.create({ about });
  return User.create({
    firstName, lastName, email, accountType,
    password: await bcrypt.hash(PASSWORD, 10),
    additionalDetails: profile._id,
    image: `https://api.dicebear.com/5.x/initials/svg?seed=${encodeURIComponent(`${firstName} ${lastName}`)}`,
  });
};

const seed = async () => {
  if (!process.env.MONGODB_URL) throw new Error("Set MONGODB_URL first");
  await mongoose.connect(process.env.MONGODB_URL);
  if ((await Course.estimatedDocumentCount()) > 0 && !process.argv.includes("--force")) {
    throw new Error("This database already has courses. Use `npm run seed -- --force` to add the sample data anyway");
  }

  const byId = async (list, create) => new Map(await Promise.all(list.map(async (item) => [item.id, await create(item)])));
  const categories = await byId(content.categories, async ({ name, description }) =>
    (await Category.findOne({ name })) ?? Category.create({ name, description })
  );
  const instructors = await byId(content.instructors, (person) => createUser(person, "Instructor"));
  const students = await byId(content.students, (person) => createUser(person, "Student"));

  for (const item of content.courses) {
    const instructor = instructors.get(item.instructor);
    const sections = [];
    for (const section of item.sections) {
      const lectures = await SubSection.create(
        section.lectures.map(({ id, title, description }) => ({ title, description, videoUrl: `/demo/lessons/${id}.mp4`, timeDuration: `${durations[id]}` }))
      );
      sections.push(await Section.create({ sectionName: section.name, subSection: lectures.map((lecture) => lecture._id) }));
    }

    const reviewers = item.reviews.map((review) => students.get(review.by));
    const course = await Course.create({
      courseName: item.name, courseDescription: item.description, whatYouWillLearn: item.learn, price: item.price,
      tag: item.tags, instructions: item.requirements, category: categories.get(item.category)._id, instructor: instructor._id,
      thumbnail: `/demo/covers/${item.id}.webp`, status: "Published", createdAt: new Date(Date.now() - item.daysAgo * DAY),
      courseContent: sections.map((section) => section._id), studentsEnrolled: reviewers.map((user) => user._id),
    });
    await Category.updateOne({ _id: course.category }, { $addToSet: { courses: course._id } });
    await User.updateOne({ _id: instructor._id }, { $addToSet: { courses: course._id } });

    for (const [i, review] of item.reviews.entries()) {
      const user = reviewers[i];
      const progress = await CourseProgress.create({ courseID: course._id, userId: user._id });
      await User.updateOne({ _id: user._id }, { $addToSet: { courses: course._id, courseProgress: progress._id } });
      const saved = await RatingAndReview.create({ user: user._id, course: course._id, rating: review.rating, review: review.text });
      await Course.updateOne({ _id: course._id }, { $addToSet: { ratingAndReviews: saved._id } });
    }
  }

  console.log(`Added ${content.courses.length} courses.`);
  console.log(`Log in as ${content.students[0].email} (student) or ${content.instructors[0].email} (instructor), password "${PASSWORD}"`);
};

seed()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
