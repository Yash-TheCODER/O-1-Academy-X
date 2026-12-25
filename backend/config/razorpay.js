const Razorpay = require("razorpay");
const ApiError = require("../utils/ApiError");

let instance;

// Created on first use, so the API can start (and tests can run) without payment keys.
exports.getRazorpay = () => {
  if (!process.env.RAZORPAY_KEY || !process.env.RAZORPAY_SECRET) {
    throw new ApiError(503, "Payments are not configured on this server");
  }
  instance ??= new Razorpay({ key_id: process.env.RAZORPAY_KEY, key_secret: process.env.RAZORPAY_SECRET });
  return instance;
};
