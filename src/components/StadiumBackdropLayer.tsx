import React from 'react';

export const DARK_STADIUM_IMAGE = '/assets/aistudio/image_c83a11fa.png';
export const HOME_STADIUM_IMAGE = '/assets/aistudio/image_c83a11fa.png';

interface StadiumBackdropLayerProps {
  variant?: 'dark' | 'crimson-blue' | 'bright';
  imageSrc?: string;
  opacityClass?: string;
  fixed?: boolean;
}

export const StadiumBackdropLayer: React.FC<StadiumBackdropLayerProps> = ({
  variant = 'dark',
  imageSrc = DARK_STADIUM_IMAGE,
  opacityClass = 'opacity-80',
  fixed = false,
}) => {
  const effectiveOpacity =
    imageSrc === DARK_STADIUM_IMAGE && opacityClass === 'opacity-35'
      ? 'opacity-75'
      : opacityClass;

  const scrimClass =
    variant === 'crimson-blue'
      ? 'bg-[radial-gradient(ellipse_at_center,rgba(2,8,26,0.22)_0%,rgba(2,8,26,0.68)_100%)]'
      : variant === 'bright'
      ? 'bg-[linear-gradient(180deg,rgba(2,8,26,0.2)_0%,rgba(2,8,26,0.48)_100%)]'
      : 'bg-[radial-gradient(ellipse_at_center,rgba(2,8,26,0.28)_0%,rgba(1,6,22,0.74)_100%)]';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none ${fixed ? 'fixed' : 'absolute'} inset-0 z-0 overflow-hidden bg-[#02081E]`}
    >
      <img
        src={imageSrc}
        alt=""
        referrerPolicy="no-referrer"
        className={`h-full w-full object-cover object-center ${effectiveOpacity} brightness-[0.88] saturate-110 scale-[1.02]`}
      />
      <div className={`absolute inset-0 ${scrimClass}`} />
    </div>
  );
};
