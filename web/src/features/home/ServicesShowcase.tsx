import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";

export function ServicesShowcase() {
  return (
    <section
      id="your-team"
      className="landing-team page-container"
      aria-labelledby="team-title"
    >
      <div className="landing-section-heading">
        <h2 id="team-title">
          Your people.
          <br />
          Working together.
        </h2>
        <p>Invite your family. Find the services you need.</p>
      </div>
      <div className="landing-team-grid">
        <div className="landing-access">
          <h3>The right access for everyone.</h3>
          <dl>
            <div>
              <dt>
                <Icon name="lock" />
                Admins & Organizers
              </dt>
              <dd>Wedding details, invitations and private expenses.</dd>
            </div>
            <div>
              <dt>
                <Icon name="people" />
                Managers & Workers
              </dt>
              <dd>Assigned work and other departments’ progress.</dd>
            </div>
            <div>
              <dt>
                <Icon name="globe" />
                Guests
              </dt>
              <dd>Shared ceremony details and approved photos.</dd>
            </div>
          </dl>
        </div>
        <div id="services" className="landing-services">
          <h3>Find your wedding team.</h3>
          <p>Explore local providers and reviews. Contact them directly.</p>
          <div className="landing-service-types">
            <Link to="/services">
              <Icon name="food" />
              Catering
              <Icon name="arrow" />
            </Link>
            <Link to="/services">
              <Icon name="camera" />
              Photography
              <Icon name="arrow" />
            </Link>
            <Link to="/services">
              <Icon name="tent" />
              Decor & lighting
              <Icon name="arrow" />
            </Link>
          </div>
          <Link to="/services" className="landing-text-link">
            Browse wedding services <Icon name="arrow" />
          </Link>
        </div>
      </div>
    </section>
  );
}
