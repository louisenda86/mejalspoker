# Dead man's table

A poker site drawn like an engraving, live in 3D. Plain files: serve the folder and open `index.html`.

- `js/burin.js` the engraving renderer. `js/stage.js` cameras, light, things you can press. `js/shape.js`, `js/props.js`, `js/cast.js`, `js/guests.js` (Juno, Coco and Hana), `js/smoke.js`, `js/board.js` what is on the stage.
- `js/palettes.js` the five sets of colours. To add one, copy an entry.
- `js/scene-him.js`, `js/scene-her.js` the two 30 second loops. `js/scene-table.js` the table you play at.
- `js/poker.js` rules, opponents and coach, with no drawing. `js/game.js` plays them through the table.
- `js/words.js` every page of text. `js/tools.js` the small calculators in the pages. `js/main.js` pages, controls, input.
- `js/sound.js` music and every noise. `js/record.js` writes the MP4.
- `forge/` sculpts the figures into `models/`: `node forge/bake.mjs`, with `cast` or `guests` after it for one pack.
- `test/` rules, whole games, the page and the films. See the first line of each file.

Music: Lofi Study and Good Night by FASSounds, from Pixabay. Fonts and libraries keep their licences beside them.

## Decks and desk mode

- `js/decks.js` lists the thirteen decks. Each is one picture, `cards/<id>.webp`, 8 across and 7 down: card n in place n, the back in place 52. `cards/small.webp` has the 13 courts over the 13 backs.
- `js/paint.js` paints the chosen deck over the engraved cards on the 3D table.
- `js/desk.js` and `desk.css` are the flat game inside the computer. It reads the same game as the 3D table. `cast/<palette>.webp` holds the six flat players in three moods.
- `board/` draws the decks: `board/art/` holds the drawings, `node board/pack.mjs` packs them into `cards/`. Its pictures are left out of the repository because the scripts make them again.

## Run it

Serve the folder with any static server, for example `python3 -m http.server`, and open the address it prints. Opening `index.html` straight from disk does not work, because browsers block modules there. There is nothing to install or build. The tests and drawing scripts need Node and Playwright.
