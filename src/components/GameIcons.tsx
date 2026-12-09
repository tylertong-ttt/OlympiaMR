import React from 'react';
import { COIN_ICON_URL, HOPE_STAR_ICON_URL, SHIELD_ICON_URL } from '../data/catalog';

interface GameIconProps {
  className?: string;
  alt?: string;
}

export const OlympiaCoinIcon: React.FC<GameIconProps> = ({
  className = 'w-4 h-4',
  alt = 'Xu Olympia',
}) => (
  <img
    src={COIN_ICON_URL}
    alt={alt}
    referrerPolicy="no-referrer"
    className={`inline-block object-contain select-none pointer-events-none shrink-0 drop-shadow-[0_1px_3px_rgba(180,118,12,0.38)] ${className}`}
  />
);

export const HopeStarIcon: React.FC<GameIconProps> = ({
  className = 'w-5 h-5',
  alt = 'Ngôi Sao Hy Vọng',
}) => (
  <img
    src={HOPE_STAR_ICON_URL}
    alt={alt}
    referrerPolicy="no-referrer"
    className={`inline-block object-contain select-none pointer-events-none shrink-0 drop-shadow-[0_2px_6px_rgba(245,184,46,0.45)] ${className}`}
  />
);

export const ShieldItemIcon: React.FC<GameIconProps> = ({
  className = 'w-5 h-5',
  alt = 'Khiên Bảo Hộ',
}) => (
  <img
    src={SHIELD_ICON_URL}
    alt={alt}
    referrerPolicy="no-referrer"
    className={`inline-block object-contain select-none pointer-events-none shrink-0 drop-shadow-[0_2px_6px_rgba(56,189,248,0.45)] ${className}`}
  />
);
