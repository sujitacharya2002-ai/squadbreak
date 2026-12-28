import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { HubSportDef } from '../data/sportsConfig';
import { HomeCardShowcase } from './HomeCardShowcase';
import { HomeTopBar, type HomeTopBarProps } from './HomeTopBar';
import { Stage } from './ui';

interface HomePageProps extends HomeTopBarProps {
  sport: HubSportDef;
  notice: string | null;
  joinCode: string;
  canJoin: boolean;
  onJoinCodeChange: (value: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onOpenSports: () => void;
}

/** A sport's own homepage: its cards turn on the left, and rooms start on the right. */
export const HomePage: React.FC<HomePageProps> = ({
  sport,
  notice,
  joinCode,
  canJoin,
  onJoinCodeChange,
  onCreateRoom,
  onJoinRoom,
  ...topBar
}) => (
  <Stage
    image={sport.backdrop}
    shadeClass="sbp-home-shade"
    className="sbp-home"
    header={<HomeTopBar {...topBar} />}
  >
    <section className="sbp-home-hero" aria-label={`${sport.name} home`}>
      <div className="sbp-fan sbp-home-fan">
        <HomeCardShowcase sport={sport.id} />
      </div>

      <div className="sbp-home-copy">
        <h1 className="sbp-home-title">
          Draft your squad.
          <br />
          Beat your friends
        </h1>
        {sport.playable ? (
          <div className="sbp-home-actions">
            <button
              type="button"
              className="sbp-gold sbp-home-create !justify-between px-[1em]"
              onClick={onCreateRoom}
            >
              Create Room
              <ArrowRight />
            </button>
            <form
              className="sbp-row sbp-home-join"
              onSubmit={(e) => {
                e.preventDefault();
                onJoinRoom();
              }}
            >
              <input
                type="text"
                className="sbp-field sbp-home-input !flex-[2.2]"
                value={joinCode}
                onChange={(e) => onJoinCodeChange(e.target.value)}
                placeholder="Room code or invite link"
                aria-label="Room code or invite link"
              />
              <button
                type="submit"
                className="sbp-btn sbp-btn--on sbp-home-join-btn"
                disabled={!canJoin}
              >
                Join Room
              </button>
            </form>
          </div>
        ) : (
          <div className="sbp-home-actions">
            <p className="sbp-home-soon">
              <strong>{sport.name} matches are coming soon</strong>
              You can play Soccer, NBA and Cricket now.
            </p>
            <button type="button" className="sbp-gold sbp-home-create !justify-between px-[1em]" onClick={topBar.onOpenSports}>
              Choose another sport
              <ArrowRight />
            </button>
          </div>
        )}
        {notice && (
          <p role="status" className="sbp-home-notice m-0 font-semibold text-[#FFE27A]">
            {notice}
          </p>
        )}
      </div>
    </section>
  </Stage>
);
