const Course = require("../models/Course");
const Category = require("../models/Category");
const Section = require("../models/Section");
const SubSection = require("../models/SubSection");
const User = require("../models/User");
const CourseProgress = require("../models/CourseProgress");
const mongoose = require("mongoose");
const assistant = require("../services/assistantService");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const cache = require("../utils/cache");
const { uploadToCloudinary } = require("../utils/imageUploader");
const { listCourses, buildCourseFilter, loadCourse, lockLectures, requireOwnedCourse } = require("../services/courseService");

// Course counts are part of the cached categories, and course names of the cached reviews.
const forgetPublicData = () => {
  cache.forget("categories");
  cache.forget("reviews");
};

const requireCategory = async (id) => {
  if (!(await Category.exists({ _id: id }))) throw new ApiError(400, "Pick a valid category");
};

exports.createCourse = asyncHandler(async (req, res) => {
  const thumbnail = req.files?.thumbnailImage;
  if (!thumbnail) throw new ApiError(400, "Add a thumbnail image");
  await requireCategory(req.body.category);

  const image = await uploadToCloudinary(thumbnail, { type: "image" });
  const course = await Course.create({ ...req.body, status: "Draft", instructor: req.user.id, thumbnail: image.secure_url });

  await User.updateOne({ _id: req.user.id }, { $addToSet: { courses: course._id } });
  await Category.updateOne({ _id: course.category }, { $addToSet: { courses: course._id } });
  forgetPublicData();

  res.status(201).json({ success: true, data: course, message: "Course created" });
});

exports.editCourse = asyncHandler(async (req, res) => {
  const { courseId, ...updates } = req.body;
  const course = await requireOwnedCourse(courseId, req.user.id);

  if (updates.status === "Published" && course.status !== "Published") {
    const empty = await Section.exists({ _id: { $in: course.courseContent }, subSection: { $size: 0 } });
    if (!course.courseContent.length || empty) throw new ApiError(400, "Add at least one lecture to every section before you publish");
  }
  if (updates.category && String(course.category) !== updates.category) {
    await requireCategory(updates.category);
    await Category.updateOne({ _id: course.category }, { $pull: { courses: course._id } });
    await Category.updateOne({ _id: updates.category }, { $addToSet: { courses: course._id } });
  }
  if (req.files?.thumbnailImage) {
    updates.thumbnail = (await uploadToCloudinary(req.files.thumbnailImage, { type: "image" })).secure_url;
  }

  // req.body only holds fields listed in the editCourse schema, so this cannot touch the owner or enrollments.
  course.set(updates);
  await course.save();
  forgetPublicData();

  const { course: updated } = await loadCourse(courseId);
  res.json({ success: true, message: "Course updated", data: updated });
});

exports.getAllCourses = asyncHandler(async (req, res) => {
  const { page, limit, sort, ...filters } = req.query;
  const { courses, total } = await listCourses(buildCourseFilter(filters), { sort, page, limit });
  res.json({ success: true, data: courses, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
});

exports.getCourseDetails = asyncHandler(async (req, res) => {
  const { course, totalDuration, isEnrolled, isOwner } = await loadCourse(req.body.courseId);
  const userId = req.user?.id;
  if (course.status !== "Published" && !isOwner(userId)) throw new ApiError(404, "We could not find that course");

  res.json({
    success: true,
    data: { courseDetails: lockLectures(course), totalDuration, isEnrolled: isEnrolled(userId), isOwner: isOwner(userId) },
  });
});

exports.getFullCourseDetails = asyncHandler(async (req, res) => {
  const { courseId } = req.body;
  const { course, totalDuration, isEnrolled, isOwner } = await loadCourse(courseId);
  if (!isEnrolled(req.user.id) && !isOwner(req.user.id)) throw new ApiError(403, "Enroll in this course to watch it");

  const progress = await CourseProgress.findOne({ courseID: courseId, userId: req.user.id }).lean();
  res.json({ success: true, data: { courseDetails: course, totalDuration, completedVideos: progress?.completedVideos ?? [] } });
});

exports.getInstructorCourses = asyncHandler(async (req, res) => {
  const { courses } = await listCourses({ instructor: new mongoose.Types.ObjectId(req.user.id) });
  res.json({ success: true, data: courses });
});

exports.deleteCourse = asyncHandler(async (req, res) => {
  const course = await requireOwnedCourse(req.body.courseId, req.user.id);
  // People may have paid for this course. Unpublishing hides it from new students and keeps access for them.
  if (course.studentsEnrolled.length) throw new ApiError(409, "Students are enrolled in this course. Unpublish it instead");
  const sections = await Section.find({ _id: { $in: course.courseContent } }, "subSection").lean();

  await SubSection.deleteMany({ _id: { $in: sections.flatMap((section) => section.subSection) } });
  await Section.deleteMany({ _id: { $in: course.courseContent } });
  await Category.updateOne({ _id: course.category }, { $pull: { courses: course._id } });
  await User.updateOne({ _id: req.user.id }, { $pull: { courses: course._id } });
  await course.deleteOne();
  forgetPublicData();

  res.json({ success: true, message: "Course deleted" });
});

// Answers a question about one lesson, from that lesson only.
exports.askLesson = asyncHandler(async (req, res) => {
  const { courseId, lectureId, question } = req.body;
  const { course, isEnrolled, isOwner } = await loadCourse(courseId);
  if (!isEnrolled(req.user.id) && !isOwner(req.user.id)) throw new ApiError(403, "Enroll in this course to ask about it");
  const lecture = course.courseContent.flatMap((section) => section.subSection).find(({ _id }) => _id.equals(lectureId));
  if (!lecture) throw new ApiError(404, "We could not find that lesson");
  res.json({ success: true, data: await assistant.askLesson(question, lecture) });
});
