serve:            # the page on http://localhost:8017
	python3 -m http.server 8017 --directory web
test:             # the physics, needs Node 20 or newer
	node --test tests/*.test.mjs
original:         # the 2025 version, in its own window
	python3 -m venv .venv && .venv/bin/pip install -q numpy PyOpenGL PyOpenGL-accelerate && .venv/bin/python legacy/water_ripples.py
.PHONY: serve test original
