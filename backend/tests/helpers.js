process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret";
process.env.RAZORPAY_KEY = "rzp_test_key";
process.env.RAZORPAY_SECRET = "rzp_test_secret";
process.env.RAZORPAY_WEBHOOK_SECRET = "webhook_secret";

const crypto = require("crypto");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const request = require("supertest");
const createApp = require("../app");
const cache = require("../utils/cache");
const Category = require("../models/Category");
const Course = require("../models/Course");
const Profile = require("../models/Profile");
const Section = require("../models/Section");
const SubSection = require("../models/SubSection");
const User = require("../models/User");
const { getRazorpay } = require("../config/razorpay");

const app = createApp();
const PASSWORD = "correct-horse";

const connect = async (name) => {
  const base = process.env.MONGODB_TEST_URL || "mongodb://127.0.0.1:27017";
  await mongoose.connect(base, { dbName: `academy_test_${name}_${process.pid}`, serverSelectionTimeoutMS: 5000 });
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
};
const disconnect = async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
};
const reset = async () => {
  cache.clear();
  await Promise.all(Object.values(mongoose.models).map((model) => model.collection.deleteMany({})));
};

let counter = 0;
const createUser = async (accountType = "Student", extra = {}) => {
  counter += 1;
  const profile = await Profile.create({ about: "About me" });
  const user = await User.create({
    firstName: "Test",
    lastName: accountType,
    email: `user${counter}@example.com`,
    password: await bcrypt.hash(PASSWORD, 4),
    accountType,
    additionalDetails: profile._id,
    image: "avatar.png",
    ...extra,
  });
  const token = jwt.sign({ id: user._id, email: user.email, accountType }, process.env.JWT_SECRET);
  return { user, id: String(user._id), auth: { Authorization: `Bearer ${token}` } };
};

// A published course with one section of two lectures.
const createCourse = async (instructor, extra = {}) => {
  const category = extra.category ? { _id: extra.category } : await Category.create({ name: "Web", description: "Web things" });
  const lectures = await SubSection.create([
    { title: "Intro", description: "One", timeDuration: "60.5", videoUrl: "https://cdn/intro.mp4" },
    { title: "Deep dive", description: "Two", timeDuration: "120", videoUrl: "https://cdn/paid.mp4" },
  ]);
  const section = await Section.create({ sectionName: "Start", subSection: lectures.map((l) => l._id) });
  return Course.create({
    courseName: "Node basics",
    courseDescription: "Learn Node",
    instructor: instructor.id,
    whatYouWillLearn: "Things",
    price: 500,
    tag: ["node"],
    instructions: ["None"],
    category: category._id,
    status: "Published",
    courseContent: [section._id],
    ...extra,
  });
};

const api = (method, path) => request(app)[method](`/api/v1${path}`);

// Replaces the Razorpay network calls. Returns the id the next order will get.
const stubRazorpay = (charges = {}) => {
  const id = `order_${crypto.randomBytes(6).toString("hex")}`;
  getRazorpay().orders.create = async ({ amount, currency }) => ({ id, amount, currency });
  getRazorpay().payments.fetch = async (paymentId) => ({ id: paymentId, ...charges });
  return id;
};
// Replaces the refund calls with a fake gateway that remembers what it refunded.
const stubRefunds = () => {
  const gateway = { refunds: [], failNext: null };
  const { payments } = getRazorpay();
  payments.fetchMultipleRefund = async () => ({ items: gateway.refunds });
  payments.refund = async (paymentId, { amount, notes }) => {
    const mode = gateway.failNext;
    gateway.failNext = null;
    if (mode === "before") throw new Error("gateway is down");
    const refund = { id: `rfnd_${gateway.refunds.length + 1}`, amount, notes };
    gateway.refunds.push(refund);
    if (mode === "after") throw new Error("the connection dropped after the refund was made");
    return refund;
  };
  return gateway;
};
const signPayment = (orderId, paymentId) =>
  crypto.createHmac("sha256", process.env.RAZORPAY_SECRET).update(`${orderId}|${paymentId}`).digest("hex");

module.exports = { app, api, request, connect, disconnect, reset, createUser, createCourse, stubRazorpay, stubRefunds, signPayment, PASSWORD };
