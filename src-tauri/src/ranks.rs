use crate::models::RankTier;

struct RankPalette {
    id: &'static str,
    is_valorant: bool,
    accent: &'static str,
    glow: &'static str,
    secondary: &'static str,
    dark: &'static str,
}

fn palette(rank: RankTier) -> RankPalette {
    match rank {
        RankTier::Unranked => RankPalette {
            id: "unranked",
            is_valorant: false,
            accent: "#7a8494",
            glow: "#9aa5b5",
            secondary: "#4b5563",
            dark: "#1f242d",
        },
        RankTier::Iron => RankPalette {
            id: "iron",
            is_valorant: false,
            accent: "#6f6b69",
            glow: "#a19b97",
            secondary: "#464240",
            dark: "#1c1a19",
        },
        RankTier::Bronze => RankPalette {
            id: "bronze",
            is_valorant: false,
            accent: "#a96b43",
            glow: "#d89b6e",
            secondary: "#6b3e23",
            dark: "#28170d",
        },
        RankTier::Silver => RankPalette {
            id: "silver",
            is_valorant: false,
            accent: "#8ea2b3",
            glow: "#cddbe6",
            secondary: "#526473",
            dark: "#1b232a",
        },
        RankTier::Gold => RankPalette {
            id: "gold",
            is_valorant: false,
            accent: "#d4a64a",
            glow: "#ffe08a",
            secondary: "#8f6720",
            dark: "#2a1d07",
        },
        RankTier::Platinum => RankPalette {
            id: "platinum",
            is_valorant: false,
            accent: "#39a39b",
            glow: "#7deae1",
            secondary: "#1d6662",
            dark: "#0a2626",
        },
        RankTier::Emerald => RankPalette {
            id: "emerald",
            is_valorant: false,
            accent: "#1eb96c",
            glow: "#6ff7ad",
            secondary: "#0d7341",
            dark: "#062817",
        },
        RankTier::Diamond => RankPalette {
            id: "diamond",
            is_valorant: false,
            accent: "#578ff2",
            glow: "#a5ccff",
            secondary: "#2d53a6",
            dark: "#101d3d",
        },
        RankTier::Master => RankPalette {
            id: "master",
            is_valorant: false,
            accent: "#a54ae8",
            glow: "#dfa8ff",
            secondary: "#611f96",
            dark: "#230a38",
        },
        RankTier::Grandmaster => RankPalette {
            id: "grandmaster",
            is_valorant: false,
            accent: "#df4141",
            glow: "#ff968a",
            secondary: "#8a1c1c",
            dark: "#300909",
        },
        RankTier::Challenger => RankPalette {
            id: "challenger",
            is_valorant: false,
            accent: "#f0b849",
            glow: "#7cf3ff",
            secondary: "#1e90c9",
            dark: "#10253a",
        },
        RankTier::ValUnranked => RankPalette {
            id: "valUnranked",
            is_valorant: true,
            accent: "#7b8794",
            glow: "#b4c0cc",
            secondary: "#444e59",
            dark: "#161c24",
        },
        RankTier::ValIron => RankPalette {
            id: "valIron",
            is_valorant: true,
            accent: "#6c7075",
            glow: "#a5abb3",
            secondary: "#3d4045",
            dark: "#17191c",
        },
        RankTier::ValBronze => RankPalette {
            id: "valBronze",
            is_valorant: true,
            accent: "#b06f42",
            glow: "#e4a878",
            secondary: "#6e3f1f",
            dark: "#26150a",
        },
        RankTier::ValSilver => RankPalette {
            id: "valSilver",
            is_valorant: true,
            accent: "#9fb1c2",
            glow: "#e2eef8",
            secondary: "#596b7d",
            dark: "#172029",
        },
        RankTier::ValGold => RankPalette {
            id: "valGold",
            is_valorant: true,
            accent: "#e0b23c",
            glow: "#ffe68a",
            secondary: "#966d18",
            dark: "#291d06",
        },
        RankTier::ValPlatinum => RankPalette {
            id: "valPlatinum",
            is_valorant: true,
            accent: "#2bb5c9",
            glow: "#88f4ff",
            secondary: "#146d7d",
            dark: "#092229",
        },
        RankTier::ValDiamond => RankPalette {
            id: "valDiamond",
            is_valorant: true,
            accent: "#b266ff",
            glow: "#e6c2ff",
            secondary: "#6a26b5",
            dark: "#210c38",
        },
        RankTier::ValAscendant => RankPalette {
            id: "valAscendant",
            is_valorant: true,
            accent: "#19c37d",
            glow: "#82ffc4",
            secondary: "#0d754a",
            dark: "#07261a",
        },
        RankTier::ValImmortal => RankPalette {
            id: "valImmortal",
            is_valorant: true,
            accent: "#df2f5e",
            glow: "#ff8aa8",
            secondary: "#871436",
            dark: "#2c0814",
        },
        RankTier::ValRadiant => RankPalette {
            id: "valRadiant",
            is_valorant: true,
            accent: "#f5d26b",
            glow: "#fffbe0",
            secondary: "#b88924",
            dark: "#261e0c",
        },
    }
}

fn league_emblem_parts(rank: RankTier, p: &RankPalette) -> String {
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
            r##"<g filter="url(#shadow-{id})">
      <path d="M52 104 L18 76 L26 112 L52 128 Z" fill="url(#metal-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M204 104 L238 76 L230 112 L204 128 Z" fill="url(#metal-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M56 122 L28 118 L40 144 L64 146 Z" fill="{secondary}" stroke="{accent}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M200 122 L228 118 L216 144 L192 146 Z" fill="{secondary}" stroke="{accent}" stroke-width="1.5" stroke-linejoin="round"/>
    </g>"##
        )
    } else {
        String::new()
    };

    let upper_wing_svg = if has_double_wings {
        format!(
            r##"<g filter="url(#shadow-{id})">
      <path d="M64 82 L24 44 L44 82 L68 94 Z" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M192 82 L232 44 L212 82 L188 94 Z" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
    </g>"##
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
            r##"<g filter="url(#shadow-{id})">
      <path d="M92 60 L82 28 L108 46 L128 16 L148 46 L174 28 L164 60 Z" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2.5" stroke-linejoin="round"/>
      <polygon points="128,28 134,42 128,50 122,42" fill="{jewel_fill}"/>
    </g>"##
        )
    } else if matches!(
        rank,
        RankTier::Gold | RankTier::Platinum | RankTier::Emerald | RankTier::Diamond
    ) {
        format!(
            r##"<g filter="url(#shadow-{id})">
      <path d="M104 62 L128 28 L152 62 Z" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
    </g>"##
        )
    } else {
        String::new()
    };

    let halo_svg = if has_halo {
        format!(
            r##"<circle cx="128" cy="128" r="88" fill="none" stroke="url(#bright-{id})" stroke-width="2.5" stroke-dasharray="10 8" opacity="0.7"/>"##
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

    format!(
        r##"  {halo_svg}
  {upper_wing_svg}
  {wing_svg}
  {crown_svg}
  <g filter="url(#shadow-{id})">
    <path d="M128 50 L186 76 L178 154 L128 214 L78 154 L70 76 Z" fill="{dark}" stroke="url(#bright-{id})" stroke-width="5" stroke-linejoin="round"/>
    <path d="M128 62 L175 84 L168 148 L128 198 L88 148 L81 84 Z" fill="url(#shield-{id})" stroke="{secondary}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M70 76 L92 92 M186 76 L164 92 M78 154 L100 144 M178 154 L156 144" stroke="{glow}" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
    {core_gem}
  </g>
  <path d="M102 186 L128 226 L154 186 L128 202 Z" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>"##
    )
}

fn valorant_emblem_parts(rank: RankTier, p: &RankPalette) -> String {
    let id = p.id;
    let accent = p.accent;
    let glow = p.glow;
    let secondary = p.secondary;
    let dark = p.dark;

    let tactical_corners = format!(
        r##"<path d="M36 58 L36 36 L58 36 M198 36 L220 36 L220 58 M36 198 L36 220 L58 220 M198 220 L220 220 L220 198" fill="none" stroke="{accent}" stroke-width="2" opacity="0.32" stroke-linecap="square"/>"##
    );

    match rank {
        RankTier::ValRadiant => format!(
            r##"  {tactical_corners}
  <circle cx="128" cy="128" r="90" fill="none" stroke="{glow}" stroke-width="2" stroke-dasharray="14 8" opacity="0.6"/>
  <g filter="url(#shadow-{id})">
    <polygon points="128,20 140,86 128,104 116,86" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="128,236 140,170 128,152 116,170" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="20,128 86,116 104,128 86,140" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="236,128 170,116 152,128 170,140" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="48,48 100,84 106,106 84,100" fill="url(#metal-{id})" stroke="{glow}" stroke-width="1.5" stroke-linejoin="round"/>
    <polygon points="208,48 172,100 150,106 156,84" fill="url(#metal-{id})" stroke="{glow}" stroke-width="1.5" stroke-linejoin="round"/>
    <polygon points="48,208 84,156 106,150 100,172" fill="url(#metal-{id})" stroke="{glow}" stroke-width="1.5" stroke-linejoin="round"/>
    <polygon points="208,208 156,172 150,150 172,156" fill="url(#metal-{id})" stroke="{glow}" stroke-width="1.5" stroke-linejoin="round"/>
  </g>
  <g filter="url(#shadow-{id})">
    <polygon points="128,44 192,128 128,212 64,128" fill="{dark}" stroke="url(#bright-{id})" stroke-width="5" stroke-linejoin="round"/>
    <polygon points="128,60 178,128 128,196 78,128" fill="url(#shield-{id})" stroke="{accent}" stroke-width="2.5" stroke-linejoin="round"/>
    <polygon points="128,78 164,128 128,178 92,128" fill="url(#gem-{id})" stroke="#ffffff" stroke-width="2.5"/>
    <polygon points="128,94 150,128 128,162 106,128" fill="#fffdf0" opacity="0.92"/>
    <polygon points="128,108 139,128 128,148 117,128" fill="#ffffff"/>
  </g>"##
        ),
        RankTier::ValImmortal => format!(
            r##"  {tactical_corners}
  <circle cx="128" cy="128" r="88" fill="none" stroke="url(#bright-{id})" stroke-width="2" stroke-dasharray="10 8" opacity="0.5"/>
  <g filter="url(#shadow-{id})">
    <polygon points="88,68 62,24 108,52" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="168,68 194,24 148,52" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="62,92 20,66 36,118 68,126" fill="url(#metal-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="194,92 236,66 220,118 188,126" fill="url(#metal-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="66,134 26,136 46,166 78,164" fill="{secondary}" stroke="{accent}" stroke-width="1.8" stroke-linejoin="round"/>
    <polygon points="190,134 230,136 210,166 178,164" fill="{secondary}" stroke="{accent}" stroke-width="1.8" stroke-linejoin="round"/>
  </g>
  <g filter="url(#shadow-{id})">
    <polygon points="128,36 188,82 178,168 128,220 78,168 68,82" fill="{dark}" stroke="url(#bright-{id})" stroke-width="5" stroke-linejoin="round"/>
    <polygon points="128,50 176,90 166,160 128,204 90,160 80,90" fill="url(#shield-{id})" stroke="{secondary}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M88 102 L128 70 L168 102" fill="none" stroke="{glow}" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="128,84 158,128 128,178 98,128" fill="url(#gem-{id})" stroke="{glow}" stroke-width="2.5"/>
    <polygon points="128,100 144,128 128,158 112,128" fill="{glow}" opacity="0.78"/>
    <polygon points="128,100 144,128 128,128" fill="#ffffff" opacity="0.55"/>
  </g>
  <polygon points="104,192 128,228 152,192 128,206" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>"##
        ),
        RankTier::ValAscendant => format!(
            r##"  {tactical_corners}
  <g filter="url(#shadow-{id})">
    <polygon points="62,98 20,62 34,120 68,136" fill="url(#metal-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="194,98 236,62 222,120 188,136" fill="url(#metal-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="128,22 146,56 128,48 110,56" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
  </g>
  <g filter="url(#shadow-{id})">
    <polygon points="128,40 192,94 174,178 128,220 82,178 64,94" fill="{dark}" stroke="url(#bright-{id})" stroke-width="5" stroke-linejoin="round"/>
    <polygon points="128,54 178,100 164,170 128,204 92,170 78,100" fill="url(#shield-{id})" stroke="{secondary}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M88 150 L128 110 L168 150" fill="none" stroke="{accent}" stroke-width="5" stroke-linecap="square" stroke-linejoin="miter"/>
    <path d="M96 122 L128 90 L160 122" fill="none" stroke="{glow}" stroke-width="4" stroke-linecap="square" stroke-linejoin="miter"/>
    <polygon points="128,128 150,156 128,186 106,156" fill="url(#gem-{id})" stroke="{glow}" stroke-width="2.5"/>
    <polygon points="128,138 140,156 128,172 116,156" fill="#d9ffee" opacity="0.75"/>
  </g>"##
        ),
        RankTier::ValDiamond => format!(
            r##"  {tactical_corners}
  <g filter="url(#shadow-{id})">
    <polygon points="64,96 22,74 38,124 68,134" fill="url(#metal-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="192,96 234,74 218,124 188,134" fill="url(#metal-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
  </g>
  <g filter="url(#shadow-{id})">
    <polygon points="128,34 202,118 128,222 54,118" fill="{dark}" stroke="url(#bright-{id})" stroke-width="5" stroke-linejoin="round"/>
    <polygon points="128,50 186,118 128,202 70,118" fill="url(#shield-{id})" stroke="{accent}" stroke-width="2" stroke-linejoin="round"/>
    <line x1="70" y1="118" x2="186" y2="118" stroke="{glow}" stroke-width="2" opacity="0.5"/>
    <polygon points="128,74 166,118 128,176 90,118" fill="url(#gem-{id})" stroke="{glow}" stroke-width="2.5"/>
    <polygon points="128,90 148,118 128,154 108,118" fill="{glow}" opacity="0.75"/>
    <polygon points="128,90 148,118 128,118" fill="#ffffff" opacity="0.6"/>
  </g>"##
        ),
        RankTier::ValUnranked => format!(
            r##"  {tactical_corners}
  <g filter="url(#shadow-{id})">
    <polygon points="128,46 190,82 190,164 128,210 66,164 66,82" fill="{dark}" stroke="url(#bright-{id})" stroke-width="4.5" stroke-linejoin="round"/>
    <polygon points="128,60 176,90 176,156 128,194 80,156 80,90" fill="url(#shield-{id})" stroke="{secondary}" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="128,90 158,128 128,166 98,128" fill="{dark}" stroke="{accent}" stroke-width="3"/>
    <line x1="108" y1="128" x2="148" y2="128" stroke="{glow}" stroke-width="3.5" stroke-linecap="square"/>
  </g>"##
        ),
        _ => {
            let has_side_fins = matches!(
                rank,
                RankTier::ValSilver | RankTier::ValGold | RankTier::ValPlatinum
            );
            let has_top_spear = matches!(rank, RankTier::ValGold | RankTier::ValPlatinum);
            let has_double_chevron = matches!(
                rank,
                RankTier::ValBronze
                    | RankTier::ValSilver
                    | RankTier::ValGold
                    | RankTier::ValPlatinum
            );

            let fins_svg = if has_side_fins {
                format!(
                    r##"<g filter="url(#shadow-{id})">
    <polygon points="62,98 26,114 54,144 68,134" fill="url(#metal-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="194,98 230,114 202,144 188,134" fill="url(#metal-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
  </g>"##
                )
            } else {
                String::new()
            };

            let spear_svg = if has_top_spear {
                format!(
                    r##"<g filter="url(#shadow-{id})">
    <polygon points="128,26 146,56 110,56" fill="url(#bright-{id})" stroke="{glow}" stroke-width="2" stroke-linejoin="round"/>
  </g>"##
                )
            } else {
                String::new()
            };

            let inner_detail = if has_double_chevron {
                format!(
                    r##"<path d="M90 108 L128 144 L166 108" fill="none" stroke="{glow}" stroke-width="5" stroke-linecap="square" stroke-linejoin="miter"/>
    <path d="M96 136 L128 168 L160 136" fill="none" stroke="{accent}" stroke-width="4" stroke-linecap="square" stroke-linejoin="miter"/>
    <polygon points="128,76 148,100 128,124 108,100" fill="url(#gem-{id})" stroke="{glow}" stroke-width="2.2"/>
    <polygon points="128,84 139,100 128,100" fill="#ffffff" opacity="0.5"/>"##
                )
            } else {
                format!(
                    r##"<path d="M90 112 L128 150 L166 112" fill="none" stroke="{glow}" stroke-width="6" stroke-linecap="square" stroke-linejoin="miter"/>
    <polygon points="128,82 146,104 128,126 110,104" fill="url(#gem-{id})" stroke="{glow}" stroke-width="2"/>"##
                )
            };

            format!(
                r##"  {tactical_corners}
  {fins_svg}
  {spear_svg}
  <g filter="url(#shadow-{id})">
    <polygon points="128,46 190,82 180,166 128,214 76,166 66,82" fill="{dark}" stroke="url(#bright-{id})" stroke-width="5" stroke-linejoin="round"/>
    <polygon points="128,60 176,90 168,158 128,198 88,158 80,90" fill="url(#shield-{id})" stroke="{secondary}" stroke-width="2" stroke-linejoin="round"/>
    {inner_detail}
  </g>"##
            )
        }
    }
}

pub fn get_rank_svg(rank: RankTier, size: u32) -> String {
    let p = palette(rank);
    let id = p.id;
    let accent = p.accent;
    let glow = p.glow;
    let secondary = p.secondary;
    let dark = p.dark;

    let gem_stop_0 = match rank {
        RankTier::Challenger => "#7cf3ff",
        RankTier::ValRadiant => "#ffffff",
        _ => glow,
    };
    let gem_stop_50 = match rank {
        RankTier::Challenger => "#1e90c9",
        RankTier::ValRadiant => "#f7d979",
        _ => accent,
    };

    let body_parts = if p.is_valorant {
        valorant_emblem_parts(rank, &p)
    } else {
        league_emblem_parts(rank, &p)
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
{body_parts}
</svg>"##
    )
}
