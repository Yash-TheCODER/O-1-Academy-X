import { useEffect, useRef } from "react";
import { RxCross2 } from "react-icons/rx";

// The native dialog element handles the backdrop, Escape and keeping focus inside.
export default function Modal({ title, onClose, children, width = "max-w-lg" }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === ref.current && onClose()}
      className={`w-[calc(100%-2rem)] ${width} panel animate-pop p-0 text-richblack-50 shadow-2xl`}
    >
      <div className="flex items-center justify-between gap-4 border-b border-richblack-700 px-5 py-3.5">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 grid h-10 w-10 place-items-center rounded-md text-xl hover:bg-richblack-700">
          <RxCross2 />
        </button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}
