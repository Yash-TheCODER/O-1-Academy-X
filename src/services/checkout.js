import { api, request } from "./apiconnector";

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

export const confirmPayment = (response) => api.post("/payment/verifyPayment", response);

// Opens Razorpay and resolves with its response, or null if the student closes the window.
export async function openRazorpay(order, user) {
  await loadRazorpay();
  return new Promise((resolve, reject) => {
    const razorpay = new window.Razorpay({
      key: import.meta.env.REACT_APP_RAZORPAY_KEY,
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
