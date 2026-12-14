import { api, apiMessage } from "../../lib/api";
import { useLocation, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Icon } from "../../components/ui/Icon";
import {
  directions,
  getGuestWedding,
  weddingBlessing,
  weddingDate,
  weddingTime,
} from "../../lib/weddings";
import { WeddingCountdown } from "./WeddingCountdown";
import { getPublicFunctions } from "../../lib/planning";
import type { PublicWeddingFunction } from "../../lib/planning";
import { getPublicAnnouncements } from "../../lib/site";
import type { Announcement } from "../../lib/site";
import { LanguageToggle } from "../integrations/LanguageToggle";
import { useTranslation } from "react-i18next";
import { PublicGallery } from "../media/PublicGallery";
import { GuestVenue } from "./GuestVenue";
import { GuestLivestream } from "./GuestLivestream";
import { GuestFunctions } from "./GuestFunctions";
import { GuestAnnouncements } from "./GuestAnnouncements";

export function GuestWeddingPage() {
  const { publicId = "" } = useParams();
  const location = useLocation();
  const { t } = useTranslation();
  // Keep the bearer link in the fragment, out of server logs and referrers.
  const invite = new URLSearchParams(location.hash.slice(1)).get("invite");
  const query = useQuery({
    queryKey: ["guest-wedding", publicId],
    queryFn: ({ signal }) => getGuestWedding(publicId, signal),
    staleTime: 30000,
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });
  const wedding = query.data;
  const publicFunctions = useQuery({
    queryKey: ["public-functions", publicId],
    queryFn: ({ signal }) => getPublicFunctions(publicId, signal),
    enabled: Boolean(wedding) && invite === null,
    staleTime: 30000,
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });
  const personal = useQuery({
    queryKey: ["personal-invitation", publicId, invite],
    queryFn: async ({ signal }) => {
      const response = await api.post<{
        data: {
          name: string;
          side: string;
          functions: PublicWeddingFunction[];
          announcements: Announcement[];
        };
      }>(
        "/public/weddings/" + encodeURIComponent(publicId) + "/invitation",
        { token: invite },
        { signal },
      );
      return response.data.data;
    },
    enabled: Boolean(wedding) && invite !== null,
    staleTime: 30000,
    refetchInterval: 30000,
    retry: false,
  });
  const publicUpdates = useQuery({
    queryKey: ["public-announcements", publicId],
    queryFn: ({ signal }) => getPublicAnnouncements(publicId, signal),
    enabled: Boolean(wedding) && invite === null,
    staleTime: 30000,
    refetchInterval: 30000,
  });
  let functions = publicFunctions.data;
  let functionsError = publicFunctions.isError;
  let updates = publicUpdates.data;
  if (invite !== null) {
    // Never fall back to public or previously cached functions after a failed personal lookup.
    functions = personal.isError ? undefined : personal.data?.functions;
    updates = personal.isError ? undefined : personal.data?.announcements;
    functionsError = personal.isError;
  }
  if (query.isPending)
    return (
      <main className="celebration-status" role="status">
        <span lang="hi">शुभ विवाह</span>
        <h1>Loading wedding details…</h1>
      </main>
    );
  if (!wedding)
    return (
      <main className="celebration-status">
        <Icon name="mail" />
        <h1>Wedding invitation unavailable</h1>
        <p role="alert">{apiMessage(query.error)}</p>
        <button
          type="button"
          className="ws-button ws-primary"
          onClick={() => query.refetch()}
        >
          Try again
        </button>
      </main>
    );
  const mapLink = directions(wedding);
  const phoneLink = "tel:" + wedding.phone.replace(/[^+\d]/g, "");
  const monogram =
    wedding.brideName.slice(0, 1) + " & " + wedding.groomName.slice(0, 1);
  return (
    <div
      className="celebration-guest"
      id="wedding-top"
      onClick={(event) => {
        if (invite === null || !(event.target instanceof Element)) return;
        const anchor = event.target.closest("a[href^='#']");
        if (!anchor) return;
        event.preventDefault();
        document
          .getElementById(anchor.getAttribute("href")!.slice(1))
          ?.scrollIntoView({ behavior: "smooth" });
      }}
    >
      <a href="#guest-content" className="skip-link">
        Skip to wedding invitation
      </a>
      <header className="celebration-guest-nav">
        <a
          href="#wedding-top"
          className="celebration-monogram"
          aria-label="Back to wedding invitation"
        >
          {monogram}
        </a>
        <nav aria-label="Wedding information">
          <a href="#ceremony">{t("Our wedding")}</a>
          <a href="#venue">Venue</a>
          {Boolean(functions?.length) && (
            <a href="#guest-functions">Functions</a>
          )}
          {wedding.youtube && <a href="#ceremony-stream">Watch on YouTube</a>}
          <a href="#family-contact">{t("Contact organizer")}</a>
        </nav>
        <LanguageToggle />
        <span className="celebration-city">
          <Icon name="pin" />
          {wedding.city}
        </span>
      </header>
      {query.isError && (
        <div className="celebration-sync-notice" role="status">
          We couldn’t refresh the invitation. Showing the last saved details.
          <button type="button" onClick={() => query.refetch()}>
            Try again
          </button>
        </div>
      )}
      <main id="guest-content">
        {personal.isError && (
          <div className="celebration-sync-notice" role="alert">
            This personal invitation is unavailable. Please contact the family
            for a current link. <a href="#family-contact">Contact organizer</a>
          </div>
        )}
        {personal.data && !personal.isError && (
          <p
            className={
              "guest-personal-welcome celebration-container side-" +
              personal.data.side.toLowerCase()
            }
          >
            {personal.data.name}, you’re invited to the following functions.
          </p>
        )}
        <section className="celebration-guest-hero">
          <div className="celebration-container guest-hero-layout">
            <div className="celebration-guest-intro">
              <p lang="hi" className="celebration-invocation">
                ॥ श्री गणेशाय नमः ॥
              </p>
              <h1>
                <span>
                  {wedding.brideName} <span className="guest-name-join">&</span>
                </span>
                <span>{wedding.groomName}</span>
              </h1>
              <p className="guest-family-invitation">
                Together with our families
              </p>
              <p className="celebration-guest-tagline" lang="hi">
                एक नई शुरुआत। आपके स्नेह और आशीर्वाद के साथ।
              </p>
              <div className="celebration-guest-date">
                <time dateTime={wedding.date}>{weddingDate(wedding.date)}</time>
                <p>
                  <Icon name="clock" />
                  <time
                    dateTime={
                      wedding.date + "T" + wedding.startTime + ":00+05:30"
                    }
                  >
                    {weddingTime(wedding.startTime)} IST
                  </time>
                </p>
                <span>Wedding ceremony / shubh muhurat</span>
              </div>
              <p className="celebration-guest-place">
                <Icon name="pin" />
                <span>
                  <strong>{wedding.venue}</strong>
                  {wedding.city}
                </span>
              </p>
              <div className="celebration-actions">
                <a
                  href={mapLink}
                  target="_blank"
                  rel="noreferrer"
                  className="button button-primary"
                >
                  <Icon name="pin" />
                  Get directions
                </a>
                <a href="#ceremony" className="button button-secondary">
                  Ceremony details <Icon name="chevron" />
                </a>
              </div>
            </div>
            <div className="guest-hero-visual">
              <img
                src="/images/celebration/invitation-details.webp"
                srcSet="/images/celebration/invitation-details-small.webp 720w, /images/celebration/invitation-details.webp 1400w"
                sizes="(min-width: 960px) 48vw, 100vw"
                width={1200}
                height={896}
                alt=""
                fetchPriority="high"
              />
              <WeddingCountdown
                date={wedding.date}
                time={wedding.startTime}
                detailsHref="#ceremony"
              />
            </div>
          </div>
        </section>
        <section className="celebration-welcome celebration-container">
          <div className="guest-welcome-heading">
            <h2 lang="hi">स्नेहिल आमंत्रण</h2>
            <p lang="hi">प्रिय परिजनों एवं मित्रों,</p>
          </div>
          <div className="guest-welcome-letter">
            <p lang={wedding.welcome ? undefined : "hi"}>
              {wedding.welcome || weddingBlessing}
            </p>
            <span className="celebration-signature">
              {wedding.brideName} & {wedding.groomName}
            </span>
          </div>
        </section>
        <section className="celebration-container" id="ceremony">
          <div className="celebration-ceremony-card">
            <div>
              <h2>The wedding ceremony</h2>
              <p className="guest-ceremony-blessing" lang="hi">
                ॥ शुभ विवाह ॥
              </p>
              <p lang="hi">
                आप सपरिवार पधारें, हमारी खुशियों में शामिल हों और नवजीवन के इस
                शुभ अवसर पर अपना आशीर्वाद दें।
              </p>
              <div className="celebration-ceremony-meta">
                <div>
                  <Icon name="calendar" />
                  <span>
                    <strong>
                      <time dateTime={wedding.date}>
                        {weddingDate(wedding.date)}
                      </time>
                    </strong>
                    Wedding date
                  </span>
                </div>
                <div>
                  <Icon name="clock" />
                  <span>
                    <strong>
                      {weddingTime(wedding.startTime)}
                      {wedding.endTime
                        ? " – " + weddingTime(wedding.endTime)
                        : ""}{" "}
                      IST
                    </strong>
                    Wedding ceremony / shubh muhurat
                  </span>
                </div>
              </div>
            </div>
            <div className="celebration-ceremony-location">
              <Icon name="pin" />
              <span>Venue</span>
              <h3>{wedding.venue}</h3>
              <p>
                {wedding.address}, {wedding.city}
              </p>
              <a className="ws-text-link" href="#venue">
                View destination details <Icon name="arrow" />
              </a>
            </div>
          </div>
        </section>
        {functions && functions.length > 0 && !functionsError && (
          <GuestFunctions functions={functions} />
        )}
        {functionsError && (
          <div className="celebration-sync-notice" role="status">
            We couldn’t load additional function timings.
            <button
              type="button"
              onClick={() => {
                if (invite === null) void publicFunctions.refetch();
                else void personal.refetch();
              }}
            >
              Try again
            </button>
          </div>
        )}
        <GuestVenue wedding={wedding} />
        <GuestLivestream wedding={wedding} />
        {updates && updates.length > 0 && (
          <GuestAnnouncements updates={updates} title={t("Guest updates")} />
        )}
        {publicUpdates.isError && invite === null && (
          <p className="celebration-sync-notice" role="status">
            Guest updates could not be refreshed.{" "}
            <button onClick={() => publicUpdates.refetch()}>Try again</button>
          </p>
        )}
        <PublicGallery publicId={publicId} />
        <section
          id="family-contact"
          className="celebration-family-contact celebration-container"
        >
          <div>
            <h2>Contact the family</h2>
            <p>Call the coordinator for directions or ceremony questions.</p>
          </div>
          <div className="celebration-contact-card">
            <span className="celebration-contact-icon">
              <Icon name="phone" />
            </span>
            <h3>{wedding.contactRole}</h3>
            <a className="celebration-contact-number" href={phoneLink}>
              {wedding.phone}
            </a>
            <a className="button button-primary" href={phoneLink}>
              <Icon name="phone" />
              Call family coordinator
            </a>
          </div>
        </section>
        <footer className="celebration-guest-footer">
          <span className="celebration-footer-monogram">{monogram}</span>
          <h2 lang="hi">आपका इंतज़ार रहेगा।</h2>
          <p>
            {wedding.brideName} & {wedding.groomName}
          </p>
          <span>Wedding website by Make My Marriage</span>
        </footer>
      </main>
      <nav
        className="celebration-mobile-actions"
        aria-label="Quick guest actions"
      >
        <a href={mapLink} target="_blank" rel="noreferrer">
          <Icon name="pin" />
          Directions
        </a>
        <a href={phoneLink}>
          <Icon name="phone" />
          Call family
        </a>
      </nav>
    </div>
  );
}
