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

### Simple mode

The Shop design page now opens in **Simple** mode, built around the owner's
own colors:

- **Four real color pickers**: main color, background, text and accent. Any
  color can be chosen, not just one of eight palettes.
- **Five font styles and four corner styles**. Together with the colors that is
  13 choices in the simple card.
- The live preview updates as each color, font or corner is picked. Save and
  Undo sit in the same panel as before.
- Custom colors are saved in the design settings as six-digit hex values and
  drive the real storefront tokens (background, text and accent) as well as the
  sale-label colors. The main color updates the shop's own primary color.
- Removing the custom design stays in Fine-tune. It clears the design but keeps
  a saved main color. On narrow screens the duplicate sticky save bar was
  removed; the fixed Save / Undo / Preview bar appears while there are changes.

Measured on the same store and viewport:

| | Before | After (Simple) |
| --- | ---: | ---: |
| Visible controls | 96 | 27 |
| Desktop page height | 2,387 px | 1,052 px |
| Mobile page height | 4,173 px | 1,878 px |
| Helper text in the studio | ~3,600 chars | ~900 chars |

| After: custom colors on desktop | After: the simple card |
| --- | --- |
| ![After: Simple mode](after-desktop-simple.png) | ![After: simple controls](after-simple-card.png) |

![After: Simple on mobile](after-mobile-simple.png)

### Fine-tune

Fine-tune used to open every detailed control at once: **98 visible controls
and 2,493 px** of page. It is now a six-row menu with plain descriptions and
the current value on each row. Opening a row shows only that row's controls and
closes the previous one. The jump strip is gone.

- **Post layout** shows six common layouts first and puts the other ten behind
  "Show all 16 layouts".
- **Finishing touches** shows six common cover edges first and puts the other
  eleven behind "Show all 17 cover edges". "Cover layout" became "Header
  layout", and "Cover style" became "Cover edge".
- **Sale** shows the essentials first: on/off, what it applies to, discount and
  end date. Coupon title, note, design, coupon preview, category stickers and
  the cart explanation are under "More sale options". When enabled, the section
  is 443 px instead of 1,147 px.
- **Category cards** shows card style and "Show category pictures". The
  "Learn more" link toggle, the two-tone name toggle and the picture link are
  under "More card options".
- **Colors & fonts** keeps the ready palettes and fonts, and explains when a
  palette will replace custom colors.
- Labels were simplified: "Shop sale" became "Sale", "Colors & type" became
  "Colors & fonts", and "Advanced" became "Finishing touches".

Nothing was removed: every original control is still available, either by
opening its section or by using the "Show all" control.

| Fine-tune | Before this pass | Now |
| --- | ---: | ---: |
| Visible controls when it opens | 98 | 21 |
| Desktop page height | 2,493 px | 1,085 px |
| Mobile page height (all rows closed) | — | 1,709 px |
| Sale section when enabled | 1,147 px | 443 px |

| After: Fine-tune menu | After: Post layout |
| --- | --- |
| ![After: Fine-tune menu](after-finetune-menu.png) | ![After: post layouts](after-finetune-posts.png) |

| After: Sale | After: Finishing touches |
| --- | --- |
| ![After: sale](after-finetune-sale.png) | ![After: finishing touches](after-finetune-finishing.png) |

![After: Fine-tune on mobile](after-finetune-mobile.png)

## Verified flows

With the local API mocked, selecting custom colors, a font and corners changed
the preview tokens immediately. Saving sent the custom colors and the new main
color, and reloading restored all four color pickers, the font and the corners.
Changing only a page color did not rewrite the shop's main color. A shop that
still uses the classic look showed the classic notice, saved its first custom
color correctly, and removing the custom design returned to the classic look
without clearing the saved main color.

In Fine-tune, opening each row closed the previous one. The Posts row showed six
layouts until "Show all 16 layouts" was used, and Finishing touches showed six
cover edges until "Show all 17 cover edges" was used. Enabling a sale kept the
advanced fields hidden until "More sale options" was opened, and the preview
and sticker samples still rendered inside it.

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
3. **Simplify the remaining fine-tune controls.** The per-section custom layout
   list and the 24-option section layout selects are still detailed once opened.
4. **Separate the sale from visual design.** Its advanced options are now tucked
   away, but a dedicated Sale screen would keep campaign work out of the design
   page entirely.
