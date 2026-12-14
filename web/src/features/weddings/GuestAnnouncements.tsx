import type { Announcement } from "../../lib/site";

export function GuestAnnouncements({
  updates,
  title,
}: {
  updates: Announcement[];
  title: string;
}) {
  return (
    <section
      className="celebration-container guest-public-updates"
      aria-labelledby="guest-update-heading"
    >
      <h2 id="guest-update-heading">{title}</h2>
      {updates.map((item) => (
        <article key={item.id}>
          <h3>{item.title}</h3>
          <p>{item.text}</p>
          <small>
            Updated{" "}
            {new Date(item.updatedAt).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
            })}{" "}
            IST
          </small>
        </article>
      ))}
    </section>
  );
}
