import { useState } from "react";
import { Icon } from "../../components/ui/Icon";
import { directions } from "../../lib/weddings";
import type { WeddingDetails } from "../../lib/weddings";

export function GuestVenue({ wedding }: { wedding: WeddingDetails }) {
  const [copiedAddress, setCopiedAddress] = useState("");
  const [copyFailed, setCopyFailed] = useState(false);
  const address = wedding.venue + ", " + wedding.address + ", " + wedding.city;
  const mapLink = directions(wedding);
  async function copyAddress() {
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(address);
      setCopiedAddress(address);
    } catch {
      setCopyFailed(true);
    }
  }

  return (
    <section
      className="celebration-guest-venue celebration-container"
      id="venue"
    >
      <div className="celebration-section-heading">
        <h2>Venue & directions</h2>
      </div>
      <div className="celebration-venue-layout">
        <div className="celebration-venue-address">
          <h3>{wedding.venue}</h3>
          <p>
            {wedding.address}, {wedding.city}
          </p>
          {wedding.latitude !== null && wedding.longitude !== null && (
            <p className="celebration-coordinates">
              {wedding.latitude}, {wedding.longitude}
            </p>
          )}
        </div>
        <div className="celebration-venue-info">
          <a
            className="button button-primary"
            href={mapLink}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="pin" />
            Open in Google Maps
          </a>
          <button
            type="button"
            className="button button-secondary"
            onClick={copyAddress}
          >
            <Icon name={copiedAddress === address ? "check" : "link"} />
            {copiedAddress === address ? "Address copied" : "Copy address"}
          </button>
          {copyFailed && (
            <p role="status">Please select and copy the address above.</p>
          )}
          <small>Google Maps will help you plan your route.</small>
        </div>
      </div>
    </section>
  );
}
