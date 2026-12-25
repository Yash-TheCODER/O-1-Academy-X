const router = require("express").Router();
const {
  deleteAccount, updateProfile, getAllUserDetails, updateDisplayPicture, getEnrolledCourses, instructorDashboard,
} = require("../controllers/Profile");
const { auth, isInstructor } = require("../middlewares/auth");
const { upload } = require("../middlewares/upload");
const { validate, schemas } = require("../middlewares/validate");

router.use(auth);

router.get("/getUserDetails", getAllUserDetails);
router.get("/getEnrolledCourses", getEnrolledCourses);
router.get("/instructorDashboard", isInstructor, instructorDashboard);
router.put("/updateProfile", validate(schemas.updateProfile), updateProfile);
router.put("/updateDisplayPicture", upload, updateDisplayPicture);
router.delete("/deleteProfile", deleteAccount);

module.exports = router;
