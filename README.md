# Engineering Improv

A static website for hosting an Engineering Improv session. Roll the dice to combine an action and a topic.

## Local preview

From the project directory, run:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000/ in your browser. Press Ctrl+C in the terminal to stop the server.

## Customize

Edit the action and topic lists in `index.html`. Each `<li>` is one equally likely die face. Replace the host and contact placeholders in the same file. Appearance is in `style.css`; navigation and dice logic are in `script.js`.

## GitHub Pages

In the repository settings, open **Pages** and deploy from the `main` branch and `/ (root)` folder. The site uses relative asset paths and works at a repository subpath.

The dice use a locally stored copy of Phaser 4.3.0 (MIT license; see `PHASER-LICENSE.txt`). The game uses the Canvas renderer and works without WebGL. If Phaser is unavailable, dice results fall back to text.
