import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { useState } from "react";

export function InvitationPreview() {
  const [family, setFamily] = useState("Gupta Parivar");
  const [note, setNote] = useState(
    "आपके स्नेह और आशीर्वाद से ही हमारा यह शुभ अवसर पूर्ण होगा। सपरिवार पधारकर हमारी खुशियों में शामिल हों।",
  );

  return (
    <section
      id="invitations"
      className="landing-invitations page-container"
      aria-labelledby="invitations-title"
    >
      <div className="landing-invitation-copy">
        <h2 id="invitations-title">
          A little personal.
          <br />
          For every family.
        </h2>
        <p>
          Group guests by family and side. Add a note, preview and email their
          invitation.
        </p>
        <div className="landing-note-editor">
          <label>
            Guest / family name
            <input
              maxLength={120}
              value={family}
              onChange={(event) => setFamily(event.target.value)}
            />
          </label>
          <label>
            Your personal note
            <textarea
              lang="hi"
              rows={3}
              maxLength={500}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          <p className="landing-footnote">
            Sample invitation. This preview does not send email.
          </p>
        </div>
        <Link to="/signup" className="landing-text-link">
          Create an invitation <Icon name="arrow" />
        </Link>
      </div>
      <div
        className="landing-invitation-preview"
        data-slot="invitation-preview"
      >
        <img
          src="/images/celebration/invitation-details.webp"
          srcSet="/images/celebration/invitation-details-small.webp 720w, /images/celebration/invitation-details.webp 1400w"
          sizes="(max-width: 850px) 90vw, 45vw"
          alt="Marigolds and a brass diya beside a wedding invitation"
          width={1400}
          height={1044}
          loading="lazy"
          decoding="async"
        />
        <div
          className="landing-invitation-paper"
          aria-live="polite"
          aria-atomic="true"
        >
          <Icon name="mail" />
          <p className="landing-invocation" lang="hi">
            ॥ श्री गणेशाय नमः ॥
          </p>
          <h3>{family.trim() || "Guest / family name"}</h3>
          <p lang="hi">{note || "Your personal note will appear here."}</p>
          <span>With love, from our family to yours.</span>
        </div>
      </div>
    </section>
  );
}
