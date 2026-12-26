import { api, request } from "./apiconnector";
import { listEnrolledCourses } from "./courses";

// Buying courses with Razorpay, and what can be done about it afterwards.

const RAZORPAY_SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";
let razorpayLoading;

const loadRazorpay = () => {
  razorpayLoading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT;
    script.onload = resolve;
    script.onerror = () => {
      razorpayLoading = undefined; // allow another try
      reject(new Error("The payment window could not be loaded. Check your connection or ad blocker"));
    };
    document.body.append(script);
  });
  return razorpayLoading;
};

// Creates the order. The key belongs to one checkout, so sending it again returns the same order.
export const createOrder = (courseIds, idempotencyKey) =>
  request("POST", "/payment/capturePayment", { body: { courses: courseIds }, headers: { "Idempotency-Key": idempotencyKey } });

// The server enrolls the student in what its own order says. Only its first version, which knows
// no orders, still needs to be told the courses.
export const confirmPayment = (response, courses) => api.post("/payment/verifyPayment", { ...response, courses });

// The money is paid at this point, so one failed answer is not the last word. The course may have
// arrived all the same: the answer got lost, or Razorpay told the server first.
export const confirmAfterPayment = async (response, courses) => {
  try {
    await confirmPayment(response, courses);
  } catch {
    const { data } = await listEnrolledCourses().catch(() => ({ data: [] }));
    if (!courses.every((id) => data.some(({ _id }) => _id === id))) {
      throw new Error("Your payment went through, but the course is not here yet. Look in My courses in a few minutes, and do not pay again");
    }
  }
};

// Opens Razorpay and resolves with its response, or null if the student closes the window.
export async function openRazorpay(order, user) {
  await loadRazorpay();
  return new Promise((resolve, reject) => {
    const razorpay = new window.Razorpay({
      key: order.key ?? import.meta.env.REACT_APP_RAZORPAY_KEY,
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      name: "O(1) Academy X",
      prefill: { name: `${user.firstName} ${user.lastName}`, email: user.email },
      theme: { color: "#161D29" },
      handler: resolve,
      modal: { ondismiss: () => resolve(null) },
    });
    razorpay.on("payment.failed", ({ error }) => reject(new Error(error.description || "The payment failed")));
    razorpay.open();
  });
}

export const listPurchases = () => api.get("/payment/history");
export const refundCourse = (orderId, courseId) => api.post("/payment/refund", { orderId, courseId });
export const reportProblem = (orderId, courseId, { reason, message }) => api.post("/payment/dispute", { orderId, courseId, reason, message });
