# Ali Pitres — portfolio

Personal portfolio. The home page is one scroll-driven 3D descent: orbit (the eclipse star over night-side
Earth), sky (the essay, falling through cloud), studio (NOID) and abyss (the ARGO hull, down to the floor
of the Hranice Abyss). NOID and ARGO each have a full case-study page, and there is a bench gallery.
Built with Next.js (App Router), TypeScript, Tailwind CSS and three.js.

## Run it

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

Production build, the way it will be served:

```bash
pnpm build
pnpm start
```

`pnpm lint` and `pnpm typecheck` should both pass before you push.

## Where things are

| What | Where |
| --- | --- |
| Project text, the essay, image lists | `src/content/*.ts` |
| Images used by pages | `src/assets/` (imported, so a missing file fails the build) |
| Videos, the hull model, logos | `public/media`, `public/models`, `public/logos` |
| Pages | `src/app/` |
| Shared pieces (header, footer, lightbox, players) | `src/components/` |
| Colours, type and layout tokens | `src/app/globals.css` |
| Home descent, the 3D engine | `src/lib/journey/` (`index.ts` plus one file per layer) |
| Home descent, text and frame | `src/app/page.tsx`, `src/components/journey.tsx` |
| Textures and the film loop for the descent | `public/journey/` |
| ARGO hull inspector (three.js) | `src/lib/hull-scene.ts`, `src/components/hull-viewer.tsx` |

Each case-study page picks one surface with `<Page theme="site | noid | argo">`. The header, rules and
focus rings read the same colour variables, so a new page only has to choose a theme. The home page is
different: each of its sections sets its own `data-theme`, and the fixed header and gauge follow whichever
layer is on screen.

### How the descent works

`src/app/page.tsx` is ordinary HTML: four tall sections marked `data-layer`. A section's height is how long
that layer lasts, so adding text to a section makes its layer longer. Behind them `<Journey>` runs one
fixed WebGL canvas. `src/lib/journey/index.ts` works out which section is under the middle of the screen
and how far through it you are (`t`, 0 to 1), and hands that to the matching world (`orbit.ts`, `sky.ts`,
`studio.ts`, `abyss.ts`), which moves its camera and objects. To change what a layer does, edit its file;
each `update()` reads top to bottom as "at this point in the scroll, this is where things are".

Things to try on the page: move the pointer (it steers the light, and in the dark water it aims a dive
lamp), click anywhere in the abyss (a sonar ping shows the hull's mesh), and use the rail on the right to
jump between layers. Without WebGL the sections fall back to solid backgrounds and a still of the eclipse.

## Editing content

The portfolio's content (project text, image lists, the essay, the contact address) lives in
`src/content`. Edit the file, save, done. Short interface labels such as link text sit in the page or
component that uses them.

- **Gallery entry**: drop the photo in `src/assets/gallery/`, import it in `src/content/gallery.ts` and add
  an entry at the top of the list. Set `project: "argo"` to also show it on the ARGO page.
- **ARGO challenge or design pass**: add an object to `challenges` or `designs` in `src/content/argo.ts`.
- **NOID image**: import it in `src/content/noid.ts` and add a plate (`image`, `alt`, optional `caption`
  and `span`) to a chapter.
- **New project**: until there is something to show, add it to `studies` in `src/content/projects.ts`; it
  is listed in the studio layer of the home page. A full case study needs its own page in
  `src/app/projects/<slug>/page.tsx` (copy the ARGO or NOID page as a start) and a link to it from
  `src/app/page.tsx`.
- **Contact**: the address is in `src/content/site.ts`.

## Updating the ARGO hull

The viewer loads `public/models/argo-hull.glb`. To replace it with a new CAD export (binary STL):

```bash
pnpm convert-model path/to/V0P6.stl public/models/argo-hull.glb
```

The script welds, simplifies and compresses the mesh (the 5 MB v0.5 STL becomes about 200 KB). Then update
`hull.version` and `hull.size` in `src/content/argo.ts`. The same model is used in the home page's abyss
layer. The still shown on the ARGO page while the model loads is `src/assets/argo/hull.webp`; re-capture
it if the shape changes a lot.

## Deploying

Any Next.js host works. On Vercel, import the repository and deploy; no configuration is needed.
Elsewhere, set `SITE_URL` (for example `https://example.com`) so link previews point at the live address.

## Notes

- The previous SvelteKit version of this site, with all of its source renders and experiments, is in the
  git history before the `nextjs-rewrite` branch.
- The night-side Earth texture is from Solar System Scope (CC BY 4.0) and is credited at the foot of the
  home page. Keep that credit if you keep the texture.
- Neue Metana (`src/fonts/`) is a licensed typeface. Check that your licence covers web use.
