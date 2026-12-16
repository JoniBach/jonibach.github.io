# jonibach.github.io

James Crook's portfolio: https://jonibach.github.io/

Every word and picture on it is drawn as a grid of dots by
[dot-screen](https://github.com/JoniBach/dot-screen). Underneath the dots is ordinary HTML, so the
keyboard, screen readers and search engines work as on any page.

| File | What it is |
| --- | --- |
| `site.json` | The whole site: its pages, words, links and theme. Edit this. |
| `index.html` | Built from `site.json`. Every page's words are in it. Do not edit by hand. |
| `build.mjs` | Builds `index.html`, and refuses if the accessibility audit finds a fault. |
| `dot/` | A copy of the dot-screen scripts the page loads (MIT, see `dot/LICENSE`). |
| `assets/` | The portrait. |

## Change it

Edit `site.json`, then:

```sh
npm install --no-save playwright-core   # once; the build drives your installed Chrome
node build.mjs
```

Commit and push to `main`; GitHub Pages serves the root of this branch.

The build checks every page against WCAG 2.2 at level AAA with dot-screen's audit (contrast,
target sizes, names, headings, movement and more) and stops if anything fails.

The site this replaced, a React app from 2022, is in this repository's history and on the
`gh-pages` branch.
