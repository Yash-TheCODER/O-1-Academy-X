const CourseProgress = require("../models/CourseProgress");
const Section = require("../models/Section");
const SubSection = require("../models/SubSection");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { uploadToCloudinary } = require("../utils/imageUploader");
const { requireOwnedSection } = require("../services/courseService");

const uploadVideo = async (file) => {
  const video = await uploadToCloudinary(file, { type: "video" });
  return { videoUrl: video.secure_url, timeDuration: `${video.duration}` };
};

const sendSection = async (res, sectionId, message) =>
  res.json({ success: true, message, data: await Section.findById(sectionId).populate("subSection") });

const requireLectureInSection = async (subSectionId, sectionId) => {
  if (!(await Section.exists({ _id: sectionId, subSection: subSectionId }))) throw new ApiError(404, "We could not find that lecture");
};

exports.createSubSection = asyncHandler(async (req, res) => {
  const { sectionId, title, description } = req.body;
  if (!req.files?.video) throw new ApiError(400, "Add a lecture video");
  await requireOwnedSection(sectionId, req.user.id);

  const lecture = await SubSection.create({ title, description, ...(await uploadVideo(req.files.video)) });
  await Section.updateOne({ _id: sectionId }, { $push: { subSection: lecture._id } });
  await sendSection(res, sectionId, "Lecture added");
});

exports.updateSubSection = asyncHandler(async (req, res) => {
  const { sectionId, subSectionId, ...updates } = req.body;
  await requireOwnedSection(sectionId, req.user.id);
  await requireLectureInSection(subSectionId, sectionId);

  if (req.files?.video) Object.assign(updates, await uploadVideo(req.files.video));
  await SubSection.updateOne({ _id: subSectionId }, updates);
  await sendSection(res, sectionId, "Lecture updated");
});

exports.deleteSubSection = asyncHandler(async (req, res) => {
  const { subSectionId, sectionId } = req.body;
  const course = await requireOwnedSection(sectionId, req.user.id);
  await requireLectureInSection(subSectionId, sectionId);

  await Section.updateOne({ _id: sectionId }, { $pull: { subSection: subSectionId } });
  await SubSection.deleteOne({ _id: subSectionId });
  // Otherwise students who finished this lecture would show more than 100% progress.
  await CourseProgress.updateMany({ courseID: course._id }, { $pull: { completedVideos: subSectionId } });
  await sendSection(res, sectionId, "Lecture deleted");
});
