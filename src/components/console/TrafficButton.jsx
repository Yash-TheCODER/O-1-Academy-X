import { startTraffic, stopTraffic, useTraffic } from "../../console/client";
import Button from "../ui/Button";

export default function TrafficButton({ className = "" }) {
  const { running, sent } = useTraffic();
  return (
    <Button variant="secondary" size="sm" onClick={running ? stopTraffic : startTraffic} className={className}>
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${running ? "animate-pulse bg-good" : "bg-line"}`} />
      {running ? `Stop traffic (${sent})` : "Start live traffic"}
    </Button>
  );
}
