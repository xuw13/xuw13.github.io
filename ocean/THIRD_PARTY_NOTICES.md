# Third-party notices

## ascii-sharks

`src/ocean/*` is a vendored, lightly adapted copy of the simulation and ASCII
renderer from **ascii-sharks** by stackedlol:

- Source: https://github.com/stackedlol/ascii-sharks
- License: MIT (see `LICENSE.ascii-sharks`)

Adaptations made here: translucent canvas and per-scheme ink palette, configurable
cell size, torus (wrap-around) world with wrapped body rendering, seam fading for
fish, turn-rate limited steering, and shallow/wide layout tuning.

Everything else in this package is MIT-licensed original work; see `LICENSE`.

## Local portfolio preview

The JavaScript modules in this folder are compiled from the four corresponding TypeScript modules under src/ocean in Timelk/dsh-ascii-sharks, commit b809b5aceafe812d95c2de1222b2ba5d752f1af4. The mount-ocean module adapts the simulation to a single terminal canvas.
