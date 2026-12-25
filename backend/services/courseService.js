const mongoose = require("mongoose");
const Course = require("../models/Course");
const Section = require("../models/Section");
const SubSection = require("../models/SubSection");
const RatingAndReview = require("../models/RatingAndReview");
const User = require("../models/User");
const Category = require("../models/Category");
const ApiError = require("../utils/ApiError");
const { convertSecondsToDuration } = require("../utils/secToDuration");

const SORTS = {
  popular: { studentCount: -1, _id: -1 },
  newest: { createdAt: -1, _id: -1 },
  rating: { averageRating: -1, ratingCount: -1, _id: -1 },
  "price-low": { price: 1, _id: -1 },
  "price-high": { price: -1, _id: -1 },
};

const ratingStages = [
  {
    $lookup: {
      from: RatingAndReview.collection.name,
      localField: "_id",
      foreignField: "course",
      pipeline: [{ $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } }],
      as: "ratingStats",
    },
  },
  {
    $addFields: {
      averageRating: { $round: [{ $ifNull: [{ $first: "$ratingStats.average" }, 0] }, 1] },
      ratingCount: { $ifNull: [{ $first: "$ratingStats.count" }, 0] },
    },
  },
];

const lectureStages = [
  {
    $lookup: {
      from: Section.collection.name,
      localField: "courseContent",
      foreignField: "_id",
      pipeline: [
        {
          $lookup: {
            from: SubSection.collection.name,
            localField: "subSection",
            foreignField: "_id",
            pipeline: [{ $project: { seconds: { $convert: { input: "$timeDuration", to: "double", onError: 0, onNull: 0 } } } }],
            as: "lectures",
          },
        },
        { $project: { count: { $size: "$lectures" }, seconds: { $sum: "$lectures.seconds" } } },
      ],
      as: "sectionStats",
    },
  },
  { $addFields: { totalLectures: { $sum: "$sectionStats.count" }, totalSeconds: { $sum: "$sectionStats.seconds" } } },
];

const cardStages = [
  {
    $lookup: {
      from: User.collection.name,
      localField: "instructor",
      foreignField: "_id",
      pipeline: [{ $project: { firstName: 1, lastName: 1, image: 1 } }],
      as: "instructor",
    },
  },
  {
    $lookup: {
      from: Category.collection.name,
      localField: "category",
      foreignField: "_id",
      pipeline: [{ $project: { name: 1 } }],
      as: "category",
    },
  },
  { $addFields: { instructor: { $first: "$instructor" }, category: { $first: "$category" } } },
  {
    $project: {
      courseName: 1, courseDescription: 1, price: 1, thumbnail: 1, tag: 1, status: 1, createdAt: 1,
      instructor: 1, category: 1, studentCount: 1, averageRating: 1, ratingCount: 1, totalLectures: 1, totalSeconds: 1,
    },
  },
];

// Returns course cards with counts and averages worked out in the database, so the
// response size does not grow with the number of students or reviews a course has.
exports.listCourses = async (match, { sort = "newest", page = 1, limit } = {}) => {
  const paginate = limit ? [{ $skip: (page - 1) * limit }, { $limit: limit }] : [];
  const sortStage = { $sort: SORTS[sort] };
  // Ratings are only joined before paging when we are sorting by them.
  const ordered = sort === "rating" ? [...ratingStages, sortStage, ...paginate] : [sortStage, ...paginate, ...ratingStages];

  const [courses, total] = await Promise.all([
    Course.aggregate([
      { $match: match },
      { $addFields: { studentCount: { $size: { $ifNull: ["$studentsEnrolled", []] } } } },
      ...ordered,
      ...lectureStages,
      ...cardStages,
    ]),
    limit ? Course.countDocuments(match) : null,
  ]);

  return {
    courses: courses.map(({ totalSeconds, ...course }) => ({ ...course, totalDuration: convertSecondsToDuration(totalSeconds) })),
    total: total ?? courses.length,
  };
};

exports.buildCourseFilter = ({ search, category, price }) => {
  const match = { status: "Published" };
  if (category) match.category = new mongoose.Types.ObjectId(category);
  if (price) match.price = price === "free" ? 0 : { $gt: 0 };
  if (search) {
    const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    match.$or = [{ courseName: pattern }, { tag: pattern }, { courseDescription: pattern }];
  }
  return match;
};

// Loads one course with everything the details page, player and editor need.
exports.loadCourse = async (courseId) => {
  const course = await Course.findById(courseId)
    .populate({ path: "instructor", select: "firstName lastName image additionalDetails", populate: { path: "additionalDetails", select: "about" } })
    .populate("category", "name description")
    .populate({ path: "ratingAndReviews", options: { sort: { _id: -1 } }, populate: { path: "user", select: "firstName lastName image" } })
    .populate({ path: "courseContent", populate: { path: "subSection" } })
    .lean();
  if (!course) throw new ApiError(404, "We could not find that course");

  const lectures = course.courseContent.flatMap((section) => section.subSection);
  const seconds = lectures.reduce((sum, lecture) => sum + (parseFloat(lecture.timeDuration) || 0), 0);
  const ratings = course.ratingAndReviews;
  const { studentsEnrolled = [], ...rest } = course;

  return {
    course: {
      ...rest,
      studentCount: studentsEnrolled.length,
      ratingCount: ratings.length,
      averageRating: ratings.length ? Math.round((ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length) * 10) / 10 : 0,
      totalLectures: lectures.length,
    },
    totalDuration: convertSecondsToDuration(seconds),
    isEnrolled: (userId) => studentsEnrolled.some((id) => id.equals(userId)),
    isOwner: (userId) => Boolean(userId) && String(course.instructor?._id) === String(userId),
  };
};

// The first lecture of every course is a free preview. The content of all others is removed.
exports.lockLectures = (course) => {
  let previewGiven = false;
  return {
    ...course,
    courseContent: course.courseContent.map((section) => ({
      ...section,
      subSection: section.subSection.map(({ videoUrl, notes, quiz, lab, ...lecture }) => {
        const isPreview = !previewGiven;
        previewGiven = true;
        return { ...lecture, isPreview, ...(isPreview && { videoUrl, notes, quiz, lab }) };
      }),
    })),
  };
};

// Every instructor write goes through one of these, so nobody can edit another instructor's course.
exports.requireOwnedCourse = async (courseId, userId) => {
  const course = await Course.findById(courseId);
  if (!course) throw new ApiError(404, "We could not find that course");
  if (!course.instructor.equals(userId)) throw new ApiError(403, "You can only change your own courses");
  return course;
};

exports.requireOwnedSection = async (sectionId, userId) => {
  const course = await Course.findOne({ courseContent: sectionId }, "instructor");
  if (!course) throw new ApiError(404, "We could not find that section");
  if (!course.instructor.equals(userId)) throw new ApiError(403, "You can only change your own courses");
  return course;
};
