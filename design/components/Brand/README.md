# Brand

The Sifty mark plus the wordmark, centred in the header. It is not interactive.

- **Mark**: `assets/Logos/sifty-mark.svg`, 18px tall, colours fixed.
- **Wordmark** (`wordmark`, Tiny5): capitals, cap height 18px. Letters at their natural width. One gradient `mark-olive` → `mark-blue` spans the whole word.
- **Collecting wave**: while a collection run is active, a white sheen moves left to right across mark and word, a 1.8 s pass, then a 1.4 s pause. At rest nothing moves. No wave with `prefers-reduced-motion`.
- The consumer provides only whether a collection is running.

Source: `frontend/Brand.tsx`.
