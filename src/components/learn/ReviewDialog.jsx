import { useState } from "react";
import { useAction } from "../../hooks/useAction";
import { api } from "../../services/apiconnector";
import Button from "../ui/Button";
import Field from "../ui/Field";
import Modal from "../ui/Modal";
import { StarInput } from "../ui/Stars";

export default function ReviewDialog({ courseId, courseName, onClose }) {
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState("");
  const [save, busy] = useAction(
    async () => {
      await api.post("/course/createRating", { courseId, rating, review });
      onClose();
    },
    { success: "Thanks for your review" }
  );
  return (
    <Modal title={`Review ${courseName}`} onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); save(); }} className="grid gap-5">
        <StarInput value={rating} onChange={setRating} />
        <Field label="What should others know?" as="textarea" rows={4} value={review} onChange={(event) => setReview(event.target.value)} />
        <Button type="submit" busy={busy} disabled={!rating || !review.trim()} className="justify-self-end">Post review</Button>
      </form>
    </Modal>
  );
}
