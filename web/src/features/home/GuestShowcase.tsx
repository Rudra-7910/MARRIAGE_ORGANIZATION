import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";

export function GuestShowcase() {
  return (
    <section
      id="for-guests"
      className="landing-guest-section"
      aria-labelledby="guests-title"
    >
      <div className="page-container landing-guest-grid">
        <div className="landing-guest-visual">
          <img
            src="/images/celebration/wedding-courtyard.webp"
            srcSet="/images/celebration/wedding-courtyard-small.webp 720w, /images/celebration/wedding-courtyard.webp 1400w"
            sizes="(max-width: 850px) 90vw, 48vw"
            alt="A warmly lit Indian wedding courtyard, shown as celebration inspiration"
            width={1400}
            height={780}
            loading="lazy"
            decoding="async"
          />
          <div className="landing-guest-caption">
            <Icon name="link" />
            <p>
              One wedding link.
              <br />
              <strong>No guest account needed.</strong>
            </p>
          </div>
        </div>
        <div className="landing-guest-copy">
          <h2 id="guests-title">
            Help your guests
            <br />
            feel at home.
          </h2>
          <ul className="landing-guest-benefits">
            <li>
              <Icon name="calendar" />
              <div>
                <h3>The date comes first</h3>
                <p>Ceremony details, an IST countdown and updates.</p>
              </div>
            </li>
            <li>
              <Icon name="pin" />
              <div>
                <h3>A clear way there</h3>
                <p>Google Maps directions and a family contact.</p>
              </div>
            </li>
            <li>
              <Icon name="globe" />
              <div>
                <h3>A seat from anywhere</h3>
                <p>Share your YouTube ceremony livestream.</p>
              </div>
            </li>
            <li id="photos">
              <Icon name="camera" />
              <div>
                <h3>Memories from everyone</h3>
                <p>QR uploads. Organizer approval before sharing.</p>
              </div>
            </li>
          </ul>
          <Link to="/signup" className="landing-text-link">
            Set up your guest website <Icon name="arrow" />
          </Link>
        </div>
      </div>
    </section>
  );
}
