# Integrated games

Eight small games with no clock to beat, in one web page:
Pressure wall, Past self, Fill the wall, Brick bounce, Slime lab, Recycle sort, Marble pipes and Drive around.

## Playing

Open `index.html` in a browser, or host the folder on any static web host such as GitHub Pages.

## How it is built

- Plain HTML, CSS and JavaScript. There is no build step.
- `index.html` is the menu and the shell every game runs in.
- `games/` holds one file per game.
- `background.js` draws the moving backdrop.
- `lib/three.min.js` is three.js (r128, MIT licence), used for the 3D road in Drive around.
