import { RequestError } from "../services/RequestError";
import { PREVIEW_ACCOUNTS, PREVIEW_CODE, PREVIEW_PASSWORD } from "../services/preview";
import { testToken } from "../slices/authSlice";
import { ACCOUNT_TYPE } from "../utils/constants";
import { readStored, writeStored } from "../utils/storage";
import { GUEST_USERS, signInAs } from "./database";
import { handleDemoRequest } from "./demoApi";

// The accounts of a preview (see services/preview.js). Everything else is answered by demoApi.

const STORAGE_KEY = "preview-accounts";
const ROLES = [ACCOUNT_TYPE.STUDENT, ACCOUNT_TYPE.INSTRUCTOR, ACCOUNT_TYPE.ADMIN];

const firstAccounts = () =>
  PREVIEW_ACCOUNTS.map(({ email }, i) => ({
    email, password: PREVIEW_PASSWORD, user: { ...GUEST_USERS[ROLES[i]], email, ...(ROLES[i] === ACCOUNT_TYPE.STUDENT && { firstName: "Test" }) },
  }));
const allAccounts = () => readStored(STORAGE_KEY, null) ?? firstAccounts();
const find = (accounts, email) => accounts.find((account) => account.email === email?.trim().toLowerCase());

const routes = {
  "POST /auth/sendotp": ({ email }) => {
    if (find(allAccounts(), email)) throw new RequestError("That email already has an account. Try logging in", 409);
    return { message: "We sent a code to your email" };
  },
  "POST /auth/signup": ({ firstName, lastName, email, password, accountType, otp }) => {
    if (otp !== PREVIEW_CODE) throw new RequestError("That code is not correct", 400);
    const user = {
      _id: crypto.randomUUID(), firstName, lastName, email: email.toLowerCase(), accountType, image: null,
      additionalDetails: { about: "", gender: "", dateOfBirth: "", contactNumber: "" },
    };
    writeStored(STORAGE_KEY, [...allAccounts(), { email: user.email, password, user }]);
    return { message: "Account created. You can log in now" };
  },
  "POST /auth/login": ({ email, password }) => {
    const account = find(allAccounts(), email);
    if (account?.password !== password) throw new RequestError("Email or password is incorrect", 401);
    return { token: testToken(account.user.accountType), user: signInAs(account.user) };
  },
  "POST /auth/reset-password-token": () => ({ message: "Sent" }),
  "POST /auth/reset-password": ({ token, password }) => {
    const accounts = allAccounts();
    const account = find(accounts, decodeURIComponent(token));
    if (!account) throw new RequestError("That link has expired. Ask for a new one", 400);
    account.password = password;
    writeStored(STORAGE_KEY, accounts);
    return { message: "Password updated" };
  },
  "POST /auth/changepassword": ({ oldPassword, newPassword }, user) => {
    const accounts = allAccounts();
    const account = accounts.find((other) => other.user._id === user._id);
    if (account.password !== oldPassword) throw new RequestError("Your current password is not correct", 400);
    account.password = newPassword;
    writeStored(STORAGE_KEY, accounts);
    return { message: "Password updated" };
  },
  "DELETE /profile/deleteProfile": (_body, user) => {
    writeStored(STORAGE_KEY, allAccounts().filter((account) => account.user._id !== user._id));
    return { message: "Account deleted" };
  },
  "POST /reach/contact": () => ({ message: "Message sent" }),
};

export async function handlePreviewRequest(method, path, options) {
  const route = routes[`${method} ${path}`];
  if (!route) return handleDemoRequest(method, path, options);
  const user = options.token && (await handleDemoRequest("GET", "/profile/getUserDetails", options)).data;
  return structuredClone({ success: true, ...route(options.body ?? {}, user) });
}
