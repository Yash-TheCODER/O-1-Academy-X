const router = require("express").Router();
const { getEarnings, createPayout, getOverview, getJournal, settlePayout, runReconciliation } = require("../controllers/Finance");
const { auth, isInstructor, isAdmin } = require("../middlewares/auth");
const { validate, schemas } = require("../middlewares/validate");

router.use(auth);

// Instructors: their own money
router.get("/earnings", isInstructor, getEarnings);
router.post("/payouts", isInstructor, createPayout);

// Admins: the platform's books
router.get("/overview", isAdmin, getOverview);
router.get("/journal", isAdmin, validate(schemas.journalQuery, "query"), getJournal);
router.post("/payouts/settle", isAdmin, validate(schemas.settlePayout), settlePayout);
router.post("/reconcile", isAdmin, runReconciliation);

module.exports = router;
