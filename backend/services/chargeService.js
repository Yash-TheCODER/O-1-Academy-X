const Order = require("../models/Order");
const { getRazorpay } = require("../config/razorpay");
const { recordCharge } = require("./ledgerService");

// Razorpay's `fee` already includes the tax on it. Both are in paise.
const saveCharges = async (order, { fee, tax = 0 }) => {
  if (!fee) return;
  Object.assign(order, { gatewayFee: fee - tax, gatewayTax: tax });
  await Order.updateOne({ _id: order._id }, { gatewayFee: order.gatewayFee, gatewayTax: order.gatewayTax });
  await recordCharge(order);
};

// A student should never wait or fail because of our own bookkeeping. If this does not work
// now, reconciliation asks again.
const fetchCharges = async (order, paymentId = order.razorpayPaymentId) => {
  if (!order.amount || order.gatewayFee) return;
  try {
    await saveCharges(order, await getRazorpay().payments.fetch(paymentId));
  } catch (error) {
    console.error("Could not read the gateway's fee", order.id, error.error?.description || error.message);
  }
};

module.exports = { saveCharges, fetchCharges };
