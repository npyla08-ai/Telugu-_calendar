# తెలుగు కాలమానం — Design System

## Design Direction
Cosmic, celestial, minimal, culturally Telugu. Uses Indian astronomical inspiration, lunar phases, orbital rings, subtle stars, and restrained gold accents.

## Core Tokens
| Token | Dark Value | Light Value | Usage |
|---|---|---|---|
| `--bg-main` | `#090F20` | `#F7F4ED` | Main viewport background |
| `--bg-card` | `#111A30` | `#FFFDF8` | Cards, panels, modals, inputs |
| `--accent-primary` | `#DFBD78` | `#806025` | Gold accents, headings, active states |
| `--text-primary` | `#F0EEE8` | `#252D40` | Primary readable text |
| `--text-secondary` | `#9BA9C0` | `#635E58` | Muted labels, secondary metadata |
| `--border` | `#29334A` | `#DED5C2` | Card and control borders |
| `--status-success` | `#81C5A3` | `#2E7D57` | Verified / auspicious / active |
| `--status-warning` | `#E3AA67` | `#A6631B` | Pending / ambiguity / caution |
| `--status-error` | `#E28C8C` | `#B83B3B` | Unavailable / error states |

## Typography
- **Telugu:** `Noto Sans Telugu` (Google Fonts / local fallback)
- **English:** `Inter` (Google Fonts / system-ui fallback)
- **Page headings:** 28–32px
- **Section headings:** 18–22px
- **Body text:** 14–16px
- **Calendar dates:** 20–24px (Modern Arabic numerals `0-9`)
- **Tithi labels:** 11–13px

## Layout & Component Rules
- Card radius: `12px–16px` (`rounded-2xl` / `16px`)
- Button radius: `8px–10px` (`rounded-lg` / `8px`)
- Spacing scale: multiples of `4px`
- Desktop left sidebar width: `240px`
- Mobile touch targets: minimum `44px x 44px`
- Animation duration: `150–250ms` (respects `prefers-reduced-motion: reduce`)
- Accessible contrast, keyboard navigation, and visible `#DFBD78` focus outlines.
