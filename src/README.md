# 3D scene

`scene.js` is the source of the 3D stack on the home page. The site loads the bundle in `js/scene.js`, so rebuild it after a change, in a copy of this folder outside the repo (a `package.json` in the repo root would make Vercel run a build):

    npm install three@0.187.0
    bun build scene.js --minify --format=esm --outfile=/path/to/portfolio/js/scene.js

`img/stack.webp` is the still picture shown while the scene loads, or when WebGL is unavailable.
