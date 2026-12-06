# Button

An action: something happens when you press it (Select, Dismiss, Save, Collect jobs, Check).

- **Primary** (`primary` / `on-primary`): one per screen, the main action. The only black fill in the product.
- **Secondary** (`tag`, text `ink`): every other action. On the band it is white (`card`) instead.
- Radius `radius-md` (8px), label in `ui`.
- **Quiet**: Cancel and minor actions, as text with no fill. Very minor actions (Copy link, Refresh, Block company) are links.
- **Danger**: deletion. `danger-ink` text, `danger-bg` only on hover.
- Pressing never changes how a button looks afterwards. If something stays switched on after the press, it is a Toggle, not a Button.
- A keyboard shortcut goes in `.sf-kbd` inside the button.

The consumer provides: label, handler, `disabled`.
