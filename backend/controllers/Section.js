const Course = require("../models/Course");
const Section = require("../models/Section");
const SubSection = require("../models/SubSection");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { loadCourse, requireOwnedCourse } = require("../services/courseService");

const sendCourse = async (res, courseId, message) => {
  const { course } = await loadCourse(courseId);
  res.json({ success: true, message, data: course });
};

const requireSectionInCourse = (course, sectionId) => {
  if (!course.courseContent.some((id) => id.equals(sectionId))) throw new ApiError(404, "We could not find that section");
};

exports.createSection = asyncHandler(async (req, res) => {
  const { sectionName, courseId } = req.body;
  await requireOwnedCourse(courseId, req.user.id);
  const section = await Section.create({ sectionName });
  await Course.updateOne({ _id: courseId }, { $push: { courseContent: section._id } });
  await sendCourse(res, courseId, "Section created");
});

exports.updateSection = asyncHandler(async (req, res) => {
  const { sectionName, sectionId, courseId } = req.body;
  requireSectionInCourse(await requireOwnedCourse(courseId, req.user.id), sectionId);
  await Section.updateOne({ _id: sectionId }, { sectionName });
  await sendCourse(res, courseId, "Section updated");
});

exports.deleteSection = asyncHandler(async (req, res) => {
  const { sectionId, courseId } = req.body;
  requireSectionInCourse(await requireOwnedCourse(courseId, req.user.id), sectionId);
  const section = await Section.findById(sectionId);

  await Course.updateOne({ _id: courseId }, { $pull: { courseContent: sectionId } });
  await SubSection.deleteMany({ _id: { $in: section?.subSection ?? [] } });
  await Section.deleteOne({ _id: sectionId });
  await sendCourse(res, courseId, "Section deleted");
});
