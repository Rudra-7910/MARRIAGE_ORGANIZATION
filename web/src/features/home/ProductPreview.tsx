import { Icon } from "../../components/ui/Icon";
import { useState } from "react";

export function ProductPreview() {
  const tabs = ["Planning", "Invitations", "Guest website", "Budget"];
  const [tab, setTab] = useState(0);

  return (
    <div className="landing-workspace-preview" data-slot="workspace-preview">
      <div className="landing-preview-photo">
        <img
          src="/images/celebration/wedding-joy.webp"
          srcSet="/images/celebration/wedding-joy-small.webp 720w, /images/celebration/wedding-joy.webp 1400w"
          sizes="(max-width: 850px) 90vw, 48vw"
          width={1400}
          height={780}
          alt="A joyful Indian wedding celebration beneath marigold garlands"
          fetchPriority="high"
        />
      </div>
      <div className="landing-preview-title">
        <strong>The wedding workspace</strong>
        <span>Sample preview</span>
      </div>
      <div
        className="landing-preview-tabs"
        role="tablist"
        aria-label="Preview wedding features"
      >
        {tabs.map((name, index) => (
          <button
            key={name}
            id={"experience-tab-" + index}
            role="tab"
            type="button"
            aria-selected={tab === index}
            aria-controls="experience-panel"
            tabIndex={tab === index ? 0 : -1}
            onClick={() => setTab(index)}
            onKeyDown={(event) => {
              let next = index;
              if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
              else if (event.key === "ArrowLeft")
                next = (index + tabs.length - 1) % tabs.length;
              else if (event.key === "Home") next = 0;
              else if (event.key === "End") next = tabs.length - 1;
              else return;
              event.preventDefault();
              setTab(next);
              document.getElementById("experience-tab-" + next)?.focus();
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div
        className="landing-preview-panel"
        role="tabpanel"
        id="experience-panel"
        aria-labelledby={"experience-tab-" + tab}
        tabIndex={0}
      >
        {tab === 0 && (
          <>
            <div className="landing-preview-panel-heading">
              <span>Department progress</span>
              <Icon name="dashboard" />
            </div>
            <ul className="landing-progress-list">
              <li>
                <Icon name="food" />
                <span>Catering</span>
                <span className="landing-status landing-status-progress">
                  In progress
                </span>
              </li>
              <li>
                <Icon name="camera" />
                <span>Photography</span>
                <span className="landing-status landing-status-done">Done</span>
              </li>
              <li>
                <Icon name="tent" />
                <span>Decoration</span>
                <span className="landing-status landing-status-todo">
                  To do
                </span>
              </li>
            </ul>
            <div className="landing-preview-attention">
              <Icon name="flag" />
              <span>Decoration needs venue access.</span>
            </div>
          </>
        )}
        {tab === 1 && (
          <>
            <div className="landing-preview-panel-heading">
              <span>A personal email invitation</span>
              <Icon name="mail" />
            </div>
            <p className="landing-preview-invitation" lang="hi">
              आपकी उपस्थिति सादर प्रार्थनीय है।
            </p>
            <ul className="landing-preview-points">
              <li>
                <Icon name="check" />
                Group guests by family and side
              </li>
              <li>
                <Icon name="check" />
                Preview your personal note
              </li>
              <li>
                <Icon name="check" />
                Send one family at a time
              </li>
            </ul>
          </>
        )}
        {tab === 2 && (
          <>
            <div className="landing-preview-panel-heading">
              <span>Everything guests need</span>
              <Icon name="globe" />
            </div>
            <ul className="landing-preview-points">
              <li>
                <Icon name="calendar" />
                Dates and an IST countdown
              </li>
              <li>
                <Icon name="pin" />
                Directions and family contact
              </li>
              <li>
                <Icon name="camera" />
                Livestream and approved photos
              </li>
            </ul>
            <p className="landing-preview-footnote">
              Guests open your wedding link without signing up.
            </p>
          </>
        )}
        {tab === 3 && (
          <>
            <div className="landing-preview-panel-heading">
              <span>Catering expense example</span>
              <Icon name="lock" />
            </div>
            <dl className="landing-preview-budget">
              <div>
                <dt>Agreed</dt>
                <dd>₹1,00,000</dd>
              </div>
              <div>
                <dt>Paid</dt>
                <dd>₹30,000</dd>
              </div>
              <div>
                <dt>Pending</dt>
                <dd>₹70,000</dd>
              </div>
            </dl>
            <p className="landing-preview-footnote">
              Amounts and payment history stay private to organizers.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
