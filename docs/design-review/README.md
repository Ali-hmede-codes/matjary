# Shop design review

The Shop design tab was rendered at 1440×1000 and 390×844 with realistic mock
store data so the whole page, its advanced panel and the sale form could be
reviewed without signing in. The screenshots below are from that render.

## What was wrong

At first load the original page showed **5 setting cards plus Advanced**, 96
visible controls (87 buttons, 2 selects, 6 inputs, 1 disclosure) and about
3,600 characters of helper copy. It was 2,387 px tall on desktop and 4,173 px on
a phone. A new owner had to answer every technical question before saving
their first change:

- 16 post layouts and 24 section layouts, with a separate "rhythm" model and
  per-section overrides
- 8 fixed palettes, 5 typefaces, 6 category card styles, 5 cover layouts, 17
  cover edges, 4 corner styles and 3 spacings
- a 1,147 px-tall sale form with 3 coupon designs and a six-sticker preview
- no way to choose their own colors: the eight palettes were fixed, and the
  shop's main color was hidden in the Store editor

The title also said "Choose your layouts" even though the page controlled
colors, type, sale and category cards too. On phones the live preview came
after all of the controls and the sidebar save bar overlapped the preview.

| Before: desktop | Before: mobile |
| --- | --- |
| ![Before on desktop](before-desktop.png) | ![Before on mobile](before-mobile.png) |

![Before: open sale form](before-sale-open.png)

## What changed

The Shop design page now opens in **Simple** mode, built around the owner's
own colors:

- **Four real color pickers**: main color, background, text and accent. Any
  color can be chosen, not just one of eight palettes.
- **Five font styles and four corner styles**. Together with the colors that is
  13 choices in the simple card.
- The live preview updates as each color, font or corner is picked. Save and
  Undo sit in the same panel as before.
- **Fine-tune** still holds every original control: post layouts, section
  layouts, sale, category cards, palettes, cover styles, spacing and product
  details. Nothing was removed. Choosing a palette there replaces the custom
  colors, and the palette list makes that clear.
- Custom colors are saved in the design settings as six-digit hex values and
  drive the real storefront tokens (background, text and accent) as well as the
  sale-label colors. The main color updates the shop's own primary color.
- Removing the custom design stays in Fine-tune. It clears the design but keeps
  a saved main color. On narrow screens the duplicate sticky save bar was
  removed; the fixed Save / Undo / Preview bar appears while there are changes.
- Copy now explains the simple page and points to Fine-tune for the rest.

Measured on the same store and viewport:

| | Before | After (Simple) |
| --- | ---: | ---: |
| Visible controls | 96 | 27 |
| Desktop page height | 2,387 px | 1,052 px |
| Mobile page height | 4,173 px | 1,878 px |
| Helper text in the studio | ~3,600 chars | ~900 chars |

The Fine-tune view still has all **98** controls, so advanced users keep every
option. The main page no longer shows ready-made looks or asks the owner to
pick a preset.

| After: custom colors on desktop | After: the simple card |
| --- | --- |
| ![After: Simple mode](after-desktop-simple.png) | ![After: simple controls](after-simple-card.png) |

| After: Fine-tune on desktop | After: custom-color note in Fine-tune |
| --- | --- |
| ![After: Fine-tune mode](after-desktop-finetune.png) | ![After: palette note](after-finetune-style.png) |

![After: Simple on mobile](after-mobile-simple.png)

## Verified flows

With the local API mocked, selecting custom colors, a font and corners changed
the preview tokens immediately. Saving sent the custom colors and the new main
color, and reloading restored all four color pickers, the font and the corners.
Changing only a page color did not rewrite the shop's main color. A shop that
still uses the classic look showed the classic notice, saved its first custom
color correctly, and removing the custom design returned to the classic look
without clearing the saved main color.

Frontend: 127 unit tests pass, typecheck passes, formatting passes, production
build passes.

Backend: 416 unit tests pass, typecheck passes, formatting passes, production
build passes. Custom colors are validated as six-digit hex values at the API
boundary and sanitized before they reach the design JSON. No database migration
is needed because the design is already a JSON column.

## Suggested next steps

1. **Warn about hard-to-read combinations.** Now that any text and background
   colors can be chosen, a small contrast warning when they are too close would
   prevent an unreadable shop page.
2. **Add a hex input beside each picker.** The native color picker already
   allows exact colors, but an editable text field would make copying a brand
   hex code easier.
3. **Thin out Fine-tune.** 16 post layouts and 24 section layouts are still a
   lot even behind a tab. Show the common choices for the shop type first and
   put the rest under "More layouts".
4. **Give the sale its own smaller flow.** Its form is still 1,147 px when
   opened and mixes campaign settings with design settings.
