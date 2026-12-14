export function GettingStarted() {
  return (
    <section
      id="how-it-works"
      className="landing-getting-started page-container"
      aria-labelledby="steps-title"
    >
      <div className="landing-section-heading">
        <h2 id="steps-title">
          From “where do we start?”
          <br />
          to a shared plan.
        </h2>
      </div>
      <ol className="landing-steps">
        <li>
          <span aria-hidden="true">1</span>
          <div>
            <h3>Create your account</h3>
            <p>Couple, sibling, parent or planner.</p>
          </div>
        </li>
        <li>
          <span aria-hidden="true">2</span>
          <div>
            <h3>Add your family & wedding</h3>
            <p>Names, date, muhurat, venue and contact.</p>
          </div>
        </li>
        <li>
          <span aria-hidden="true">3</span>
          <div>
            <h3>Bring everyone together</h3>
            <p>Invite helpers and start planning.</p>
          </div>
        </li>
      </ol>
    </section>
  );
}
