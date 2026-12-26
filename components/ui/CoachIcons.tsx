import React from 'react';
import {
  Planet,
  StarFour,
  LightbulbFilament,
  MagicWand,
  CompassRose,
  FlowerLotus,
} from '@phosphor-icons/react';

type IconProps = {
  className?: string;
  size?: number | string;
  style?: React.CSSProperties;
};

/** Signature AI Coach emblem replacing generic Bot/Brain line icons */
export const CoachMarkIcon: React.FC<IconProps> = ({ className, size = 20, style }) => (
  <Planet weight="duotone" size={size} className={className} style={style} />
);

/** Refined four-point star accent replacing generic Sparkles */
export const AccentStarIcon: React.FC<IconProps> = ({ className, size = 16, style }) => (
  <StarFour weight="duotone" size={size} className={className} style={style} />
);

/** Creative guidance/idea icon replacing Brain on insights and coaching cards */
export const CoachIdeaIcon: React.FC<IconProps> = ({ className, size = 20, style }) => (
  <LightbulbFilament weight="duotone" size={size} className={className} style={style} />
);

/** Smart generation action icon replacing Sparkles inside action buttons */
export const SmartWandIcon: React.FC<IconProps> = ({ className, size = 16, style }) => (
  <MagicWand weight="duotone" size={size} className={className} style={style} />
);

/** Calm navigation/focus icon */
export const FocusCompassIcon: React.FC<IconProps> = ({ className, size = 18, style }) => (
  <CompassRose weight="duotone" size={size} className={className} style={style} />
);

/** Botanical calm emblem for mood/habits accents */
export const BloomIcon: React.FC<IconProps> = ({ className, size = 16, style }) => (
  <FlowerLotus weight="duotone" size={size} className={className} style={style} />
);
