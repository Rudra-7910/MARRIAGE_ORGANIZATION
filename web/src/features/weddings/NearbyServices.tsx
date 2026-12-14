import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import type { WeddingDetails } from "../../lib/weddings";
import { categories } from "./service-categories";

export function NearbyServices({ wedding }: { wedding: WeddingDetails }) {
  return (
    <section className="dash-nearby-section">
      <div className="dash-section-heading">
        <div>
          <h2>Find wedding services</h2>
          <p>Venue location: {wedding.city}. Browse providers by category.</p>
        </div>
        <Link className="dash-inline-link" to="/app/services">
          Browse all services <Icon name="arrow" />
        </Link>
      </div>
      <div className="dash-nearby-grid">
        {categories.slice(0, 4).map((category, index) => (
          <Link
            key={category.id}
            to={"/app/services?category=" + category.id}
            className="dash-nearby-card"
          >
            <img
              src={"/images/stitch/category-" + category.id + ".jpg"}
              alt=""
              loading={index === 0 ? "eager" : "lazy"}
            />
            <div>
              <span>
                <Icon name={category.icon} />
                {category.name}
              </span>
              <Icon name="arrow" />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
