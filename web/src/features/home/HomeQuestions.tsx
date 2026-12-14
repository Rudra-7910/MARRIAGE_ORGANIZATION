import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";

const questions = [
  {
    question: "Who can create a wedding?",
    answer:
      "The couple, a sibling, a parent or a planner. Create your account, add your family, then set up the wedding.",
  },
  {
    question: "Do our guests need an account?",
    answer:
      "No. Guests open their invitation link for ceremony details, directions, updates and approved photos. Registration and RSVP are not required.",
  },
  {
    question: "Can both families plan together?",
    answer:
      "Yes. Invite family members and helpers with the access they need. Only Admins and Organizers can access the budget and guest records.",
  },
  {
    question: "Can I edit the wedding later?",
    answer:
      "Yes. Update the date, time, venue or contact details. Your guest website uses the updated information and keeps the same link.",
  },
  {
    question: "How are invitations sent?",
    answer:
      "Save a guest or family’s email, add a personal note, preview and send. V1 sends individually, without bulk scheduling.",
  },
  {
    question: "Who approves guest photos?",
    answer:
      "Organizers review uploads before approved photos appear in the shared gallery. Guests upload using your photo link or QR code.",
  },
];

export function HomeQuestions() {
  return (
    <section
      id="questions"
      className="landing-questions"
      aria-labelledby="questions-title"
    >
      <div className="page-container landing-questions-grid">
        <div className="landing-closing">
          <h2 id="questions-title">
            A few things
            <br />
            before the big day.
          </h2>
          <p>
            Start with your family.
            <br />
            Build the plan together.
          </p>
          <Link to="/signup" className="button button-primary">
            Create your wedding workspace <Icon name="arrow" />
          </Link>
        </div>
        <div className="landing-faq">
          {questions.map((item) => (
            <details key={item.question}>
              <summary>
                {item.question}
                <Icon name="plus" />
              </summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
