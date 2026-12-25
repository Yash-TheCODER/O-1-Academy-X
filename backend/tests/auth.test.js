const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { api, connect, disconnect, reset, createUser, PASSWORD } = require("./helpers");
const OTP = require("../models/OTP");
const User = require("../models/User");
const crypto = require("crypto");

before(() => connect("auth"));
after(disconnect);
beforeEach(reset);

const signup = { firstName: "Asha", lastName: "Verma", email: "asha@example.com", password: PASSWORD, confirmPassword: PASSWORD, accountType: "Student" };

test("sign up: the code is emailed, never returned, and works once", async () => {
  const sent = await api("post", "/auth/sendotp").send({ email: signup.email });
  assert.equal(sent.status, 200);
  const { otp } = await OTP.findOne({ email: signup.email });
  assert.ok(!JSON.stringify(sent.body).includes(otp), "response must not contain the code");

  const wrong = await api("post", "/auth/signup").send({ ...signup, otp: otp === "000000" ? "111111" : "000000" });
  assert.equal(wrong.status, 400);

  const created = await api("post", "/auth/signup").send({ ...signup, otp });
  assert.equal(created.status, 201);
  assert.equal(await OTP.countDocuments({ email: signup.email }), 0);
});

test("sign up: nobody can register as an admin", async () => {
  await OTP.create({ email: signup.email, otp: "123456" });
  const res = await api("post", "/auth/signup").send({ ...signup, accountType: "Admin", otp: "123456" });
  assert.equal(res.status, 400);
  assert.equal(await User.countDocuments(), 0);
});

test("log in: returns a token and never the password hash", async () => {
  const { user } = await createUser();
  const res = await api("post", "/auth/login").send({ email: user.email, password: PASSWORD });
  assert.equal(res.status, 200);
  assert.ok(res.body.token);
  assert.equal(res.body.user.password, undefined);

  const me = await api("get", "/profile/getUserDetails").set("Authorization", `Bearer ${res.body.token}`);
  assert.equal(me.body.data.email, user.email);
  assert.equal(me.body.data.password, undefined);
});

test("log in: an unknown email and a wrong password look the same", async () => {
  const { user } = await createUser();
  const wrong = await api("post", "/auth/login").send({ email: user.email, password: "nope" });
  const unknown = await api("post", "/auth/login").send({ email: "nobody@example.com", password: "nope" });
  assert.equal(wrong.status, 401);
  assert.deepEqual(unknown.body, wrong.body);
});

test("log in: accounts saved with capital letters still work", async () => {
  await createUser("Student", { email: "Old.User@Example.com" });
  const res = await api("post", "/auth/login").send({ email: "Old.User@Example.com", password: PASSWORD });
  assert.equal(res.status, 200);
});

test("reset password: the link works once", async () => {
  const { user } = await createUser();
  const token = "raw-token";
  await User.updateOne(
    { _id: user._id },
    { token: crypto.createHash("sha256").update(token).digest("hex"), resetPasswordExpires: new Date(Date.now() + 1000 * 60) }
  );
  const body = { token, password: "new-password", confirmPassword: "new-password" };
  assert.equal((await api("post", "/auth/reset-password").send(body)).status, 200);
  assert.equal((await api("post", "/auth/reset-password").send(body)).status, 400);
  assert.equal((await api("post", "/auth/login").send({ email: user.email, password: "new-password" })).status, 200);
});

test("reset password: does not reveal whether an email has an account", async () => {
  const { user } = await createUser();
  const known = await api("post", "/auth/reset-password-token").send({ email: user.email });
  const unknown = await api("post", "/auth/reset-password-token").send({ email: "nobody@example.com" });
  assert.deepEqual(known.body, unknown.body);
});

test("private routes reject missing and broken tokens", async () => {
  assert.equal((await api("get", "/profile/getUserDetails")).status, 401);
  assert.equal((await api("get", "/profile/getUserDetails").set("Authorization", "Bearer nonsense")).status, 401);
});
