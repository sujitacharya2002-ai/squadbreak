import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useGameCanvasPortalTarget } from '../GameViewport';
import { StadiumBackdropLayer } from '../StadiumBackdropLayer';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';
export type ModalZLayer = 'base' | 'overlay' | 'priority';

export interface ModalProps {
  open?: boolean;
  onClose?: () => void;
  ariaLabel: string;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  size?: ModalSize;
  zLayer?: ModalZLayer;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  showBackdropArt?: boolean;
  /** Set when the children render their own header with a close button. */
  hideHeader?: boolean;
  panelClassName?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'sb-modal-panel-sm max-w-[var(--sb-modal-max-w-sm)]',
  md: 'max-w-[var(--sb-modal-max-w-md)]',
  lg: 'sb-modal-panel-75 max-w-[var(--sb-modal-max-w-lg)]',
  xl: 'sb-modal-panel-90 max-w-[var(--sb-modal-max-w-xl)]',
  full: 'sb-modal-panel-90',
};

const Z_LAYER_CLASSES: Record<ModalZLayer, string> = {
  base: 'z-[var(--sb-z-modal)]',
  overlay: 'z-[var(--sb-z-overlay)]',
  priority: 'z-[var(--sb-z-priority)]',
};

export const Modal: React.FC<ModalProps> = ({
  open = true,
  onClose,
  ariaLabel,
  title,
  subtitle,
  headerRight,
  footer,
  size = 'md',
  zLayer = 'base',
  closeOnBackdrop = true,
  closeOnEscape = true,
  showBackdropArt = true,
  hideHeader = false,
  panelClassName = '',
  bodyClassName = '',
  children,
}) => {
  const portalTarget = useGameCanvasPortalTarget();

  useEffect(() => {
    if (!open || !onClose || !closeOnEscape) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose, closeOnEscape]);

  if (!open) return null;

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={closeOnBackdrop && onClose ? onClose : undefined}
      className={`sb-modal-backdrop ${Z_LAYER_CLASSES[zLayer]} bg-[#020A22]/85 backdrop-blur-md`}
    >
      {showBackdropArt && (
        <StadiumBackdropLayer variant="crimson-blue" opacityClass="opacity-35" />
      )}

      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative z-10 animate-overlay-pop sb-modal-panel ${SIZE_CLASSES[size]} rounded-[var(--radius-panel)] border border-blue-400/40 bg-[#041033]/96 text-white shadow-[var(--shadow-modal)] ${panelClassName}`}
      >
        {!hideHeader && (title || onClose || headerRight) && (
          <div className="sb-modal-header shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-blue-400/25 bg-[#051438]/90">
            <div className="min-w-0">
              {title && (
                <h2 className="font-display font-extrabold text-base sm:text-xl text-white truncate">
                  {title}
                </h2>
              )}
              {subtitle && (
                <div className="text-xs sm:text-sm text-blue-200/80 truncate">
                  {subtitle}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {headerRight}
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={`Close ${ariaLabel}`}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-[var(--radius-control)] border border-blue-400/35 bg-[#081F56]/90 text-blue-100 hover:bg-[#E11D38] hover:border-red-300 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        <div className={`flex-1 min-h-0 overflow-y-auto sb-market-scroll ${bodyClassName}`}>
          {children}
        </div>

        {footer && (
          <div className="sb-modal-footer shrink-0 px-4 sm:px-6 py-3 border-t border-blue-400/25 bg-[#051438]/95">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  return portalTarget ? createPortal(content, portalTarget) : content;
};
