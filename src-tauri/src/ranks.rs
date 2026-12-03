use crate::models::RankTier;

struct RankPalette {
    id: &'static str,
    accent: &'static str,
    glow: &'static str,
    secondary: &'static str,
    dark: &'static str,
}

fn palette(rank: RankTier) -> RankPalette {
    match rank {
        RankTier::Unranked => RankPalette {
            id: "unranked",
            accent: "#7a8494",
            glow: "#9aa5b5",
            secondary: "#4b5563",
            dark: "#1f242d",
        },
        RankTier::Iron => RankPalette {
            id: "iron",
            accent: "#6f6b69",
            glow: "#a19b97",
            secondary: "#464240",
            dark: "#1c1a19",
        },
        RankTier::Bronze => RankPalette {
            id: "bronze",
            accent: "#a96b43",
            glow: "#d89b6e",
            secondary: "#6b3e23",
            dark: "#28170d",
        },
        RankTier::Silver => RankPalette {
            id: "silver",
            accent: "#8ea2b3",
            glow: "#cddbe6",
            secondary: "#526473",
            dark: "#1b232a",
        },
        RankTier::Gold => RankPalette {
            id: "gold",
            accent: "#d4a64a",
            glow: "#ffe08a",
            secondary: "#8f6720",
            dark: "#2a1d07",
        },
        RankTier::Platinum => RankPalette {
            id: "platinum",
            accent: "#39a39b",
            glow: "#7deae1",
            secondary: "#1d6662",
            dark: "#0a2626",
        },
        RankTier::Emerald => RankPalette {
            id: "emerald",
            accent: "#1eb96c",
            glow: "#6ff7ad",
            secondary: "#0d7341",
            dark: "#062817",
        },
        RankTier::Diamond => RankPalette {
            id: "diamond",
            accent: "#578ff2",
            glow: "#a5ccff",
            secondary: "#2d53a6",
            dark: "#101d3d",
        },
        RankTier::Master => RankPalette {
            id: "master",
            accent: "#a54ae8",
            glow: "#dfa8ff",
            secondary: "#611f96",
            dark: "#230a38",
        },
        RankTier::Grandmaster => RankPalette {
            id: "grandmaster",
            accent: "#df4141",
            glow: "#ff968a",
            secondary: "#8a1c1c",
            dark: "#300909",
        },
        RankTier::Challenger => RankPalette {
            id: "challenger",
            accent: "#f0b849",
            glow: "#7cf3ff",
            secondary: "#1e90c9",
            dark: "#10253a",
        },
    }
}

pub fn get_rank_svg(rank: RankTier, size: u32) -> String {
    let p = palette(rank);
    let id = p.id;
    let accent = p.accent;
    let glow = p.glow;
    let secondary = p.secondary;
    let dark = p.dark;

    let has_wings = !matches!(rank, RankTier::Unranked | RankTier::Iron);
    let has_double_wings = matches!(
        rank,
        RankTier::Diamond | RankTier::Master | RankTier::Grandmaster | RankTier::Challenger
    );
    let has_crown = matches!(
        rank,
        RankTier::Master | RankTier::Grandmaster | RankTier::Challenger
    );
    let has_halo = matches!(rank, RankTier::Challenger | RankTier::Grandmaster);

    let wing_svg = if has_wings {
        format!(
            r#"<g filter="url(#shadow-{id})">
      <path d="M52 104 L18 76 L26 112 L52 128 Z" fill="url(#metal-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M204 104 L238 76 L230 112 L204 128 Z" fill="url(#metal-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M56 122 L28 118 L40 144 L64 146 Z" fill="{secondary}" stroke="{accent}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M200 122 L228 118 L216 144 L192 146 Z" fill="{secondary}" stroke="{accent}" stroke-width="1.5" stroke-linejoin="round"/>
    </g>"#
        )
    } else {
        String::new()
    };

    let upper_wing_svg = if has_double_wings {
        format!(
            r#"<g filter="url(#shadow-{id})">
      <path d="M64 82 L24 44 L44 82 L68 94 Z" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M192 82 L232 44 L212 82 L188 94 Z" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
    </g>"#
        )
    } else {
        String::new()
    };

    let crown_svg = if has_crown {
        let jewel_fill = if rank == RankTier::Challenger {
            "#7cf3ff"
        } else {
            glow
        };
        format!(
            r#"<g filter="url(#shadow-{id})">
      <path d="M92 60 L82 28 L108 46 L128 16 L148 46 L174 28 L164 60 Z" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2.5" stroke-linejoin="round"/>
      <polygon points="128,28 134,42 128,50 122,42" fill="{jewel_fill}"/>
    </g>"#
        )
    } else if matches!(
        rank,
        RankTier::Gold | RankTier::Platinum | RankTier::Emerald | RankTier::Diamond
    ) {
        format!(
            r#"<g filter="url(#shadow-{id})">
      <path d="M104 62 L128 28 L152 62 Z" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
    </g>"#
        )
    } else {
        String::new()
    };

    let halo_svg = if has_halo {
        format!(
            r#"<circle cx="128" cy="128" r="88" fill="none" stroke="url(#bright-{id})" stroke-width="2.5" stroke-dasharray="10 8" opacity="0.7"/>"#
        )
    } else {
        String::new()
    };

    let core_gem = if rank == RankTier::Challenger {
        format!(
            r##"<polygon points="128,84 156,128 128,176 100,128" fill="url(#gem-{id})" stroke="#d9fbff" stroke-width="2.5"/>
      <polygon points="128,96 144,128 128,162 112,128" fill="#a8f8ff" opacity="0.85"/>
      <polygon points="128,108 136,128 128,148 120,128" fill="#ffffff" opacity="0.9"/>"##
        )
    } else if rank == RankTier::Unranked {
        format!(
            r##"<polygon points="128,92 152,128 128,164 104,128" fill="{dark}" stroke="{accent}" stroke-width="2.5"/>
      <line x1="112" y1="128" x2="144" y2="128" stroke="{accent}" stroke-width="3" stroke-linecap="round"/>"##
        )
    } else {
        format!(
            r##"<polygon points="128,88 154,128 128,172 102,128" fill="url(#gem-{id})" stroke="{glow}" stroke-width="2.5"/>
      <polygon points="128,98 142,128 128,158 114,128" fill="{glow}" opacity="0.7"/>
      <polygon points="128,98 142,128 128,128" fill="#ffffff" opacity="0.5"/>"##
        )
    };

    let gem_stop_0 = if rank == RankTier::Challenger {
        "#7cf3ff"
    } else {
        glow
    };
    let gem_stop_50 = if rank == RankTier::Challenger {
        "#1e90c9"
    } else {
        accent
    };

    format!(
        r##"<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 256 256">
  <defs>
    <radialGradient id="bg-{id}" cx="50%" cy="45%" r="55%">
      <stop offset="0%" stop-color="{accent}" stop-opacity="0.32"/>
      <stop offset="65%" stop-color="{dark}" stop-opacity="0.96"/>
      <stop offset="100%" stop-color="#070a10" stop-opacity="1"/>
    </radialGradient>
    <linearGradient id="metal-{id}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{glow}"/>
      <stop offset="50%" stop-color="{accent}"/>
      <stop offset="100%" stop-color="{secondary}"/>
    </linearGradient>
    <linearGradient id="bright-{id}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="{glow}"/>
      <stop offset="55%" stop-color="{accent}"/>
      <stop offset="100%" stop-color="{secondary}"/>
    </linearGradient>
    <linearGradient id="shield-{id}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{secondary}" stop-opacity="0.7"/>
      <stop offset="50%" stop-color="{dark}"/>
      <stop offset="100%" stop-color="#080c12"/>
    </linearGradient>
    <linearGradient id="gem-{id}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{gem_stop_0}"/>
      <stop offset="50%" stop-color="{gem_stop_50}"/>
      <stop offset="100%" stop-color="{secondary}"/>
    </linearGradient>
    <filter id="shadow-{id}" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="4" stdDeviation="5" flood-color="#000000" flood-opacity="0.7"/>
    </filter>
  </defs>
  <rect x="8" y="8" width="240" height="240" rx="52" fill="url(#bg-{id})" stroke="url(#bright-{id})" stroke-width="3"/>
  {halo_svg}
  {upper_wing_svg}
  {wing_svg}
  {crown_svg}
  <g filter="url(#shadow-{id})">
    <path d="M128 50 L186 76 L178 154 L128 214 L78 154 L70 76 Z" fill="{dark}" stroke="url(#bright-{id})" stroke-width="5" stroke-linejoin="round"/>
    <path d="M128 62 L175 84 L168 148 L128 198 L88 148 L81 84 Z" fill="url(#shield-{id})" stroke="{secondary}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M70 76 L92 92 M186 76 L164 92 M78 154 L100 144 M178 154 L156 144" stroke="{glow}" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
    {core_gem}
  </g>
  <path d="M102 186 L128 226 L154 186 L128 202 Z" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
</svg>"##
    )
}
