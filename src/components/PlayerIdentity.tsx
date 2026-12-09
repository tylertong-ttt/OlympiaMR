import React from 'react';
import { getRankTierById, getRankTierForRP } from '../data/progression';
import type { RankTierId } from '../types/game';

interface PlayerIdentityProps {
  displayName: string;
  rankTierId?: RankTierId;
  seasonRP?: number;
  activeTitle?: string;
  level?: number;
  size?: 'xs' | 'sm' | 'md';
  theme?: 'light' | 'dark';
  className?: string;
  showLevel?: boolean;
}

/**
 * Unified player identity lockup:
 *   [Rank Emblem] [Display Name] — [Active Title]
 * Optionally appends a compact Lv.X indicator.
 */
export const PlayerIdentity: React.FC<PlayerIdentityProps> = ({
  displayName,
  rankTierId,
  seasonRP,
  activeTitle,
  level,
  size = 'sm',
  theme = 'light',
  className = '',
  showLevel = false,
}) => {
  const tier =
    typeof seasonRP === 'number'
      ? getRankTierForRP(seasonRP)
      : getRankTierById(rankTierId);

  const iconSize =
    size === 'xs' ? 'w-4 h-4' : size === 'md' ? 'w-6 h-6' : 'w-5 h-5';
  const nameSize =
    size === 'xs' ? 'text-xs' : size === 'md' ? 'text-base' : 'text-sm';
  const titleSize =
    size === 'xs' ? 'text-[10px]' : size === 'md' ? 'text-xs' : 'text-[11px]';

  const nameColor = theme === 'dark' ? 'text-white' : 'text-slate-900';
  const dashColor = theme === 'dark' ? 'text-amber-300/60' : 'text-slate-400';
  const titleColor = theme === 'dark' ? 'text-amber-300' : 'text-amber-800';

  const trimmedTitle = activeTitle?.trim();

  return (
    <span className={`inline-flex items-center gap-1.5 min-w-0 flex-wrap ${className}`}>
      <img
        src={tier.emblemUrl}
        alt={tier.name}
        title={`Rank: ${tier.name}`}
        className={`${iconSize} object-contain shrink-0 drop-shadow-sm`}
      />
      <span className={`font-bold truncate ${nameSize} ${nameColor}`}>
        {displayName}
      </span>
      {trimmedTitle && (
        <span className={`inline-flex items-center gap-1 font-semibold truncate ${titleSize} ${titleColor}`}>
          <span className={dashColor}>—</span>
          <span className="truncate">{trimmedTitle}</span>
        </span>
      )}
      {showLevel && typeof level === 'number' && level >= 1 && (
        <span
          className={`font-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded-md shrink-0 ${
            theme === 'dark'
              ? 'bg-indigo-400/25 text-indigo-100 border border-indigo-300/35'
              : 'bg-indigo-100 text-indigo-900 border border-indigo-200'
          }`}
        >
          Lv.{level}
        </span>
      )}
    </span>
  );
};
