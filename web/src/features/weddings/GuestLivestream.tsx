import { useState } from "react";
import { Icon } from "../../components/ui/Icon";
import { youtubePlayer } from "../../lib/weddings";
import type { WeddingDetails } from "../../lib/weddings";

export function GuestLivestream({ wedding }: { wedding: WeddingDetails }) {
  const [playingVideo, setPlayingVideo] = useState("");
  const player = youtubePlayer(wedding.youtube);
  if (!wedding.youtube) return null;

  return (
    <section
      id="ceremony-stream"
      className="celebration-stream celebration-container"
    >
      <div>
        <h2>Join us on YouTube</h2>
        <p>Watch the ceremony using the link shared by the family.</p>
        <a
          className="button"
          href={wedding.youtube}
          target="_blank"
          rel="noreferrer"
        >
          Watch on YouTube <Icon name="arrow" />
        </a>
      </div>
      {player && (
        <div className="celebration-stream-player">
          {playingVideo === player ? (
            <iframe
              className="ws-video"
              title="Wedding ceremony on YouTube"
              src={player}
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="encrypted-media; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <button
              type="button"
              onClick={() => setPlayingVideo(player)}
              aria-label="Load wedding ceremony YouTube player"
            >
              <span className="celebration-play-icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  width="24"
                  height="24"
                  fill="currentColor"
                >
                  <path d="m9 5 11 7-11 7Z" />
                </svg>
              </span>
              <span>Watch the wedding ceremony</span>
              <small>Play the ceremony on YouTube</small>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
