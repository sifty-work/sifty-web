# Toggle

Switches a filter on or off and keeps that state visible: Unread, Fit chips, Hide expired, Remote, Web3.

- Off: `tag` (rail: `rail-raised`), muted text.
- On: green tint `selected-bg` + `selected-ink` and a ✓ (rail: `rail-selected-bg` + `rail-selected-ink`). The check mark is required, so the state reads without colour.
- Never black and never white when on: black means the main action only.
- The Filters button behaves as a Toggle when filters are active: green, with a count.

The consumer provides: label, `aria-pressed`, handler.
