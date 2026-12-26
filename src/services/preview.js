import { readStored, writeStored } from "../utils/storage";

// The live server runs the version before the one in a preview, so a preview cannot use it.
// Instead it brings a server along, in the browser: courses, log in, checkout and all. It can be
// tried in full before a release, and nothing in it reaches real students or money.
const environment = import.meta.env.REACT_APP_VERCEL_ENV; // set by Vercel while it builds
export const IS_PREVIEW = environment ? environment === "preview" : /-projects\.vercel\.app$/.test(window.location.hostname);

// A copy of the new server with its own database and Razorpay's test keys. When there is one, a
// switch at the top of the page connects to it, to try the real payment window.
export const TEST_SERVER = import.meta.env.REACT_APP_TEST_SERVER ?? "";
export const USES_TEST_DATA = IS_PREVIEW && !(TEST_SERVER && readStored("test-server", false));

// The two have nothing in common, so log out and start over on the home page.
export const connectTestServer = (yes) => {
  for (const key of ["token", "user", "cart"]) writeStored(key, null);
  writeStored("test-server", yes || null);
  window.location.assign("/");
};

export const PREVIEW_CODE = "123456"; // stands in for the code we would email
export const PREVIEW_PASSWORD = "test-1234";
export const PREVIEW_ACCOUNTS = [
  { label: "Student", email: "student@test.com" },
  { label: "Instructor", email: "instructor@test.com" },
  { label: "Finance team", email: "finance@test.com" },
];
