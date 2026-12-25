const User = require("../models/User");

// New accounts store lowercase emails. Older ones kept whatever was typed, so look for both.
exports.findUserByEmail = (email) => User.findOne({ email: { $in: [email, email.toLowerCase()] } });
