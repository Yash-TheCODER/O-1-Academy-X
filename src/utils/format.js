const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

const exactRupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });

export const formatPrice = (price) => (price > 0 ? rupees.format(price) : "Free");
export const formatRupees = (amount) => rupees.format(amount || 0);

// For anything with a ledger behind it. Rounded amounts would not add up on screen.
export const formatPaise = (paise) => exactRupees.format(paise / 100);

export const formatDate = (date) =>
  date ? new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "";

export const plural = (count, word) => `${count.toLocaleString("en-IN")} ${word}${count === 1 ? "" : "s"}`;

export const slugify = (name) => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const fullName = (person) => (person ? `${person.firstName} ${person.lastName ?? ""}`.trim() : "Former user");
