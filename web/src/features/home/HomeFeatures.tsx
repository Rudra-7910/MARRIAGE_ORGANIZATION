import { Icon } from "../../components/ui/Icon";
import type { IconName } from "../../components/ui/Icon";

const features: {
  title: string;
  description: string;
  icon: IconName;
  href: string;
}[] = [
  {
    title: "Functions & checklists",
    description: "From Haldi to Reception, keep plans together.",
    icon: "calendar",
    href: "#planning",
  },
  {
    title: "Teams & access",
    description: "Both families and helpers, working together.",
    icon: "people",
    href: "#your-team",
  },
  {
    title: "Budget & expenses",
    description: "Agreed costs, payments and pending dues.",
    icon: "wallet",
    href: "#budget",
  },
  {
    title: "Guests & invitations",
    description: "Family lists and personal email invitations.",
    icon: "mail",
    href: "#invitations",
  },
  {
    title: "Your guest website",
    description: "Dates, directions and a YouTube livestream.",
    icon: "globe",
    href: "#for-guests",
  },
  {
    title: "Photos & memories",
    description: "QR uploads and an approved gallery.",
    icon: "camera",
    href: "#photos",
  },
  {
    title: "Find local services",
    description: "Providers, reviews and contact details.",
    icon: "store",
    href: "#services",
  },
  {
    title: "Need Your Attention",
    description: "Flags, missed deadlines and stale updates.",
    icon: "flag",
    href: "#planning",
  },
];

export function HomeFeatures() {
  return (
    <section
      id="features"
      className="landing-features page-container"
      aria-labelledby="features-title"
    >
      <div className="landing-section-heading">
        <h2 id="features-title">
          The whole wedding.
          <br />A little more organized.
        </h2>
        <p>One place for the work behind the celebrations.</p>
      </div>
      <div className="landing-feature-index">
        {features.map((feature) => (
          <a href={feature.href} key={feature.title}>
            <div>
              <Icon name={feature.icon} />
              <h3>{feature.title}</h3>
              <Icon name="arrow" />
            </div>
            <p>{feature.description}</p>
          </a>
        ))}
      </div>
    </section>
  );
}
