/**
 * @file   apps/web/src/styles.ts
 * @module web
 * @brief  The design system the player client loads: the kit's, then the game's, in this order.
 *
 * Responsibility: load the design system (the shared fonts, tokens and motion of @seasonal/kit, then the
 *                 game's own tokens, the kit's shell controls, header, call slot, result frame, season
 *                 icons and base components, the game's base styles and key-moment motion from @sbr/ui)
 *                 and the Test a match's motion styles. One list for the live page (./main) and the
 *                 screen bench's page (./bench/main), so a recorded screen is drawn in the same look.
 * Depends on:     @seasonal/kit (CSS), @sbr/ui (CSS), ./motion.css
 * Used by:        ./main, ./bench/main
 * Spec:           docs/spec/01-game-design.md §13; docs/spec/15-implementation-plan.md WP-12
 */
// The kit's shared fonts, tokens and motion first; the game's own files after them win.
import '@seasonal/kit/fonts.css';
import '@seasonal/kit/tokens.css';
import '@sbr/ui/tokens.css';
// The kit's shell controls and its header (./shell/Header) with its rules and looks.
import '@seasonal/kit/shell.css';
// The readable floors and the 24 px least target, which the base components use (K33).
import '@seasonal/kit/fit.css';
import '@seasonal/kit/header.css';
import '@seasonal/kit/dock.css';
// The box that scrolls: the lists and columns (./shell/DockedChat).
import '@seasonal/kit/scroll-box.css';
// The dock's call slot (the website's shared call, ./shell/DockedChat).
import '@seasonal/kit/call.css';
// The result's frame (the final placement, ./components/FinalPlacement), the season icons and
// the base components: buttons, panels, fields, chips (K95).
import '@seasonal/kit/frames.css';
import '@seasonal/kit/seasons.css';
import '@seasonal/kit/components.css';
// The frameless look's glossy ball and caption (K146, K147; kit v0.55.0).
import '@seasonal/kit/ball.css';
import '@seasonal/kit/plain.css';
import '@sbr/ui/base.css';
import '@seasonal/kit/motion.css';
import '@sbr/ui/motion.css';
import './motion.css';
// Bingo's one type scale and no frames, after the kit's CSS (owner decision of 2026-12-06).
import './typeScale.css';
import './frameless.css';
import './thinScrollbars.css';
