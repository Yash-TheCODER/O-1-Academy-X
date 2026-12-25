import { ACCOUNT_TYPE } from "../utils/constants";

// The guided checklist. Each task is ticked off by the real action, not by clicking the list.
export const GUEST_TASKS = {
  [ACCOUNT_TYPE.STUDENT]: [
    { id: "open-course", title: "Find a course", hint: "Search or filter the catalog, then open one.", to: "/catalog" },
    { id: "cart", title: "Add a paid course to your cart", hint: "Hash Maps in Practice is a good one.", to: "/courses/hash-maps" },
    { id: "pay", title: "Check out", hint: "The payment is simulated. No card needed.", to: "/cart" },
    { id: "lesson", title: "Finish a lesson", hint: "Two Pointers and Sliding Window has one lesson left.", to: "/view-course/two-pointers" },
    { id: "ask", title: "Ask about a lesson", hint: "The helper answers from the lesson's own text.", to: "/view-course/express-apis" },
    { id: "certificate", title: "Get your certificate", hint: "It unlocks when every lesson is done.", to: "/certificate/two-pointers" },
    { id: "refund", title: "Ask for a refund, or report a problem", hint: "Then look for it in the finance console.", to: "/dashboard/purchase-history" },
  ],
  [ACCOUNT_TYPE.INSTRUCTOR]: [
    { id: "analytics", title: "Read your numbers", hint: "Students per course and new enrollments.", to: "/dashboard/instructor" },
    { id: "create", title: "Create a course", hint: "Use the sample image if you have none at hand.", to: "/dashboard/add-course" },
    { id: "lecture", title: "Add a section and a lecture", hint: "Step two of the course editor." },
    { id: "publish", title: "Publish it", hint: "Step three. It then appears in the catalog." },
    { id: "payout", title: "Request a payout", hint: "Only money past the refund window can go out.", to: "/dashboard/earnings" },
    { id: "as-student", title: "See it as a student", hint: "Switch views and find your course in the catalog.", switchTo: ACCOUNT_TYPE.STUDENT },
  ],
  [ACCOUNT_TYPE.ADMIN]: [
    { id: "books", title: "Check that the books balance", hint: "Total debits must equal total credits.", to: "/dashboard/finance" },
    { id: "journal", title: "Open a journal entry", hint: "See how one sale splits three ways." },
    { id: "reconcile", title: "Run reconciliation", hint: "One payment is missing from our records. Find it." },
    { id: "dispute", title: "Decide a dispute", hint: "Kabir is unhappy with a course. Let the assistant draft a reply." },
    { id: "settle", title: "Settle a payout", hint: "Naina is waiting for hers." },
  ],
};

const REQUEST_TASKS = {
  "POST /payment/verifyPayment": "pay",
  "POST /course/updateCourseProgress": "lesson",
  "GET /profile/instructorDashboard": "analytics",
  "POST /course/createCourse": "create",
  "POST /course/addSubSection": "lecture",
  "POST /payment/refund": "refund",
  "POST /payment/dispute": "refund",
  "POST /course/askLesson": "ask",
  "POST /finance/disputes/settle": "dispute",
  "POST /finance/payouts": "payout",
  "GET /finance/overview": "books",
  "POST /finance/reconcile": "reconcile",
  "POST /finance/payouts/settle": "settle",
};

export const taskForRequest = (method, path, body) => {
  if (path === "/course/editCourse") return body?.get?.("status") === "Published" ? "publish" : undefined;
  return REQUEST_TASKS[`${method} ${path}`];
};
