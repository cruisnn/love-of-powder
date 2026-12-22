# Love of Powder

Bringing powder to the people since 2018. This is the Love of Powder website: a snowfield you can carve, a passport for the resorts you've skied, a trail sign maker and a screening room for Blaize Kelly's Hokkaido films.

It is plain HTML, CSS and JavaScript. There is nothing to install or build.

## See it on your computer

Open `index.html` in a browser, or run a small local server from this folder:

```
python -m http.server 8000
```

Then visit `http://localhost:8000`. A local server is the better choice, because YouTube's player can refuse to run from a file on disk.

## What's in the folder

| File | What it does |
| --- | --- |
| `index.html` | The page, its words and the link preview details |
| `styles.css` | Colours, type, layout and the three moods |
| `app.js` | The slope, gondola, passport, compass, sign maker, films and notebook |
| `brand-guide.html` | The brand guide as a page |
| `BRAND-GUIDELINES.md` | The brand guide as a document |
| `assets/` | The official logo files |
| `.nojekyll` | Tells GitHub Pages to serve the files exactly as they are |

## Making changes

- **Words:** edit them in `index.html`. The "Our story" section is Marlene's own writing, so check with her first.
- **Headline:** change the `h1` in `index.html` and `DEFAULT_HEADLINE` in `app.js` so the two match.
- **Resorts:** add a line to `RESORTS` in `app.js`: short id, name, place, region, high point in metres, note. Regions are `japan`, `namerica`, `europe` and `ausnz`.
- **Films:** add a line to `FILMS` in `app.js`: YouTube id, title, running time, place, category. Categories are `movies`, `storm`, `trees` and `backcountry`.
- **Colours:** they sit at the top of `styles.css`, with a matching list called `C` in `app.js` for the drawn scenes. The one colour from outside the brand palette is the green on the Green Cruiser trail symbol, because a green run has to be green.

## What gets saved, and where

Stamps, added resorts, the chosen mood, the headline and notebook notes are kept in the visitor's own browser. Nothing is sent anywhere. Clearing the browser's data clears them, and they don't follow you from phone to laptop. The notebook's copy button is how Marlene's ideas get from her phone into a message.

The page does load fonts from Google and film pictures from YouTube. The YouTube player only loads when someone presses play.

## Good to know

- On a phone, a tap sends a skier down the slope and a sideways swipe carves. Scrolling up and down works as usual. "Carve by hand" holds the page still so you can draw in any direction.
- Some in-app browsers block downloads, so a finished sign is always shown as a picture you can press and hold to save.
- If someone's device asks for reduced motion, the falling snow and long animations are switched off.
- High points are rounded from published figures. Check them with the resort before using them anywhere official.
