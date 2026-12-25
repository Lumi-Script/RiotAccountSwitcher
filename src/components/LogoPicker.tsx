import React, { useState } from 'react';
import { ImagePlus, Sparkles } from 'lucide-react';
import {
  getRankDataUrl,
  LEAGUE_RANK_LIST,
  VALORANT_RANK_LIST,
  type RankMeta,
} from '../shared/ranks';
import type {
  AccountLogo,
  CustomImageInput,
  RankEmblemGame,
  RankTier,
} from '../shared/types';

interface LogoPickerProps {
  logo: AccountLogo;
  rankEmblemGame: RankEmblemGame;
  customPreviewUrl?: string;
  onSelectRank: (rank: RankTier) => void;
  onSelectCustom: (source: CustomImageInput, previewUrl: string) => void;
}

export const LogoPicker: React.FC<LogoPickerProps> = ({
  logo,
  rankEmblemGame,
  customPreviewUrl,
  onSelectRank,
  onSelectCustom,
}) => {
  const [dragging, setDragging] = useState(false);

  const handleBrowse = async () => {
    const picked = await window.riotSwitcher.browseLogoImage();
    if (picked) {
      onSelectCustom({ kind: 'path', value: picked.path }, picked.dataUrl);
    }
  };

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onSelectCustom({ kind: 'dataUrl', value: reader.result }, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const rankGroups: Array<{ key: string; heading: string; list: RankMeta[] }> = [];
  if (rankEmblemGame === 'league' || rankEmblemGame === 'both') {
    rankGroups.push({
      key: 'league',
      heading: 'League of Legends',
      list: LEAGUE_RANK_LIST,
    });
  }
  if (rankEmblemGame === 'valorant' || rankEmblemGame === 'both') {
    rankGroups.push({
      key: 'valorant',
      heading: 'Valorant',
      list: VALORANT_RANK_LIST,
    });
  }

  const pickerLabel =
    rankEmblemGame === 'valorant'
      ? 'Account Logo (Valorant Rank or Custom Image)'
      : rankEmblemGame === 'both'
        ? 'Account Logo (Rank Emblem or Custom Image)'
        : 'Account Logo (League Rank or Custom Image)';

  return (
    <div className="field">
      <label>{pickerLabel}</label>

      {rankGroups.map((group) => (
        <div key={group.key} className="rank-group">
          {rankGroups.length > 1 && (
            <div className="rank-group-label">{group.heading}</div>
          )}
          <div className="rank-grid">
            {group.list.map((rank) => {
              const selected = logo.type === 'rank' && logo.rank === rank.id;
              return (
                <button
                  key={rank.id}
                  type="button"
                  className={`rank-option ${selected ? 'selected' : ''}`}
                  onClick={() => onSelectRank(rank.id)}
                  title={
                    rank.game === 'valorant'
                      ? `${rank.label} (Valorant)`
                      : `${rank.label} (League)`
                  }
                >
                  <img
                    src={getRankDataUrl(rank.id)}
                    alt={rank.label}
                    draggable={false}
                  />
                  <span>{rank.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <div
        className="custom-upload-box"
        style={
          dragging
            ? {
                borderColor: 'var(--hex-cyan)',
                background: 'rgba(10, 200, 185, 0.08)',
              }
            : undefined
        }
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) handleFile(file);
        }}
      >
        <div
          className="logo-frame"
          style={{
            width: 44,
            height: 44,
            borderRadius: 10,
            borderColor:
              logo.type === 'custom' ? 'var(--gold-primary)' : 'rgba(255,255,255,0.12)',
          }}
        >
          {customPreviewUrl || (logo.type === 'custom' && logo.dataUrl) ? (
            <img
              src={customPreviewUrl || (logo.type === 'custom' ? logo.dataUrl : '')}
              alt="Custom logo"
            />
          ) : (
            <Sparkles size={18} color="var(--text-muted)" />
          )}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
            Custom Logo
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
            Upload or drop PNG, JPG, SVG, WebP, or ICO (auto-converted to .ico for shortcuts)
          </div>
        </div>
        <button type="button" className="btn" onClick={handleBrowse}>
          <ImagePlus size={15} />
          Choose Image
        </button>
      </div>
    </div>
  );
};
