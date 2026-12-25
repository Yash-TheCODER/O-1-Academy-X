import { useEffect, useId, useState } from "react";
import { HiArrowUpTray } from "react-icons/hi2";
import { useSelector } from "react-redux";
import { useAction } from "../../hooks/useAction";
import { selectIsGuest } from "../../slices/authSlice";
import Button from "../ui/Button";

const KINDS = {
  image: { accept: "image/png,image/jpeg,image/webp", hint: "PNG, JPG or WebP. 1280 by 720 looks best.", sample: "/demo/covers/two-pointers.webp" },
  video: { accept: "video/mp4,video/webm", hint: "MP4 or WebM, up to 200 MB.", sample: "/demo/lessons/hash-maps-3.mp4" },
};
const MAX_BYTES = 200 * 1024 * 1024;

// Picks one image or video by click or drag, and previews it. `current` is the URL already saved.
export default function FileDrop({ kind, label, file, onChange, current, error }) {
  const id = useId();
  const isGuest = useSelector(selectIsGuest);
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState(null);
  const [preview, setPreview] = useState(null);
  const { accept, hint, sample } = KINDS[kind];

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (picked) => {
    if (!picked) return;
    if (!accept.includes(picked.type)) return setProblem(`That is not a supported ${kind}`);
    if (picked.size > MAX_BYTES) return setProblem("That file is larger than 200 MB");
    setProblem(null);
    onChange(picked);
  };
  const [loadSample, loadingSample] = useAction(async () => {
    const blob = await (await fetch(sample)).blob();
    pick(new File([blob], sample.split("/").pop(), { type: blob.type }));
  });

  const shown = preview ?? current;
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-richblack-25">{label}</p>
      <label
        htmlFor={id}
        onDragOver={(event) => { event.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => { event.preventDefault(); setOver(false); pick(event.dataTransfer.files[0]); }}
        className={`relative grid aspect-video cursor-pointer place-items-center overflow-hidden rounded-lg border-2 border-dashed text-center transition has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-yellow-50 ${over ? "border-yellow-50 bg-richblack-700" : "border-richblack-500 bg-richblack-800 hover:border-richblack-300"}`}
      >
        <input id={id} type="file" accept={accept} className="sr-only" onChange={(event) => pick(event.target.files[0])} />
        {shown && kind === "image" && <img src={shown} alt="Preview" className="absolute inset-0 h-full w-full object-cover" />}
        {shown && kind === "video" && <video src={shown} muted playsInline className="absolute inset-0 h-full w-full bg-black object-contain" />}
        <span className={shown ? "absolute bottom-3 left-3 rounded-md bg-richblack-900 px-3 py-1.5 text-sm font-medium" : "grid justify-items-center gap-2 p-6"}>
          {shown ? `Replace ${kind}` : <><HiArrowUpTray className="text-3xl text-yellow-50" /><span className="font-medium text-richblack-5">Drop {kind === "image" ? "an image" : "a video"} here, or browse</span><span className="text-sm">{hint}</span></>}
        </span>
      </label>
      {(problem || error) && <p className="mt-1.5 text-sm text-pink-50">{problem || error}</p>}
      {isGuest && !file && <Button variant="secondary" size="sm" className="mt-3" busy={loadingSample} onClick={() => loadSample()}>Use a sample {kind}</Button>}
    </div>
  );
}
