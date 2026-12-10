"""Create transparent PNG cutouts from the supplied HD demo catalog images.

Requires rembg with a CPU backend: pip install "rembg[cpu]" pillow
"""

import sys
from pathlib import Path

from PIL import Image
from rembg import new_session, remove


if len(sys.argv) < 3:
    raise SystemExit(
        "Usage: remove-demo-catalog-backgrounds.py OUTPUT_DIRECTORY HD_IMAGE..."
    )

output_directory = Path(sys.argv[1])
output_directory.mkdir(parents=True, exist_ok=True)
session = new_session("u2net")

for input_name in sys.argv[2:]:
    input_path = Path(input_name)
    output_path = output_directory / f"{input_path.stem}.png"
    with Image.open(input_path) as source:
        transparent = remove(source.convert("RGB"), session=session)
        transparent.save(output_path, format="PNG", optimize=True)
    print(f"Removed background: {input_path.name}")
