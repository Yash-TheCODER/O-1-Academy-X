const router = require("express").Router();
const {
  createCourse, getAllCourses, getCourseDetails, getFullCourseDetails, editCourse, getInstructorCourses, deleteCourse, askLesson,
} = require("../controllers/Course");
const { showAllCategories, createCategory } = require("../controllers/Category");
const { createSection, updateSection, deleteSection } = require("../controllers/Section");
const { createSubSection, updateSubSection, deleteSubSection } = require("../controllers/SubSection");
const { createRating, getAllRating } = require("../controllers/RatingAndReview");
const { updateCourseProgress } = require("../controllers/CourseProgress");
const { auth, optionalAuth, isInstructor, isStudent, isAdmin } = require("../middlewares/auth");
const { assistantLimiter } = require("../middlewares/rateLimiters");
const { upload } = require("../middlewares/upload");
const { validate, schemas } = require("../middlewares/validate");

// Public
router.get("/getAllCourses", validate(schemas.courseQuery, "query"), getAllCourses);
router.post("/getCourseDetails", optionalAuth, validate(schemas.courseId), getCourseDetails);
router.get("/showAllCategories", showAllCategories);
router.get("/getReviews", getAllRating);

// Students
router.post("/getFullCourseDetails", auth, validate(schemas.courseId), getFullCourseDetails);
router.post("/updateCourseProgress", auth, isStudent, validate(schemas.progress), updateCourseProgress);
router.post("/askLesson", auth, assistantLimiter, validate(schemas.askLesson), askLesson);
router.post("/createRating", auth, isStudent, validate(schemas.rating), createRating);

// Instructors. Each controller also checks that the course belongs to the caller.
router.get("/getInstructorCourses", auth, isInstructor, getInstructorCourses);
router.post("/createCourse", auth, isInstructor, upload, validate(schemas.createCourse), createCourse);
router.post("/editCourse", auth, isInstructor, upload, validate(schemas.editCourse), editCourse);
router.delete("/deleteCourse", auth, isInstructor, validate(schemas.courseId), deleteCourse);
router.post("/addSection", auth, isInstructor, validate(schemas.createSection), createSection);
router.post("/updateSection", auth, isInstructor, validate(schemas.updateSection), updateSection);
router.post("/deleteSection", auth, isInstructor, validate(schemas.deleteSection), deleteSection);
router.post("/addSubSection", auth, isInstructor, upload, validate(schemas.createSubSection), createSubSection);
router.post("/updateSubSection", auth, isInstructor, upload, validate(schemas.updateSubSection), updateSubSection);
router.post("/deleteSubSection", auth, isInstructor, validate(schemas.deleteSubSection), deleteSubSection);

// Admins
router.post("/createCategory", auth, isAdmin, validate(schemas.category), createCategory);

module.exports = router;
