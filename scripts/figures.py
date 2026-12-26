"""Pull the guide's figures out of Terasic's DE25-Nano manuals.

Usage: uv run --with pymupdf --with pillow python scripts/figures.py "<DE25 Nano folder>"

Writes into img/. Each figure is picked by its embedded-image xref and its size is
checked, so a re-issued manual fails loudly instead of yielding the wrong picture.
"""
import io
import pathlib
import sys

import pymupdf
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "img"

GSG = "Manual/DE25_Nano_Getting_Started_Guide.pdf"
UM = "Manual/DE25-Nano_User_manual_revB.pdf"

# output name: (pdf, xref, (width, height))
FIGURES = {
    "board.jpg": (UM, 165, (1363, 927)),             # Fig 2-1, top view
    "status-leds.jpg": (UM, 235, (797, 598)),        # Fig 3-9, status LEDs
    "installer.png": (GSG, 107, (1492, 1013)),       # Fig 2-2, Quartus installer
    "msel.jpg": (GSG, 131, (748, 831)),              # Fig 3-1, SW5 in AS mode
    "connect.jpg": (GSG, 136, (1600, 582)),          # Fig 3-2, power + USB-Blaster III
    "device-manager.jpg": (GSG, 141, (966, 543)),    # Fig 4-1
    "prog-1-window.png": (GSG, 146, (1073, 799)),    # Fig 4-2
    "prog-2-hardware-setup.jpg": (GSG, 148, (1203, 877)),  # Fig 4-3
    "prog-3-auto-detect.jpg": (GSG, 153, (1204, 873)),     # Fig 4-4
    "prog-4-detected.jpg": (GSG, 158, (1019, 951)),        # Fig 4-5
    "prog-5-select-sof.jpg": (GSG, 163, (1517, 876)),      # Fig 4-6
    "prog-6-start.jpg": (GSG, 165, (1165, 876)),           # Fig 4-7
    "prog-7-done.jpg": (GSG, 169, (1268, 953)),            # Fig 4-8
    "sd-card.jpg": (GSG, 182, (593, 791)),           # Fig 5-1, microSD card in J8
    "serial-ports.jpg": (GSG, 209, (828, 732)),      # Fig 5-7, two USB Serial Ports
    "putty.png": (GSG, 215, (676, 655)),             # Fig 5-8, PuTTY settings
    "linux-login.jpg": (GSG, 222, (1086, 621)),      # Fig 5-9, Ubuntu login
}
EXT = {".jpg": "jpeg", ".png": "png"}

# System Builder as it opens (User Manual Fig 4-2), outlined like the DE10-Lite guide:
# blue = project name, green = keep ticked, red = untick. Boxes are (left, top, right, bottom).
SYSTEM_BUILDER = (UM, 406, (791, 558))
BLUE, GREEN, RED = (37, 99, 235), (22, 163, 74), (220, 38, 38)
BOXES = [
    (BLUE, (444, 98, 777, 131)),     # Project Name field
    (GREEN, (444, 146, 532, 170)),   # CLOCK
    (GREEN, (444, 172, 545, 196)),   # Button x 2
    (GREEN, (608, 146, 700, 170)),   # LED x 8
    (RED, (444, 198, 537, 222)),     # SDRAM
    (RED, (444, 224, 600, 248)),     # ADC 2x5 Header
    (RED, (444, 250, 540, 274)),     # HDMI TX
    (RED, (444, 276, 522, 300)),     # UART
    (RED, (608, 172, 712, 196)),     # Switch x 4
]
EMPTY_BOX = (610, 200, 633, 221)     # LPDDR4-A, unticked


def extract(doc, xref, size, ext):
    info = doc.extract_image(xref)
    got = (info["width"], info["height"])
    if got != size or info["ext"] != ext:
        sys.exit(f"xref {xref}: expected {size} {ext}, got {got} {info['ext']} -- has the manual changed?")
    return info["image"]


def main(src):
    src = pathlib.Path(src)
    docs = {}

    def doc(rel):
        if rel not in docs:
            docs[rel] = pymupdf.open(src / rel)
        return docs[rel]

    OUT.mkdir(exist_ok=True)
    for name, (pdf, xref, size) in FIGURES.items():
        data = extract(doc(pdf), xref, size, EXT[pathlib.Path(name).suffix])
        (OUT / name).write_bytes(data)
        print("wrote", name)

    pdf, xref, size = SYSTEM_BUILDER
    shot = Image.open(io.BytesIO(extract(doc(pdf), xref, size, "jpeg"))).convert("RGB")
    draw = ImageDraw.Draw(shot)
    for colour, box in BOXES:
        draw.rounded_rectangle(box, radius=4, outline=colour, width=3)
    shot.save(OUT / "system-builder.png", optimize=True)
    print("wrote system-builder.png")

    # The same screenshot with the red boxes unticked, for the compare slider: the empty
    # LPDDR4-A checkbox is copied over each ticked one. An edited picture, captioned as such.
    done = Image.open(io.BytesIO(extract(doc(pdf), xref, size, "jpeg"))).convert("RGB")
    empty = done.crop(EMPTY_BOX)
    draw = ImageDraw.Draw(done)
    for colour, (left, top, right, bottom) in BOXES:
        if colour == RED:
            done.paste(empty, (left + 2, top + 2))
        else:
            draw.rounded_rectangle((left, top, right, bottom), radius=4, outline=colour, width=3)
    done.save(OUT / "system-builder-done.png", optimize=True)
    print("wrote system-builder-done.png")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
