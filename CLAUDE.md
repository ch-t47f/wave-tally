## Design system

This project uses the Wave Tally design system in `design/wave-tally-design-system/`.

The design system is private (github.com/ch-t47f/wave-tally-design-system) and git-ignored here. Clone it into
`design/wave-tally-design-system/` before UI work. The app uses copies of `tokens.css` and the logo SVGs
(`apps/web/app/tokens.css`, `apps/web/public/brand/`, `apps/web/app/icon.svg`); after the design system changes,
run `npm run sync-design` to refresh them. Never commit the brand book itself to this public repo.

- Read `design/wave-tally-design-system/README.md` before any UI work. It is the brand book (logo, colour, type, texture, data viz, voice, layout).
- Read `web-and-mobile.md` for breakpoints, navigation, share cards and native app notes.
- Use the CSS custom properties and text-style classes in `tokens.css` (`--glass`, `--ink`, `--signal`, `.display-l`, `.body`…). Never hard-code hex values. `tokens.json` is the source of truth.
- Logos live in `assets/logos/`. Use the SVG files as they are; never redraw the board rack mark.
- Each folder in `components/` has a `README.md` (usage rules) and a `preview.html` (reference markup). Match them when building those components.
- Fonts: Londrina Solid 900 (display, caps only), DM Sans 400/600 (text), DM Mono 500 (data), all from Google Fonts.
