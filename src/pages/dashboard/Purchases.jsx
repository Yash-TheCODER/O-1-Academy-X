import { useState } from "react";
import Button from "../../components/ui/Button";
import { forgetCourses } from "../../components/course/coursePreview";
import ReportProblem from "../../components/finance/ReportProblem";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import PageHeading from "../../components/ui/PageHeading";
import { EmptyState, RequestState } from "../../components/ui/States";
import { useAction } from "../../hooks/useAction";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useRequest } from "../../hooks/useRequest";
import { api } from "../../services/apiconnector";
import { formatDate, formatPaise } from "../../utils/format";
import { imageUrl } from "../../utils/media";
import toast from "react-hot-toast";

const REFUND_DAYS = 30;
const canRefund = (order, item) => item.price > 0 && !item.refundedAt && Date.now() - new Date(order.paidAt) < REFUND_DAYS * 24 * 60 * 60 * 1000;

export default function Purchases() {
  usePageTitle("Purchases");
  const request = useRequest(() => api.get("/payment/history"));
  const [refunding, setRefunding] = useState(null);
  const [reporting, setReporting] = useState(null);
  const [refund, busy] = useAction(async () => {
    const { message } = await api.post("/payment/refund", { orderId: refunding.order._id, courseId: refunding.item.course._id });
    toast.success(message);
    forgetCourses();
    setRefunding(null);
    request.reload();
  });

  return (
    <>
      <PageHeading title="Purchases" />
      <RequestState request={request}>
        {({ data }) =>
          data.length === 0 ? (
            <EmptyState title="Nothing bought yet" action={<Button to="/catalog">Browse courses</Button>}>Receipts and refunds will show up here.</EmptyState>
          ) : (
            <ul className="grid gap-5">
              {data.map((order) => (
                <li key={order._id} className="panel">
                  <div className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-richblack-700 px-5 py-3 text-sm">
                    <span>{formatDate(order.paidAt)}</span>
                    {order.razorpayPaymentId && <span className="font-mono text-richblack-200">{order.razorpayPaymentId}</span>}
                    <span className="font-semibold text-richblack-5">{order.amount ? formatPaise(order.amount) : "Free"}</span>
                  </div>
                  <ul className="divide-y divide-richblack-700 px-5">
                    {order.items.map((item) => (
                      <li key={item.courseName} className="flex flex-wrap items-center gap-4 py-4">
                        {item.course?.thumbnail && <img src={imageUrl(item.course.thumbnail, 200)} alt="" className="aspect-video w-20 rounded object-cover" />}
                        <span className="flex-1 font-medium text-richblack-5">{item.courseName}</span>
                        {item.refundedAt ? (
                          <span className="text-sm">Refunded on {formatDate(item.refundedAt)}</span>
                        ) : (
                          <>
                            <span className="font-mono">{item.price ? formatPaise(item.price) : "Free"}</span>
                            {item.dispute?.status === "open" || item.dispute?.status === "refunding" ? (
                              <span className="text-sm">We are looking into it</span>
                            ) : item.course && item.price > 0 && !item.dispute && (
                              <span className="flex flex-wrap gap-2">
                                {canRefund(order, item) && <Button variant="secondary" size="sm" onClick={() => setRefunding({ order, item })}>Get a refund</Button>}
                                <Button variant="ghost" size="sm" onClick={() => setReporting({ order, item })}>Report a problem</Button>
                              </span>
                            )}
                          </>
                        )}
                        {item.dispute?.reply && <p className="w-full rounded-md bg-richblack-700 p-4 text-sm"><span className="font-medium text-richblack-5">Our answer: </span>{item.dispute.reply}</p>}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )
        }
      </RequestState>
      {reporting && <ReportProblem {...reporting} onClose={() => setReporting(null)} onDone={() => { setReporting(null); request.reload(); }} />}
      {refunding && (
        <ConfirmDialog title={`Refund ${refunding.item.courseName}?`} confirmLabel={`Refund ${formatPaise(refunding.item.price)}`} onConfirm={refund} busy={busy} onClose={() => setRefunding(null)}>
          You will lose access to the course and your progress in it. The money goes back to the way you paid.
        </ConfirmDialog>
      )}
    </>
  );
}
