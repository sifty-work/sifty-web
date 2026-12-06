# Layout

The page is a black frame (`chrome`) with one sheet on it.

- The header sits on the frame. Below it, the sheet is inset 8px from the header and the window edges.
- The sheet is the dark column (`rail`) flowing straight into the white work area (`card`). Only its outer corners are rounded (`radius-lg`); there is no corner and no line where the column meets the work area.
- **No cards on the work area.** Sections are separated by space; a section is its name and a sentence on the left, rows on the right.
- An optional narrow right column holds decisions and what Sifty says; it stays in place while the page scrolls.
- One band (`band`, edge to edge, no radius) may appear for a section in edit or a page-wide notice.
- Pages without a column (profile) use the same sheet, all four corners rounded.
- On phones the frame and the inset are dropped: the column and the work area stack edge to edge.
