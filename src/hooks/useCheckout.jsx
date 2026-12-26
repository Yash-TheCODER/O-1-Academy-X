import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { forgetCourses } from "../components/course/coursePreview";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import { confirmAfterPayment, confirmPayment, createOrder, openRazorpay } from "../services/checkout";
import { selectIsGuest } from "../slices/authSlice";
import { USES_TEST_DATA } from "../services/preview";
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
  const { pathname } = useLocation();
  const [step, setStep] = useState(null); // null, "login", or in guest mode a sample order
  const attempt = useRef({}); // the key is reused until this set of courses is paid for

  const finish = (courseIds) => {
    attempt.current = {};
    forgetCourses();
    setStep(null);
    courseIds.forEach((id) => dispatch(removeFromCart(id)));
    toast.success(courseIds.length > 1 ? "You're enrolled in all of them" : "You're enrolled");
    navigate("/dashboard/enrolled-courses");
  };

  const [checkout, busy] = useAction(async (courseIds) => {
    if (!user) return setStep("login");
    if (user.accountType !== ACCOUNT_TYPE.STUDENT) throw new Error("Only student accounts can buy courses");

    const cartId = [...courseIds].sort().join();
    if (attempt.current.cartId !== cartId) attempt.current = { cartId, key: crypto.randomUUID() };
    const { enrolled, message: order } = await createOrder(courseIds, attempt.current.key);
    if (enrolled) return finish(courseIds);
    if (isGuest || USES_TEST_DATA) return setStep({ order, courseIds });

    const response = await openRazorpay(order, user);
    if (!response) return undefined; // closed the window: the same order is reused next time
    await confirmAfterPayment(response, courseIds);
    return finish(courseIds);
  });

  const [paySimulated, paying] = useAction(async () => {
    await confirmPayment({ razorpay_order_id: step.order.id, razorpay_payment_id: "simulated", razorpay_signature: "simulated" }, step.courseIds);
    finish(step.courseIds);
  });

  const dialog =
    step === "login" ? (
      <Modal title="Log in to buy this" onClose={() => setStep(null)} width="max-w-md">
        <p>Your courses are saved to your account. After you log in, we bring you back here to pay with Razorpay.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => navigate("/login", { state: { from: pathname } })}>Log in</Button>
          <Button to="/signup" variant="secondary">Create an account</Button>
        </div>
      </Modal>
    ) : step ? (
      <Modal title={isGuest ? "Sample payment" : "Razorpay, test version"} onClose={() => setStep(null)} width="max-w-md">
        {isGuest ? (
          <p>You are in guest mode, so this is only an example and no money moves. To really buy a course, <Link to="/login" className="link">log in</Link> and pay with Razorpay.</p>
        ) : (
          <p>On the live site, the real Razorpay window opens here with UPI, cards and net banking. Here nothing is charged.</p>
        )}
        <p className="mt-5 text-sm">Amount to pay</p>
        <p className="font-mono text-4xl font-bold text-richblack-5">{formatRupees(step.order.amount / 100)}</p>
        <Button onClick={paySimulated} busy={paying} size="lg" className="mt-6 w-full">Pay {formatRupees(step.order.amount / 100)}</Button>
        {!isGuest && <Button variant="ghost" className="mt-2 w-full" onClick={() => { setStep(null); toast.error("The payment failed"); }}>Let the payment fail</Button>}
      </Modal>
    ) : null;

  return { checkout, busy, dialog };
}
