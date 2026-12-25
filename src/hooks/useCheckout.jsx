import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import SandboxCheckout from "../components/course/SandboxCheckout";
import { confirmPayment, createOrder, openRazorpay } from "../services/checkout";
import { selectIsSandbox, selectUser } from "../slices/authSlice";
import { removeFromCart } from "../slices/cartSlice";
import { ACCOUNT_TYPE } from "../utils/constants";
import { useAction } from "./useAction";

// Buys one or more courses. Render `dialog` somewhere on the page that calls `checkout`.
export function useCheckout() {
  const user = useSelector(selectUser);
  const isSandbox = useSelector(selectIsSandbox);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [pending, setPending] = useState(null); // a sandbox order waiting to be paid
  const attempt = useRef({}); // the key is reused until this set of courses is paid for

  const finish = (courseIds) => {
    attempt.current = {};
    setPending(null);
    courseIds.forEach((id) => dispatch(removeFromCart(id)));
    toast.success(courseIds.length > 1 ? "You're enrolled in all of them" : "You're enrolled");
    navigate("/dashboard/enrolled-courses");
  };

  const [checkout, busy] = useAction(async (courseIds) => {
    if (user.accountType !== ACCOUNT_TYPE.STUDENT) throw new Error("Only student accounts can buy courses");
    const cartId = [...courseIds].sort().join();
    if (attempt.current.cartId !== cartId) attempt.current = { cartId, key: crypto.randomUUID() };

    const { enrolled, message: order } = await createOrder(courseIds, attempt.current.key);
    if (enrolled) return finish(courseIds);
    if (isSandbox) return setPending({ order, courseIds });

    const response = await openRazorpay(order, user);
    if (!response) return undefined; // closed the window: the same order is reused next time
    await confirmPayment(response);
    return finish(courseIds);
  });

  const dialog = pending && <SandboxCheckout {...pending} onPaid={() => finish(pending.courseIds)} onClose={() => setPending(null)} />;
  return { checkout, busy, dialog };
}
