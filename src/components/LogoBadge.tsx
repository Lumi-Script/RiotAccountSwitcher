import React from 'react';
import { getRankDataUrl } from '../shared/ranks';
import type { AccountLogo } from '../shared/types';

interface LogoBadgeProps {
  logo: AccountLogo;
  previewDataUrl?: string;
  alt: string;
  size?: number;
}

export const LogoBadge: React.FC<LogoBadgeProps> = ({
  logo,
  previewDataUrl,
  alt,
  size = 60,
}) => {
  const src =
    previewDataUrl ||
    (logo.type === 'custom' ? logo.dataUrl : undefined) ||
    (logo.type === 'rank' ? getRankDataUrl(logo.rank) : getRankDataUrl('unranked'));

  return (
    <div className="logo-frame" style={{ width: size, height: size }}>
      <img src={src} alt={alt} draggable={false} />
    </div>
  );
};
