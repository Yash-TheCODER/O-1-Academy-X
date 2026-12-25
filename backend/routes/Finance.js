const router = require("express").Router();
const { getEarnings, createPayout, getOverview, getJournal, settlePayout, runReconciliation, getDisputes, draftDisputeReply, settleDispute } = require("../controllers/Finance");
const { auth, isInstructor, isAdmin } = require("../middlewares/auth");
const { assistantLimiter } = require("../middlewares/rateLimiters");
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
router.get("/disputes", isAdmin, getDisputes);
router.post("/disputes/draft", isAdmin, assistantLimiter, validate(schemas.disputeId), draftDisputeReply);
router.post("/disputes/settle", isAdmin, validate(schemas.settleDispute), settleDispute);

module.exports = router;
