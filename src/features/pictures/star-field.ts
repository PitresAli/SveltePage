import { mulberry32 } from "./layout";

const STAR_COLOURS = ["#ffffff", "#f8f7ff", "#e0edff", "#ffebd1", "#ffdfc4"];

/**
 * Paint the deep-space backdrop: thousands of stars pushed outward near the
 * edges, as if seen through a wide lens. A still picture, drawn once per size.
 * Seeded, so the sky is the same after every resize.
 */
export function drawStarField(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pixelRatio: number,
  { count, size, distortion }: { count: number; size: number; distortion: number },
) {
  const random = mulberry32(2500);
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const cx = width / 2;
  const cy = height / 2;
  const background = ctx.createRadialGradient(cx, cy, 0, cx, cy, width * 0.7);
  background.addColorStop(0, "#060609");
  background.addColorStop(1, "#000000");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  // The diagonal is the distance every star's offset is measured against.
  const maxR = Math.sqrt(cx * cx + cy * cy);

  for (let i = 0; i < count; i++) {
    const px = (random() * 2 - 1) * cx;
    const py = (random() * 2 - 1) * cy;
    // Many tiny stars, very few bright ones.
    const radius = (Math.pow(random(), 4) * 2.5 + 0.15) * size;
    const opacity = random() * 0.7 + 0.3;
    const colour = STAR_COLOURS[Math.floor(random() * STAR_COLOURS.length)];

    // Barrel distortion: the centre stays put, the edges stretch outward.
    const normDist = Math.sqrt(px * px + py * py) / maxR;
    const stretch = 1 + distortion * Math.pow(normDist, 2.5);
    const x = cx + px * stretch;
    const y = cy + py * stretch;
    if (x < -20 || x > width + 20 || y < -20 || y > height + 20) continue;

    // Stars near the edges are a little larger and brighter, stretched with the sky.
    const drawSize = radius * (1 + 0.8 * normDist * normDist);
    ctx.shadowBlur = drawSize > 1.5 ? drawSize * 4 * pixelRatio : 0;
    ctx.shadowColor = colour;
    ctx.globalAlpha = Math.min(1, opacity * (1 + 0.3 * normDist * normDist));
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, drawSize, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}
