# mh-diorama

An interactive pixel-art diorama of the Wafer Sort lot flow, in three.js. Add a lot and the people carry it through the route: Die Bank → lot check → Ricmar → rack → tester → N2 → Check Map → visual / QA → Die Bank. Three MH (cap colour = who), one operator; a bubble shows what each person is doing, the side panel shows every lot's step.

**The timing is illustrative only** (the page says so). It is a picture of the flow, not a measurement; never put real-looking times or KPIs into it.

It is here for two reasons: the film's 3D floor uses its engine (`src/core/` and the people model in `src/scene/`, copied to the film as `src/engine/`), and it is a small, complete example of the diorama playbook (https://github.com/sloemo01/diorama, MIT: `setup.sh` clones it to `~/diorama`; read its `SKILL.md` before building a new scene).

## Build and look
```sh
npm install
node build.mjs --minify        # → mh-diorama.html, one standalone file; open it in a browser
```

## Checks (headless Microsoft Edge)
```sh
PLAN="add:3,adv:20,shot:a" node qa/run.mjs     # add 3 lots, advance 20 s, screenshot to qa/shots/
node qa/verify.mjs                             # % never goes down, every lot finishes, nobody walks through props
node qa/fps.mjs                                # frame rate
```
`qa/run.mjs` takes steps `add:N`, `adv:seconds`, `shot:name`, `crop:n@x_y_w_h`, `click:selector`. The scripts expect Edge at its default Windows path; change `executablePath` for another browser.

## Things learned
- Three MH once deadlocked at the Ricmar, each holding a lot. Fix: an input table, and every downstream place (staging, rack, N2) is reserved when the job is claimed.
- On Intel graphics the first version ran at 16 fps. A 64³ palette lookup texture replaced the shader loop and shadows refresh every other frame: 28 fps.
- In headless Edge, `page.click` can hang; call `.click()` inside `page.evaluate` instead.
