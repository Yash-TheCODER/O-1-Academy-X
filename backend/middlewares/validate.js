const { z } = require("zod");
const ApiError = require("../utils/ApiError");

// Parses req.body or req.query and replaces it with the typed, trimmed result.
// Unknown keys are dropped, so controllers can never save a field the schema does not list.
const validate = (schema, source = "body") => (req, res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
    return next(new ApiError(400, details[0].message, details));
  }
  req[source] = result.data;
  next();
};

const id = z.string().regex(/^[a-f\d]{24}$/i, "That id is not valid");
const text = (label, max) =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max, `${label} is too long`);
const email = z.string({ error: "Email is required" }).trim().toLowerCase().pipe(z.email("Please enter a valid email"));
// Accounts created before emails were normalised may contain capitals, so keep what was typed.
const existingEmail = z.string({ error: "Email is required" }).trim().pipe(z.email("Please enter a valid email"));
const password = z
  .string({ error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters");

// Multipart forms send arrays as JSON strings.
const stringList = (label) =>
  z.preprocess(
    (value) => {
      if (typeof value !== "string") return value;
      try {
        return JSON.parse(value);
      } catch {
        return value;
      }
    },
    z.array(text(label, 200), { error: `${label} must be a list` }).min(1, `Add at least one ${label.toLowerCase()}`).max(30)
  );

const price = z.coerce.number({ error: "Price must be a number" }).min(0, "Price cannot be negative").max(500000);
const status = z.enum(["Draft", "Published"]);

const course = {
  courseName: text("Course title", 120),
  courseDescription: text("Course description", 2000),
  whatYouWillLearn: text("What students will learn", 4000),
  price,
  tag: stringList("Tag"),
  category: id,
  instructions: stringList("Requirement"),
};

const passwordsMatch = (a, b) => [(data) => data[a] === data[b], { message: "Passwords do not match", path: [b] }];

const schemas = {
  login: z.object({ email: existingEmail, password: z.string({ error: "Password is required" }).min(1, "Password is required") }),
  sendOtp: z.object({ email }),
  resetPasswordToken: z.object({ email: existingEmail }),
  // "Admin" is deliberately not accepted: admins are only created directly in the database.
  signup: z
    .object({
      firstName: text("First name", 50),
      lastName: text("Last name", 50),
      email,
      password,
      confirmPassword: z.string({ error: "Please confirm your password" }),
      accountType: z.enum(["Student", "Instructor"], { error: "Choose Student or Instructor" }),
      otp: z.string({ error: "The code is required" }).regex(/^\d{6}$/, "Enter the 6-digit code"),
    })
    .refine(...passwordsMatch("password", "confirmPassword")),
  changePassword: z
    .object({ oldPassword: z.string({ error: "Current password is required" }), newPassword: password, confirmNewPassword: z.string().optional() })
    .refine((d) => d.confirmNewPassword === undefined || d.confirmNewPassword === d.newPassword, { message: "Passwords do not match" }),
  resetPassword: z
    .object({ password, confirmPassword: z.string({ error: "Please confirm your password" }), token: z.string({ error: "Token is required" }).min(1) })
    .refine(...passwordsMatch("password", "confirmPassword")),

  updateProfile: z.object({
    firstName: text("First name", 50),
    lastName: text("Last name", 50),
    dateOfBirth: z.string().max(30).nullish(),
    about: z.string().trim().max(1000).nullish(),
    contactNumber: z.union([z.string().regex(/^\d{0,15}$/, "Please enter a valid phone number"), z.number()]).nullish(),
    gender: z.string().max(30).nullish(),
  }),

  courseQuery: z.object({
    search: z.string().trim().max(100).optional(),
    category: id.optional(),
    price: z.enum(["free", "paid"]).optional(),
    sort: z.enum(["popular", "newest", "rating", "price-low", "price-high"]).catch("popular"),
    page: z.coerce.number().int().min(1).catch(1),
    limit: z.coerce.number().int().min(1).max(50).catch(12),
  }),
  courseId: z.object({ courseId: id }),
  createCourse: z.object(course),
  editCourse: z.object({ ...course, status }).partial().extend({ courseId: id }),
  createSection: z.object({ courseId: id, sectionName: text("Section name", 120) }),
  updateSection: z.object({ courseId: id, sectionId: id, sectionName: text("Section name", 120) }),
  deleteSection: z.object({ courseId: id, sectionId: id }),
  createSubSection: z.object({ sectionId: id, title: text("Lecture title", 150), description: text("Lecture description", 4000) }),
  updateSubSection: z.object({
    sectionId: id,
    subSectionId: id,
    title: text("Lecture title", 150).optional(),
    description: text("Lecture description", 4000).optional(),
  }),
  deleteSubSection: z.object({ sectionId: id, subSectionId: id }),
  progress: z.object({ courseId: id, subsectionId: id }),
  rating: z.object({
    courseId: id,
    rating: z.coerce.number({ error: "Please pick a rating" }).int().min(1, "Please pick a rating").max(5),
    review: text("Review", 1500),
  }),
  category: z.object({ name: text("Name", 80), description: z.string().trim().max(500).optional() }),

  capturePayment: z.object({ courses: z.array(id).min(1, "Your cart is empty").max(30) }),
  verifyPayment: z.object({
    razorpay_order_id: z.string({ error: "Order id is required" }),
    razorpay_payment_id: z.string({ error: "Payment id is required" }),
    razorpay_signature: z.string({ error: "Signature is required" }),
  }),

  refund: z.object({ orderId: id, courseId: id }),
  settlePayout: z
    .object({
      payoutId: id,
      decision: z.enum(["paid", "rejected"]),
      bankReference: z.string().trim().max(60).optional(),
      note: z.string().trim().max(300).optional(),
    })
    .refine((data) => data.decision === "rejected" || data.bankReference, {
      message: "Add the bank reference for this transfer",
      path: ["bankReference"],
    }),
  journalQuery: z.object({ page: z.coerce.number().int().min(1).catch(1) }),

  payment: z
    .object({
      amount: z.number({ error: "The amount is required, in paise" }).int("The amount must be a whole number of paise"),
      method: z.enum(["upi", "card", "netbanking"]).optional(),
      instrument: z.object({ test: z.string().max(40).optional(), label: z.string().trim().max(60).optional() }).optional(),
      customer: z.object({ name: text("Customer name", 100), email }),
      description: z.string().trim().max(200).optional(),
    })
    .refine((data) => data.method || data.instrument?.test, { message: "Choose a payment method", path: ["method"] }),
  paymentQuery: z.object({
    status: z.enum(["created", "sent", "pending", "captured", "failed", "partly_refunded", "refunded"]).optional().catch(undefined),
    method: z.enum(["upi", "card", "netbanking"]).optional().catch(undefined),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).catch(1),
    limit: z.coerce.number().int().min(1).max(100).catch(20),
  }),
  pageQuery: z.object({ page: z.coerce.number().int().min(1).catch(1), limit: z.coerce.number().int().min(1).max(100).catch(20) }),
  paymentRefund: z.object({ amount: z.number().int().positive().optional(), reason: z.string().trim().max(200).optional() }),
  dispute: z.object({ reason: z.string().max(40) }),
  disputeAnswer: z.object({ items: z.array(z.string().max(40)).max(10), summary: z.string().trim().max(3000).optional() }),
  platformSettings: z.object({
    strategy: z.string().max(40).optional(),
    processor: z.object({ id: z.string().max(40), up: z.boolean() }).optional(),
    endpointUp: z.boolean().optional(),
    risk: z
      .object({ enabled: z.array(z.string().max(40)).max(20), reviewAt: z.number().int().min(1).max(100), blockAt: z.number().int().min(1).max(100) })
      .partial()
      .optional(),
  }),
  question: z.object({ question: text("Question", 500) }),

  contact: z.object({
    firstname: text("First name", 50),
    lastname: z.string().trim().max(50).optional(),
    email,
    message: text("Message", 3000),
    phoneNo: z.string().max(20).optional(),
    countrycode: z.string().max(60).optional(),
  }),
};

module.exports = { validate, schemas };
