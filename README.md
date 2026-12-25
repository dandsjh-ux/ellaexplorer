# Ella - Mystery Hunter

Five spooky, kind stories for children who are starting to read (Year 1). First person, cel shaded, made with three.js. There is no voice: the teacher or the class reads the words aloud.

**To play:** open `index.html` (double click). It is one file and works without the internet.

1. The House That Moves  2. The Strange Forest  3. The Empty Fun Park  4. The School at Night  5. The Cave of the Cat

- Click the ground to walk there. Drag to look round. The arrow keys or arrow buttons walk and turn.
- Click a gold dot, or the thing with the gold line, to walk to it and read about it.
- Paw button: gold paw prints show the way. Book button: the words found so far, with pictures.
- The arrow on the card, Space or Enter turns the page. Click a word on the card to mark it.
- Menu button (or Esc): jump to any part of the story, turn the sound off, choose big or small scares.
- The game remembers where you stopped.

## For changes
`npm install`, then `node tools/build.mjs` writes `index.html`. `node tools/build.mjs --serve` shows it at http://localhost:8820.
Stories are in `src/chapters/`, the words in `docs/STORIES.md`, how to build a chapter in `docs/GUIDE.md`. Tests: `node tools/run.mjs play house` (a bot plays the story) and `tools/t-real.mjs` (mouse, keys, touch).

Fonts: Andika and Londrina Solid (SIL Open Font License). three.js (MIT). All sounds are made in code.
