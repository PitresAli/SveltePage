"""Run from the repo root with Python and Pillow after changing the night map."""
import heapq
import math
import random
import struct
from pathlib import Path
from PIL import Image

root = Path("public/images/earth")
sky = Image.open(root / "8k_earth_nightmap.jpg").convert("L")
width, height = sky.size
rng = random.Random(42)


def lights():
    # Weighted sampling without replacement. Correct for polar stretching.
    for y in range(height):
        area = math.sin(math.pi * (y + .5) / height)
        row = sky.crop((0, y, width, y + 1)).tobytes()
        for x, intensity in enumerate(row):
            if intensity > 24:
                weight = area * (intensity - 24)
                yield (-rng.expovariate(weight), x, y, intensity)


samples = heapq.nlargest(48000, lights())
assert len(samples) == 48000
rng.shuffle(samples)  # Every density setting gets a representative prefix.
with (root / "lights.bin").open("wb") as file:
    for _, x, y, intensity in samples:
        file.write(struct.pack("<HHB", int((x + .5) * 65536 / width),
                               int((y + .5) * 65536 / height), intensity))
