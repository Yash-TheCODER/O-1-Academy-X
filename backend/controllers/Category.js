const Category = require("../models/Category");
const Course = require("../models/Course");
const asyncHandler = require("../utils/asyncHandler");
const cache = require("../utils/cache");

exports.createCategory = asyncHandler(async (req, res) => {
  const category = await Category.create(req.body);
  cache.forget("categories");
  res.status(201).json({ success: true, data: category, message: "Category created" });
});

exports.showAllCategories = asyncHandler(async (req, res) => {
  const categories = await cache.remember("categories", 5 * 60 * 1000, async () => {
    const [all, counts] = await Promise.all([
      Category.find({}, "name description").sort({ name: 1 }).lean(),
      Course.aggregate([{ $match: { status: "Published" } }, { $group: { _id: "$category", count: { $sum: 1 } } }]),
    ]);
    const countById = new Map(counts.map(({ _id, count }) => [String(_id), count]));
    return all.map((category) => ({ ...category, courseCount: countById.get(String(category._id)) || 0 }));
  });
  res.json({ success: true, data: categories });
});
