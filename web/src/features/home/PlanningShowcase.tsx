import { Icon } from "../../components/ui/Icon";

export function PlanningShowcase() {
  return (
    <section
      id="planning"
      className="landing-planning"
      aria-labelledby="planning-title"
    >
      <div className="page-container">
        <div className="landing-section-heading">
          <h2 id="planning-title">Know what needs you.</h2>
          <p>
            Checklists, department updates and deadlines. Fewer follow-up calls.
          </p>
        </div>
        <div className="landing-planning-grid">
          <figure className="landing-timeline">
            <figcaption className="landing-example-label">
              <Icon name="calendar" />
              <span>Sample ceremony plan</span>
            </figcaption>
            <ol>
              <li>
                <Icon name="circle-check" />
                <div>
                  <h3>Haldi & Mehendi</h3>
                  <p>Functions, timings and venues.</p>
                </div>
              </li>
              <li>
                <Icon name="people" />
                <div>
                  <h3>Sangeet & wedding</h3>
                  <p>Shared checklists and department progress.</p>
                </div>
              </li>
              <li>
                <Icon name="flag" />
                <div>
                  <h3>Reception</h3>
                  <p>Flags and overdue updates, together.</p>
                </div>
              </li>
            </ol>
            <p className="landing-footnote">
              Organizers can update work on a vendor’s behalf.
            </p>
          </figure>
          <figure id="budget" className="landing-budget">
            <figcaption className="landing-example-label">
              <Icon name="wallet" />
              <span>Sample expense tracker</span>
              <Icon name="lock" />
            </figcaption>
            <h3>Keep the numbers in view.</h3>
            <p>Private to Admins and Organizers.</p>
            <dl>
              <div>
                <dt>Catering agreed</dt>
                <dd>₹1,00,000</dd>
              </div>
              <div>
                <dt>Payment recorded</dt>
                <dd>₹30,000</dd>
              </div>
              <div>
                <dt>Pending dues</dt>
                <dd>₹70,000</dd>
              </div>
            </dl>
            <p className="landing-footnote">
              Overall budget and payment history, together.
            </p>
          </figure>
        </div>
      </div>
    </section>
  );
}
