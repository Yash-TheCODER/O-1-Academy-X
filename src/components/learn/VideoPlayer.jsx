import { useEffect, useRef, useState } from "react";
import { readStored, writeStored } from "../../utils/storage";

const SPEEDS = [1, 1.25, 1.5, 2];
const SAVE_EVERY = 5; // seconds of playback

const isTyping = (event) => /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(event.target.tagName) || event.target.isContentEditable;

// The browser's own controls, plus what they lack: resume, remembered speed and shortcuts.
export default function VideoPlayer({ src, lectureId, onEnded }) {
  const video = useRef(null);
  const savedAt = useRef(0);
  const positionKey = `position:${lectureId}`;
  const [speed, setSpeed] = useState(() => readStored("playbackSpeed", 1));

  useEffect(() => {
    video.current.playbackRate = speed;
  }, [speed, src]);

  useEffect(() => {
    const onKey = (event) => {
      const player = video.current;
      if (isTyping(event) || event.metaKey || event.ctrlKey || event.altKey || document.querySelector("dialog[open]")) return;
      const actions = {
        " ": () => (player.paused ? player.play() : player.pause()),
        k: () => (player.paused ? player.play() : player.pause()),
        j: () => (player.currentTime -= 5),
        l: () => (player.currentTime += 5),
        f: () => (document.fullscreenElement ? document.exitFullscreen() : player.requestFullscreen?.()),
        m: () => (player.muted = !player.muted),
      };
      const action = actions[event.key.toLowerCase()];
      if (!action || event.target === player) return;
      event.preventDefault();
      action();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const changeSpeed = (next) => {
    setSpeed(next);
    writeStored("playbackSpeed", next);
  };
  const resume = () => {
    const position = readStored(positionKey, 0);
    if (position > 0 && position < video.current.duration - 2) video.current.currentTime = position;
    video.current.playbackRate = speed;
  };
  const remember = () => {
    const { currentTime } = video.current;
    if (Math.abs(currentTime - savedAt.current) < SAVE_EVERY) return;
    savedAt.current = currentTime;
    writeStored(positionKey, currentTime);
  };
  const finish = () => {
    writeStored(positionKey, null);
    onEnded?.();
  };

  return (
    <div>
      <video ref={video} src={src} controls autoPlay playsInline onLoadedMetadata={resume} onTimeUpdate={remember} onEnded={finish}
        className="aspect-video w-full rounded-lg bg-black" />
      <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <div role="group" aria-label="Playback speed" className="flex">
          {SPEEDS.map((value) => (
            <button key={value} type="button" aria-pressed={speed === value} onClick={() => changeSpeed(value)}
              className={`min-h-9 rounded px-2.5 font-mono ${speed === value ? "bg-richblack-700 text-yellow-50" : "hover:text-richblack-5"}`}>
              {value}x
            </button>
          ))}
        </div>
        <p className="hidden text-richblack-200 md:block">Keys: K play, J and L skip 5 seconds, F full screen, M mute</p>
      </div>
    </div>
  );
}
