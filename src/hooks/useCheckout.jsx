import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import { confirmPayment, createOrder, openRazorpay } from "../services/checkout";
import { enterGuestMode } from "../services/session";
import { selectIsGuest } from "../slices/authSlice";
import { removeFromCart } from "../slices/cartSlice";
import { ACCOUNT_TYPE } from "../utils/constants";
import { formatRupees } from "../utils/format";
import { useAction } from "./useAction";

// Buys one or more courses. Render `dialog` somewhere on the page that calls `checkout`.
export function useCheckout() {
  const { user } = useSelector((state) => state.profile);
  const isGuest = useSelector(selectIsGuest);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [step, setStep] = useState(null); // a simulated order that waits to be paid
  const attempt = useRef({}); // the key is reused until this set of courses is paid for

  const finish = (courseIds) => {
    attempt.current = {};
    setStep(null);
    courseIds.forEach((id) => dispatch(removeFromCart(id)));
    toast.success(courseIds.length > 1 ? "You're enrolled in all of them" : "You're enrolled");
    navigate("/dashboard/enrolled-courses");
  };

  const [checkout, busy] = useAction(async (courseIds) => {
    // Buying should not need a form first. A visitor goes on as a guest, with sample money.
    const asGuest = isGuest || !user;
    if (!user) await dispatch(enterGuestMode(ACCOUNT_TYPE.STUDENT, { keepCart: true }));
    else if (user.accountType !== ACCOUNT_TYPE.STUDENT) throw new Error("Only student accounts can buy courses");

    const cartId = [...courseIds].sort().join();
    if (attempt.current.cartId !== cartId) attempt.current = { cartId, key: crypto.randomUUID() };
    let result;
    try {
      result = await createOrder(courseIds, attempt.current.key);
    } catch (error) {
      if (error.status === 409 && !user && courseIds.length === 1) return navigate(`/view-course/${courseIds[0]}`); // the guest already has it
      throw error;
    }
    const { enrolled, message: order } = result;
    if (enrolled) return finish(courseIds);
    if (asGuest) return setStep({ order, courseIds });

    const response = await openRazorpay(order, user);
    if (!response) return undefined; // closed the window: the same order is reused next time
    await confirmPayment(response);
    return finish(courseIds);
  });

  const [paySimulated, paying] = useAction(async () => {
    await confirmPayment({ razorpay_order_id: step.order.id, razorpay_payment_id: "simulated", razorpay_signature: "simulated" });
    finish(step.courseIds);
  });

  const dialog = step && (
    <Modal title="Simulated payment" onClose={() => setStep(null)} width="max-w-md">
      <p>You are in guest mode. This stands in for the Razorpay window: no card is needed and no money moves.</p>
      <p className="mt-5 text-sm">Amount to pay</p>
      <p className="font-mono text-4xl font-bold text-ink">{formatRupees(step.order.amount / 100)}</p>
      <Button onClick={paySimulated} busy={paying} size="lg" className="mt-6 w-full">Pay {formatRupees(step.order.amount / 100)}</Button>
      <p className="mt-4 text-center text-sm"><Link to="/login" className="link">Log in</Link> to buy it with an account.</p>
    </Modal>
  );

  return { checkout, busy, dialog };
}
