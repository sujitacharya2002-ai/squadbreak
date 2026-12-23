import React from 'react';

export interface CardGridProps extends React.HTMLAttributes<HTMLDivElement> {
  minCardWidth?: string;
  gapClassName?: string;
  columnsClassName?: string;
}

/**
 * Responsive CSS Grid for player & power card collections.
 */
export const CardGrid: React.FC<CardGridProps> = ({
  minCardWidth = 'var(--sb-card-min-w)',
  gapClassName = 'gap-[var(--sb-gutter)]',
  columnsClassName,
  className = '',
  style,
  children,
  ...rest
}) => {
  if (columnsClassName) {
    return (
      <div className={`grid ${columnsClassName} ${gapClassName} ${className}`} style={style} {...rest}>
        {children}
      </div>
    );
  }

  return (
    <div
      className={`grid ${gapClassName} ${className}`}
      style={{
        gridTemplateColumns: `repeat(auto-fill, minmax(${minCardWidth}, 1fr))`,
        ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  );
};
