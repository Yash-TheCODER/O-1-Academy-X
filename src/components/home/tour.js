import builder from "../../assets/tour/builder.webp";
import catalog from "../../assets/tour/catalog.webp";
import certificate from "../../assets/tour/certificate.webp";
import checkout from "../../assets/tour/checkout.webp";
import dispute from "../../assets/tour/dispute.webp";
import earnings from "../../assets/tour/earnings.webp";
import finance from "../../assets/tour/finance.webp";
import helper from "../../assets/tour/helper.webp";
import journal from "../../assets/tour/journal.webp";
import overview from "../../assets/tour/overview.webp";
import player from "../../assets/tour/player.webp";
import reconcile from "../../assets/tour/reconcile.webp";
import { ACCOUNT_TYPE } from "../../utils/constants";

export const TOUR = {
  [ACCOUNT_TYPE.STUDENT]: {
    label: "Student",
    action: "Start as a student",
    steps: [
      { title: "Find a course", text: "Search by topic, filter by price, sort by rating. The first lesson of every course plays for free, before you sign up for anything.", image: catalog },
      { title: "Pay safely", text: "Several courses, one checkout. A double click or a lost connection never charges twice. Ask for your money back within 30 days, or report a problem and we look into it.", image: checkout },
      { title: "Learn in short sessions", text: "Lessons pick up where you stopped, at the speed you like. Finish one and the next is already waiting.", image: player },
      { title: "Ask when you are stuck", text: "Every lesson has notes, a question to test yourself, and a helper that answers from the lesson itself.", image: helper },
      { title: "Show that you finished", text: "Complete every lesson and a certificate with your name is ready to print or save as a PDF.", image: certificate },
    ],
  },
  [ACCOUNT_TYPE.INSTRUCTOR]: {
    label: "Instructor",
    action: "Start as an instructor",
    steps: [
      { title: "Build a course in three steps", text: "Describe it, add sections and videos, then publish. Drafts stay private until you are ready.", image: builder },
      { title: "See what is working", text: "Students per course and new enrollments by month, on one page.", image: overview },
      { title: "Get paid", text: "You keep 80% of each sale. Money unlocks when its refund window closes, and every movement is on your statement.", image: earnings },
    ],
  },
  [ACCOUNT_TYPE.ADMIN]: {
    label: "Finance team",
    action: "Open the finance console",
    steps: [
      { title: "Know that the books balance", text: "The trial balance adds up every debit and credit ever recorded. If they differ by one paisa, it says so.", image: finance },
      { title: "Decide disputes fairly", text: "The money goes on hold, the facts are on one page, and the assistant drafts a reply. A person decides.", image: dispute },
      { title: "Explain any number", text: "Sales, refunds, gateway charges and the GST on them: open an entry to see both sides of it. Entries are only ever added, never edited.", image: journal },
      { title: "Find missing payments", text: "Reconciliation compares our records with the payment gateway and repairs what was lost on the way.", image: reconcile },
    ],
  },
};
