Sifty is a job-sifting tool: a black navigation bar on top, a dark left column with the list or a menu, and a light work area on the right for reading. This system fixes how the surfaces and the **control states** look, so "on", "selected" and "main action" read the same everywhere.

## Three surfaces

| Zone | Token | What lives there |
|---|---|---|
| Header | `chrome` | Stages, the brand in the centre, profile, Settings |
| Left column | `rail` | Vacancy list, search, filters; the Settings menu. **Always dark**, on every page |
| Work area | `card` (white), the **sheet** | Vacancy, Application, profile, Settings |

- Never paint the left column white or the work area black.
- On desktop the page is **one sheet on the black frame**: the dark column flows straight into the light work area, and together they sit 8px in from the header and the window edges with `radius-lg` outer corners. No corner is rounded where the column meets the work area. Pages without a column (profile) use the same sheet.
- No shadows (`shadow-none`), no borders, no divider lines. One divider and the reason checkbox outline are allowed, see Exceptions.

### Exceptions

Each is the owner's own decision and the only place its rule bends. Nothing else may cite them.

- **Company block on the vacancy page** is a band (`band` fill) at the bottom of the right column; on the phone it runs edge to edge. It is the rare standing use of the band and does not count toward "one band in view". Inside it the usual rules apply.
- **Plans on the sign-in page** are two columns parted by a thin line: 1px of `rail-raised`, fading to transparent at both ends; horizontal when the plans stack on the phone. It is a divider, not a border: it never encloses anything.
- **"‹ Profile"** top left on the phone, on a page opened from the Profile sheet (a search profile, Files, Facts and answers), in place of the wordmark, like "‹ Settings".
- **Reason checkboxes on the vacancy page** ("What didn't fit?" under the decision buttons, Inbox and Shortlist). Each reason is a line: the arrow column (→ in `ai-ink` where Sifty suggests the reason, else empty at the same width), the box, the label, the why in `ink-3`, the key at the end. The box is drawn, 18px with 5px corners: unticked a 1.5px inset outline of `ink-4`, the only outline on the sheet; ticked the ON look of a Toggle (`selected-bg`, ✓ and outline in `selected-ink`). Nowhere else.

### No cards

The work area is one **white sheet**. There are **no cards, panels or boxes** on it: no white cards on grey, no tinted panels, no striped boxes. Structure comes from type, spacing and columns only.

- **Sections.** A page is a stack of sections 40–48px apart. A section is two columns: on the left its name (`section`) and one sentence on what it is for (14/20 regular, `ink-3`); on the right its content. On a page with a right column (vacancy, application) the main column is too narrow for that, so its sections stack: name, then content. Two-column sections are for full-width pages (profile, Settings).
- **Rows.** Content is rows of "label — value" (label `ui` in `ink`, value `body` in `ink-2`), 12px apart. Lists of words read as text separated by commas, not as tag clouds.
- **View first, edit on demand.** A section reads as text. Clicking it (or its pencil, shown on hover) opens the edit state for that section or that one item only. Save and Cancel sit at the bottom.
- **Columns.** A page may add a narrow right column for decisions and for what Sifty says (score and key facts on a vacancy, steps of an application, suggestions from files). It stays in place while the page scrolls. When columns hold long lists (facts, saved answers), each column scrolls on its own and loads more as you reach its end.
- **Sub-pages.** A page reached from another one names itself in the title and keeps its parent as a small link above it: "← Senior Data Scientist · Northwind Labs" over "Application".

### The band

The one surface allowed besides the sheet: a strip of `band` (almost white) running edge to edge across its column, **no radius, no margins**. Its column is the work area, or the main column when there is a right column; the band reaches its edges with negative margins equal to the sheet's side padding.

- Use it for a working zone that needs input (a section in edit, the drop zone for files) or a page-wide notice (listing closed, listing changed after you prepared answers).
- Never more than one band in view at a time, never as decoration. The company block is the one standing exception (see Exceptions).
- Fields and buttons on the band are white (`card`), Save included. Save is heavier (600) but not black; the one black button stays the page's main action.

## State language: the main rule

Each kind of control has exactly one "on" look, the same on canvas and in the rail.

| Control | Use it for | Off / not selected | On / selected |
|---|---|---|---|
| **Button** | An action | `tag` on the sheet; `card` (white) on the band | none (pressing leaves no trace) |
| **Button primary** | The main action, one per screen | `primary` (black) | none |
| **Toggle** | An on/off filter: Unread, Fit, Hide expired | `tag` / `rail-raised`, muted text | Green tint `selected-bg` + `selected-ink` + ✓ (rail: `rail-selected-*`) |
| **Segmented** | One of N: tabs, sort, period, Always / Only when stated | `ink-3` text on a `tag` track | Raised segment: `card` (rail: `rail-raised`) |
| **Menu button** | One of many: provider, currency, period | `tag` with a chevron | Opens a dark menu (`ink` background); the current item is white |
| **Switch** | A lasting setting that applies at once | Grey track | `accent-strong` + the word On |
| **Navigation** | Header tabs, menu, list row | `chrome-muted` / `rail-muted` | Header: glow from below. Rail: `rail-raised` |

What follows from it:

- **Black fill = the primary button only.** A selected tab, a selected menu item or an active filter is never black.
- **Green tint = an active filter or setting.** Never use it to mark a selected tab.
- **White raised segment = one choice out of several.** Never use it for filters.
- No checkboxes, no radio buttons and no native dropdowns: use Switch, Segmented or a Menu button (the one exception: the reason checkboxes, see Exceptions).
- **Text fields are white (`card`) on the band.** Never a border to make a field visible. A field that must sit straight on the sheet (a comment box under an answer, a small number in a settings row) takes the `band` fill instead. Focus: the 2px `accent-strong` ring.
- Minor actions (Copy, Refresh, Block company, Original listing) are links or icons, not buttons. Edit and delete are a pencil and a trash icon, shown on hover where a list is long.
- **Two- and four-way choices are Segmented**: a flag on an item in edit (a pasted question Required / Optional); your skill level on a vacancy (Expert / Proficient / Beginner / Don't have).

### Menus, filters, dialogs

- **Dark menu** (what a Menu button opens, and every other menu): background `ink`, container and items `radius-md`, items `rail-muted` text, the current item white **text** with no white fill.
- **Filters** open inline in the rail under the toolbar (rail Toggles, rail Segmented) and push the list down; no white popover. While any filter is on, the Filters control reads ✓, the word Filters and the count as `count` text, all in `rail-selected-ink` on `rail-selected-bg`.
- **Delete confirmation** is inline: a line "Delete <thing>?" with a Danger button (`danger-ink` text) and a quiet Cancel; `danger-bg` only on hover.
- **Dialog**: a white `card` panel with `radius-lg` over a black 40% scrim, no shadow; title `section`; the main action is the primary button, a destructive one the Danger button.
- **Toast** only for a passing Info with an action (Undo): the dark menu surface (`ink`, white text), `radius-md`, the info icon, no border, stripe or shadow. Errors never go to a toast; they appear where they apply.
- **Resizer** between the rail and the sheet: no line at rest or on hover; a 2px `accent` line only while dragging; keyboard focus shows the focus ring.

## Brand

- The mark `assets/Logos/sifty-mark.svg`: a grid of cells sifted from coarse (left) to fine (right). In the header it is 18px tall; the wordmark sits 10px to its right.
- Wordmark `wordmark` (Tiny5): capitals, cap height 18px = mark height. Letters at their natural width. One left-to-right gradient `mark-olive` → `mark-green` → `mark-jade` → `mark-teal` → `mark-blue` runs across the whole word.
- **Collecting wave:** while a collection run is active, a white sheen travels left to right across the mark and the word: a 1.8 s pass, then a 1.4 s pause. At rest the brand never moves. With reduced motion there is no wave.
- The brand is not interactive.

## Header, status bar, sign-in

- **Header**: Settings and the profile are `chrome-muted` like the stages, `chrome-ink` with the glow while their page is open; header labels `ui` at 600. The account email and Sign out live at the bottom of the Settings menu, not in the header.
- **Status bar** (desktop) is chrome: `chrome` tokens, no divider line, counters as `count`, the working dot `accent`, problems in the dark inks (see Colour). Offline is a Retry line, not red.
- **Sign-in** is the one black page. Its main button is the inverse primary (`card` fill, `ink` text); the price is `title` size; the plans are parted by the one allowed divider (see Exceptions).

## Showing data

- **Ordered levels use the weight of text, never a hue.** Skill levels read as rows: Expert in `ink` semibold, Proficient in `ink-2`, Beginner and Don't have in `ink-4`. In edit they become white tags on the band, one row per level, and a click on a tag opens a menu to move or remove it.
- **Fit score.** On the vacancy page the score is a large number (76px, semibold, tabular figures) in dark grey `#3f3f46`, with its band name beside it in light grey (`#9d9da4`, 20px): Excellent fit, Strong fit, Partial fit, Weak fit, Poor fit. Colour is kept for small scores where you compare many at a glance, such as the vacancy list: 85+ `mark-blue`, 75–84 `mark-teal`, 55–74 `fit-partial`, 30–54 `fit-weak`, below 30 `fit-poor`.
- **Key facts** in a right column follow the Rows rule: label `ui` in `ink`, value `body` in `ink-2`.
- **Listing age** in `ink-2`; an old listing (older than the age filter, or 30 days) adds the word "old" in `decide-ink`. Never red.
- **A chosen item in a list on the white sheet** (the profile picker): ✓ in `accent-strong` and the name in `ink` semibold, no fill.
- **AI review lists:** an accepted suggestion fades out (0.4 s) and leaves the list; rejected ones stay, dimmed, below the open ones. The counter counts open items only.
- **Template phrases in a draft**: a wavy underline in `ai-ink` (Sifty points at them). A dismissed role in "Your history" is the word "Dismissed" in `ink-4`.
- **No machine identifiers in the UI:** show the file name and readable references (a page, a section); hide internal ids, UUIDs and content hashes. Admin logs (raw `key=value`) are a tool for the administrator and are exempt.

## Marks: yes, no, unknown

- Three states, everywhere (skills, requirements, key facts): **✓** confirmed yes (`accent-strong`), **✕** confirmed no (`danger-ink`), **no mark** unknown or not answered yet.
- No question mark and no circle around a mark. "Not stated" is said in words (`ink-4`), not with an icon.
- A skill you have below the wanted level, or a fact that fits but is not preferred (Hybrid when you want Remote): ✓ in `warn-ink`. No third mark.
- A "Never" match is a row with ✕ in `danger-ink`.

## Messages

The colour says who acts next. A message is a line of text with its own icon and a title in the kind's ink, so it reads without colour. It sits where it applies (next to the item, in the right column); a page-wide one sits on the band. No striped or tinted boxes.

| Kind | Means | Ink | Examples |
|---|---|---|---|
| **Broken** | Will not pass on its own: fix something | `broken-ink`, warning icon | Provider not logged in, model not available, original file missing |
| **Decision** | Waits for your choice | `decide-ink`, question icon | Profile conflict (Keep current / Use proposed), apply link not resolved, listing expired |
| **Retry** | Did not work this time: try again | `retry-ink`, retry icon | Model timed out, analysis failed, Quick ranking not current |
| **Info** | Something happened, nothing to do | `info-ink`, info icon | Moved to Shortlist |

- An error with an unknown cause is shown as Retry. The web client classifies known causes (`web/src/state/messages.ts`); the backend should eventually send a `retryable` flag.
- Warnings about a listing (possible scam, asks for a fee, complaints) and "Listing expired" or "No longer on the site" are Decision lines. In the rail the same kinds use the dark inks (see Colour).
- A status is a word in its ink, not a pill: "Analyzed" in `accent-strong`, "Not checked" in `ink-4`, "differs from your profile" in `decide-ink`.
- **Red (`danger-*`) is only for destructive actions** and for ✕: deleting a role, a file, a profile.

## Colour

- Text: `ink` primary, `ink-2` secondary, `ink-3` captions and section descriptions, `ink-4` only for non-essential text ("not stated", placeholders).
- In the rail: `rail-ink` and `rail-muted`.
- Brand green `accent` is for the mark, dots and glow. It does not work as text on light; for text and the Switch track use `accent-strong` or `selected-ink`.
- Meaning inks: `accent-strong` (yes, works, ready), `danger-ink` (no, destructive), `decide-ink`, `broken-ink`, `retry-ink`, `info-ink`. They are for light surfaces only.
- **Dark inks** for `rail` and `chrome` (list rows, the status bar, sign-in), each at least 4.5:1 on `rail`, `rail-raised` and `chrome`: `rail-broken-ink`, `rail-decide-ink`, `rail-info-ink`; Retry uses `rail-muted`; ✓ uses `rail-selected-ink`. "No longer on the site" in the list is `rail-decide-ink`.
- **Sifty's voice is `ai-ink`.** Everything Sifty says to you (a reply, a question, "3 to review") is `ai-ink` text with a ✦ before it, straight on the sheet. Text Sifty added to your answer is `ai-ink` too, and so is what the model wrote about a vacancy or an answer (the score reason, "Add: …" notes). `ai-bg` is no longer a panel colour.
- Fit: see Showing data.
- Focus: a 2px `accent-strong` ring.

## Type

- IBM Plex Sans for the whole interface, IBM Plex Mono for numbers and keys (`count`), Tiny5 for the wordmark only.
- `title` for vacancy and page titles; `section` for section names; `heading` for a question, a fact group or an item title; `body` for text and values; `ui` for labels and controls; `small` for meta and sources.
- No uppercase labels in the work area: a group caption is `small` in `ink-4`, sentence case.
- The phone uses the same scale; under 768px `title` drops to 28/34.

## Spacing and shape

- Steps `space-1`…`space-12`. Rows `space-3` apart, sections `space-10`–`space-12` apart; the sheet has `space-11` (44px) top and 64px side padding.
- Radii: `radius-sm` (7px) for a segment inside its track and for tags, `radius-md` (8px) for buttons, Toggles, inputs and menu items, `radius-lg` (14px) only for the sheet's outer corners, `radius-pill` for the Switch. The band has no radius.

## Phone

The same surfaces and states, arranged for one hand. A web app installable on the home screen (PWA) first; a native app later can reuse it.

### Frame

- **Top bar** (`chrome`): left, the wordmark; while Sifty works, a **status** replaces it (a pulsing `accent` dot, what it does and progress: "Collecting · 12 of 40 sources"; tap it to see what runs and pause). Right, the Settings **gear**, lit (`rail` fill) while Settings is open. On a vacancy, "2 of 171" sits before the gear, counted in the current, filtered list.
- **Tabs** at the bottom, on **every** screen: Inbox, Shortlist, Archive, Profile. Icon over label; the active tab is `chrome-ink` with an `accent` line and glow above it; counts are small, top right of the icon. Tapping the active tab returns to its list.
- **No back buttons** in tab screens: the tabs are the way back. Only a page **inside Settings** gets "‹ Settings" top left, in place of the wordmark, and a page opened from the Profile sheet gets "‹ Profile" (see Exceptions).
- No background-work bar: the status in the top bar replaces it.
- The list is `rail`; everything else is the white sheet with `radius-lg` top corners.

### Profile tab

Opens a **sheet above the tabs** (no new screen): name, then the search profiles (tap to switch; a gear on each opens that profile's settings: goals, search, money, skills, experience), "+ New profile", then what all profiles share (Files, Facts and answers). Settings and Sign out are not here.

The Profile sheet and the status sheet stay white: they hold content, not a menu. Dark sheets are for menus only.

### Settings

One flat list, no groups: Sources, Blacklist, Models, Vacancy page; then the account rows (Change password, Connect or Disconnect a provider, the login) and Sign out. Models only says which model does what. There is no keys page: a member's key stays in the Sifty extension, the instance's keys on the server.

### Vacancy

- Scroll up and down to read; the listing text is at the very bottom.
- **Swipe left: Dismiss. Swipe right: Select.** The sheet slides with the finger, no tilt and no shadow; the revealed area is `paper` (its one use) with the decision as a word: "✕ Dismiss" in `danger-ink`, "✓ Select" in `accent-strong`. Past a third of the width, or on a fast fling, it goes and the next vacancy is in place. "Dismissed · Undo" shows above the tabs for a few seconds.
- No Dismiss / Select buttons. A first-time hint on the sheet ("‹ Dismiss … Select ›", `ink-4`); each side disappears after one swipe that way.
- **↑ / ↓ arrows** bottom right of the sheet, above the Profile tab: previous / next without deciding. `tag` fill, 40px.
- In Shortlist only "Not for me" is a swipe; Apply is a button, because it starts an application.
- Swipes start at least 20px from the screen edge (the system back gesture owns the edge). Every swipe action is also an accessibility action for screen readers.

### Touch

- Targets at least 40×40px, even for small text actions ("Yes · No" on a requirement).
- Menus open as dark sheets or menus near the finger, never at the top of the screen.
- The large score's light label is decorative; screen readers read "62, partial fit".

## Interface copy

- English, sentence case: "Collect jobs", "Hide expired", "Not stated".
- Show unknowns explicitly ("Not stated", "Not scored"); never invent values.
- A button names its action with a verb.
