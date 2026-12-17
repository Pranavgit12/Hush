from pathlib import Path

from PIL import Image, ImageDraw

OUTPUT = Path(__file__).resolve().parents[1] / "public" / "icons"
OUTPUT.mkdir(parents=True, exist_ok=True)

for size, name in ((180, "apple-touch-icon.png"), (192, "hush-192.png"), (512, "hush-512.png")):
    image = Image.new("RGBA", (size, size), (12, 13, 12, 255))
    draw = ImageDraw.Draw(image)
    scale = size / 512
    inset = round(42 * scale)
    draw.rounded_rectangle(
        (inset, inset, size - inset, size - inset),
        radius=round(112 * scale),
        fill=(24, 27, 24, 255),
        outline=(54, 61, 55, 255),
        width=max(1, round(2 * scale)),
    )

    bar_width = round(42 * scale)
    gap = round(26 * scale)
    heights = [round(124 * scale), round(204 * scale), round(150 * scale)]
    total_width = bar_width * 3 + gap * 2
    left = (size - total_width) // 2
    baseline = round(size * 0.62)
    for index, height in enumerate(heights):
        x = left + index * (bar_width + gap)
        top = baseline - height
        radius = bar_width // 2
        draw.rounded_rectangle(
            (x, top, x + bar_width, baseline),
            radius=radius,
            fill=(244, 242, 233, 255),
            outline=(173, 207, 180, 255),
            width=max(1, round(4 * scale)),
        )
    image.save(OUTPUT / name, optimize=True)

