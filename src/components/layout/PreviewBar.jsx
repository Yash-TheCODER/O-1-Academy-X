import { connectTestServer, TEST_SERVER, USES_TEST_DATA } from "../../services/preview";

// Says what a preview is, on every page of it, and which server it talks to.
export default function PreviewBar() {
  return (
    <div className="no-print flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-b border-richblack-700 bg-richblack-800 px-4 py-2 text-center text-sm">
      <p>
        <strong className="font-semibold text-yellow-50">Test version.</strong>{" "}
        {USES_TEST_DATA ? "Courses, accounts and payments are samples. Nothing reaches your live site." : "Connected to the test server. Razorpay is real, in test mode: pay with a test card."}
      </p>
      {TEST_SERVER && <button type="button" className="link min-h-9" onClick={() => connectTestServer(USES_TEST_DATA)}>{USES_TEST_DATA ? "Try the real Razorpay window" : "Back to sample data"}</button>}
    </div>
  );
}
