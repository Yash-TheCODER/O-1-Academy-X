import { describeEvent } from "../../content/platform";
import { formatMoment } from "../../utils/format";

const DOTS = { good: "border-good bg-good", bad: "border-bad bg-bad", warn: "border-warn bg-warn", info: "border-info bg-info", quiet: "border-muted bg-surface" };

export default function Timeline({ events, showTime = true }) {
  return (
    <ol className="relative grid gap-5 before:absolute before:bottom-3 before:left-[5px] before:top-2 before:w-px before:bg-line">
      {events.map((event) => {
        const [title, detail, tone] = describeEvent(event);
        return (
          <li key={event.id} className="relative flex animate-rise gap-4">
            <span aria-hidden="true" className={`relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 ${DOTS[tone]}`} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-baseline justify-between gap-x-4 font-medium text-ink">
                {title}
                {showTime && <time dateTime={event.at} className="text-sm font-normal text-muted">{formatMoment(event.at)}</time>}
              </p>
              {detail && <p className="text-sm">{detail}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
