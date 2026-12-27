<img src="web/logo.svg" width="56" alt="">

# Water ripples

A tank of water in your browser. Touch it, let it rain, draw walls, and watch waves bounce, bend and cancel each other out.

**[Open it](https://sushan-adhikari.github.io/water-ripples/)**

![Straight waves meet a wall with two gaps and spread out as rings on the other side](screenshot.png)

This started as our computer graphics project (COMP 342) at Kathmandu University, by Sushan Adhikari and [Ankit Nepal](https://github.com/nepalankit), handed in in February 2025. That version was written in Python with OpenGL and is in [`legacy/`](legacy/). Its own repository is [GraphicsProject](https://github.com/nepalankit/GraphicsProject). In December 2026 I rebuilt it for the web, with the same wave equation, and added walls, wave makers, refraction and tests.

## How to use it

- **Finger**: press or drag to touch the water. **Wall** draws a wall, **Eraser** removes walls and wave makers, and **Wave maker** places something that bobs up and down.
- **Set up** has ready arrangements: two wave makers, two slits, a curved mirror, and a shallow patch that works like a lens.
- **More** changes the wave speed, how long waves last, and whether they bounce off the edges.
- On a keyboard, press Enter on the water to let a drop fall in the middle.

## How it works

**[The page about it](https://sushan-adhikari.github.io/water-ripples/how.html)** has small tanks to try, the math and the limits.

The water is a grid of about 75,000 heights. Three times per picture, every cell is updated with the wave equation:

```
new = now + (now - before) * keep + speed² * (sum of (neighbour - now) over the four neighbours)
```

The first part is momentum. The second pulls a cell towards its neighbours. All the rings, reflections and interference come from this one line.

- **Walls** do not pull, so a wave that arrives has to turn back.
- **Shallow places** slow waves down by the square root of the depth, so waves bend and meet behind them.
- **Open edges** lose movement in a band around the tank, so waves fade instead of returning.
- **The speed limit** is 1/√2, about 0.707 cells per step. Above it this method blows up. The page stays below 0.7.
- **The light** is worked out in a WebGL shader. The slope of the surface bends the view of the tiles, and its curvature gathers or spreads the light on them.

The 2025 version updated 40,000 cells in a Python loop, and drew each one as a point.

## Run it and test it

There is nothing to install or build. You need Python 3 for the local server and Node 20 or newer for the tests.

```bash
git clone https://github.com/Sushan-Adhikari/water-ripples.git
cd water-ripples
make serve      # http://localhost:8017
make test
make original   # the 2025 version, needs a desktop with OpenGL
```

The tests compare the simulation with what physics says: rings travel at the speed that was set (within 4%), the average height does not change, a drop stays symmetric, walls let nothing through, two sources cancel in the directions where one is half a wave further away, and waves are slower over a shallow place by the square root of its depth.

`web/water.js` is the simulation, `web/draw.js` the shader and `web/app.js` the controls.

## Limits

Heights follow the simple wave equation, so at the same depth all waves travel at the same speed. In real water long waves are faster than short ones, and big waves break. On a square grid, very short waves also travel slightly slower along the axes than along the diagonals.
