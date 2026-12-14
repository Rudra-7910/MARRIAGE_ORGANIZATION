import { Icon } from "../../components/ui/Icon";
import { planningTime } from "../../lib/planning";
import type { PublicWeddingFunction } from "../../lib/planning";

export function GuestFunctions({
  functions,
}: {
  functions: PublicWeddingFunction[];
}) {
  return (
    <section
      className="plan-public-functions celebration-container"
      id="guest-functions"
    >
      <h2>Wedding functions</h2>
      <div className="guest-function-timeline">
        {functions.map((item) => (
          <article key={item.id} className="guest-function-row">
            <div className="guest-function-timing">
              <time dateTime={item.startsAt + ":00+05:30"}>
                {planningTime(item.startsAt)}
              </time>
              <p>Until {planningTime(item.endsAt)}</p>
            </div>
            <div className="guest-function-details">
              <h3>{item.name}</h3>
              <p>
                <Icon name="pin" />
                {item.venue}
              </p>
              <p>
                {item.address}, {item.city}
              </p>
            </div>
            <a
              className="ws-button"
              target="_blank"
              rel="noreferrer"
              href={
                "https://www.google.com/maps/dir/?api=1&destination=" +
                encodeURIComponent(item.address + ", " + item.city)
              }
            >
              Get directions <Icon name="arrow" />
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}
