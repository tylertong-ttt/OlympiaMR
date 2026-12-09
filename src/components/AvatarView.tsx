import React from 'react';
import { Crown, BookOpen, Flame, Gem, Leaf, Moon, Sparkles, Star } from 'lucide-react';
import {
  AVATAR_PRESETS,
  FRAME_STYLES,
  RARITY_META,
  getAvatarImageUrl,
  getFrameImageUrl,
  getFrameRarity,
} from '../data/catalog';
import type { ShopItem } from '../types/game';

interface AvatarViewProps {
  avatarId?: string;
  avatarDataUrl?: string;
  frameId?: string;
  displayName?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  shopItems?: ShopItem[];
  className?: string;
  showRarityGlow?: boolean;
}

const SIZE_MAP = {
  xs: { box: 'w-7 h-7', icon: 'w-3.5 h-3.5' },
  sm: { box: 'w-9 h-9', icon: 'w-4 h-4' },
  md: { box: 'w-12 h-12', icon: 'w-5 h-5' },
  lg: { box: 'w-16 h-16', icon: 'w-7 h-7' },
  xl: { box: 'w-20 h-20', icon: 'w-9 h-9' },
  '2xl': { box: 'w-24 h-24', icon: 'w-10 h-10' },
};

function PresetSymbol({ symbol, className, color }: { symbol: string; className: string; color: string }) {
  const props = { className, style: { color } };
  switch (symbol) {
    case 'crown':
      return <Crown {...props} />;
    case 'owl':
      return <Sparkles {...props} />;
    case 'crystal':
      return <Gem {...props} />;
    case 'flame':
      return <Flame {...props} />;
    case 'star':
      return <Star {...props} />;
    case 'leaf':
      return <Leaf {...props} />;
    case 'book':
      return <BookOpen {...props} />;
    case 'moon':
      return <Moon {...props} />;
    default:
      return <Crown {...props} />;
  }
}

export const AvatarView: React.FC<AvatarViewProps> = ({
  avatarId = 'av_laurel',
  avatarDataUrl,
  frameId = 'frame_pearl',
  displayName = 'Người chơi',
  size = 'md',
  shopItems,
  className = '',
  showRarityGlow = true,
}) => {
  const preset = AVATAR_PRESETS.find((a) => a.id === avatarId) ?? AVATAR_PRESETS[0];
  const fallbackFrame = FRAME_STYLES[frameId] ?? FRAME_STYLES.frame_pearl;
  const framePngUrl = getFrameImageUrl(frameId, shopItems);
  const avatarPngUrl = getAvatarImageUrl(avatarId, shopItems);
  const rarity = getFrameRarity(frameId, shopItems);
  const rarityAura = showRarityGlow ? RARITY_META[rarity].frameAuraClass : '';
  const dims = SIZE_MAP[size];

  const resolvedAvatarSrc = avatarDataUrl || avatarPngUrl;

  return (
    <div
      className={`relative shrink-0 inline-flex items-center justify-center rounded-full ${dims.box} ${rarityAura} ${className}`}
      title={displayName}
    >
      {/* Inner Circular Avatar */}
      <div
        className={`relative w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-br ${preset.bg} ${
          framePngUrl ? '' : fallbackFrame.ringClass
        }`}
      >
        {resolvedAvatarSrc ? (
          <img
            src={resolvedAvatarSrc}
            alt={displayName}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <PresetSymbol symbol={preset.symbol} className={dims.icon} color={preset.accent} />
        )}
      </div>

      {/* Transparent Ornate PNG Frame Overlay — Calibrated to exact normalized 138px inner hole (512px canvas) */}
      {framePngUrl && (
        <img
          src={framePngUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute z-10 max-w-none object-contain"
          style={{
            inset: '-42%',
            width: '184%',
            height: '184%',
          }}
        />
      )}
    </div>
  );
};
