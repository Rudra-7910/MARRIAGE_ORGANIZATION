import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { ProductPreview } from "./ProductPreview";

export function HomeHero() {
  return (
    <section
      className="landing-hero page-container"
      aria-labelledby="home-title"
    >
      <div className="landing-hero-copy">
        <h1 id="home-title">
          Less chasing.
          <br />
          More celebrating.
        </h1>
        <p>
          Your wedding plans, people, expenses and invitations, together in one
          place.
        </p>
        <div className="landing-actions">
          <Link to="/signup" className="button button-primary">
            Create wedding workspace <Icon name="arrow" />
          </Link>
          <a href="#features" className="landing-text-link">
            Explore the features <Icon name="chevron" />
          </a>
        </div>
        <ul className="landing-assurances" aria-label="About the workspace">
          <li>
            <Icon name="people" />
            Made for both families
          </li>
          <li>
            <Icon name="lock" />
            Private organizer workspace
          </li>
        </ul>
      </div>
      <ProductPreview />
    </section>
  );
}
