import React from 'react';
import { createPortal } from 'react-dom';

type Box = readonly [x: number, y: number, w: number, h?: number, font?: number];

/** Position a `.sbp-b` block: board pixels on the 1280x720 laptop board, then on the 844x390 phone board. */
export function place(laptop: Box, phone: Box = laptop): React.CSSProperties {
  const vars: Record<string, number> = {};
  const set = (names: string[], box: Box) =>
    box.forEach((value, i) => {
      if (value !== undefined) vars[names[i]] = value;
    });
  set(['--x', '--y', '--w', '--h', '--f'], laptop);
  set(['--px', '--py', '--pw', '--ph', '--pf'], phone);
  return vars as React.CSSProperties;
}

interface StageProps {
  /** Full-screen background picture. Leave it out when the page draws its own. */
  image?: string;
  shadeClass?: string;
  className?: string;
  /** Shows the page over a match. It is attached to the body because the arena scales everything inside it. */
  overlay?: boolean;
  label?: string;
  /** Bar pinned to the top edge of the screen, above the board. */
  header?: React.ReactNode;
  children: React.ReactNode;
}

export const Stage: React.FC<StageProps> = ({
  image,
  shadeClass = '',
  className = '',
  overlay = false,
  label,
  header,
  children,
}) => {
  const page = (
    <div
      className={`sbp ${overlay ? 'sbp--overlay' : ''} ${className}`}
      role={overlay ? 'dialog' : undefined}
      aria-modal={overlay ? 'true' : undefined}
      aria-label={label}
    >
      {image && (
        <>
          <img className="sbp-bg" src={image} alt="" />
          <div aria-hidden="true" className={`sbp-shade ${shadeClass}`} />
        </>
      )}
      {header}
      <div className="sbp-stage">{children}</div>
    </div>
  );
  return overlay ? createPortal(page, document.body) : page;
};
