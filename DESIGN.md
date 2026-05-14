---
name: Pierre Compact Diff Workspace
colors:
  page: '#050505'
  text: '#EEEEEE'
  muted: '#A5A5A5'
  muted-strong: '#CFCFCF'
  panel: '#181818'
  panel-strong: '#020202'
  panel-soft: '#242424'
  border: '#2A2A2A'
  border-soft: '#1F1F1F'
  active: '#2698FF'
  button: '#101010'
  danger: '#FF4D5A'
  danger-soft: 'rgba(255, 77, 90, 0.24)'
  danger-text: '#FFD0D0'
typography:
  workspace-title:
    fontFamily: JetBrains Mono
    fontSize: 19px
    fontWeight: '500'
    lineHeight: 23px
  body-sm:
    fontFamily: Geist
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 18px
  section-label:
    fontFamily: Geist
    fontSize: 13px
    fontWeight: '600'
    lineHeight: 16px
  control:
    fontFamily: Geist
    fontSize: 14px
    fontWeight: '700'
    lineHeight: 14px
rounded:
  sm: 5px
  md: 7px
  lg: 10px
spacing:
  unit: 4px
  page-x: 24px
  page-x-mobile: 10px
  top-offset: 50px
  max-width: 1200px
---

## Brand & Style

The interface is a compact diff workspace, not a landing page. It should feel like an app screen captured mid-review: quiet black page, a thin top divider, a small theme segmented control, a workspace header, and the diff editor immediately below.

Avoid marketing navigation, hero copy, oversized titles, decorative icons, and product-page spacing. The screen should prioritize the working directory and diff content above all else.

## Colors

Use `#050505` as the page base. Panels sit only slightly above it: `#181818` for the workspace header and `#020202` for the editor body. Borders are subtle charcoal lines, normally `#2A2A2A` or `#1F1F1F`.

The only shell accent is the slim active blue line (`#2698FF`) above the editor. Diff additions, removals, and syntax colors remain owned by the embedded Pierre diff renderer.

## Typography

Use Geist for UI labels and controls. Use JetBrains Mono for the working directory label so it feels like a path or command prompt. Text should be small and utilitarian: 13px to 19px, never hero-sized.

## Layout & Spacing

The app is centered in a `1200px` canvas with `24px` page padding. A top border spans the canvas, followed by about `50px` of breathing room before controls. The theme toggle sits above the workspace card, aligned left.

The workspace card contains a header about `80px` tall. The path block sits on the left in a dark inset rectangle, with the change count underneath. Actions sit on the right. The diff editor is attached directly below the header, with no landing-page gap.

## Elevation & Depth

Depth is flat. Use borders and tonal contrast only. No shadows, gradients, glows, or decorative backgrounds. The editor should feel inset and functional.

## Components

- **Theme Toggle:** A compact two-segment pill with Light and Dark labels. Dark is visually active in the dark shell.
- **Workspace Header:** Contains `working dir path`, a change summary, and compact actions. The path uses an inset `#111111` rectangle.
- **Editor Frame:** Attached to the workspace card. A short blue top rule indicates active editor focus.
- **Section Headers:** Small file/status labels above rendered diff blocks.
- **Diff Renderer:** Keep Pierre diff themes untouched. The shell frames the renderer but must not override its line colors or syntax palette.
- **Mobile:** Keep the same app structure, reduce outer padding, stack header actions under metadata, and preserve immediate access to diff content.
