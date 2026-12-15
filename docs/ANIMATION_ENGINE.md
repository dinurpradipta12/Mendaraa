# Animation Engine — Mendaraa Invitation

Implemented in `src/core/animation/engine.ts` and `src/features/editor/AnimationTimeline.tsx`.

## Capabilities
- **Triggers**: `entrance`, `exit`, `loop`, `hover`, `scroll`, `click`.
- **Presets**: `none`, `fade`, `slide-up`, `slide-down`, `slide-left`, `slide-right`, `zoom`, `scale`, `rotate`, `bounce`, `reveal`, `blur`, `parallax`, and `custom` multi-step keyframes.
- **Properties**: `durationMs`, `delayMs`, `easing`, `direction`, `repeat` (count or `'infinite'`), `playbackSpeed`, and custom `KeyframeStep[]` (`offset`, `opacity`, `translateX`, `translateY`, `scale`, `rotate`, `blur`).
- **Execution**: Uses the Web Animations API (`Element.prototype.animate()`) targeting compositor-friendly properties (`opacity`, `transform`, `clip-path`).
- **Timeline Editor**: Displays all animated layers on the active page along a 5-second visual track ruler with live delay editing and one-click replay preview.

## Accessibility (`prefers-reduced-motion`)
- `prefersReducedMotion()` checks `window.matchMedia('(prefers-reduced-motion: reduce)')`.
- When reduced motion is active, looping/spatial transforms are suppressed and entrance animations degrade to a brief opacity settle so elements always remain visible in their final state.
- Page background animations (`ken-burns`, `subtle-float`) are scoped inside `@media (prefers-reduced-motion: no-preference)`.
- Auto-playing galleries and sliders include explicit Pause/Play controls (WCAG 2.2.2).
