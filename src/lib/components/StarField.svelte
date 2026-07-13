<script>
    import { onMount } from "svelte";

    let { active = false } = $props();
    let canvas = $state();

    onMount(() => {
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        let width, height;
        let stars = [];

        function init() {
            if (!canvas) return;
            width = canvas.width = window.innerWidth;
            height = canvas.height = window.innerHeight;
            stars = [];

            const starColors = ["#ffffff", "#f8f7ff", "#e0edff", "#ffebd1", "#ffdfc4"];

            for (let i = 0; i < 2500; i++) {
                // Place stars in normalized space [-1, 1] from center
                const nx = Math.random() * 2 - 1;
                const ny = Math.random() * 2 - 1;

                // Exponential distribution: many tiny stars, very few bright ones
                const size = Math.pow(Math.random(), 4) * 2.5 + 0.15;

                stars.push({
                    nx,
                    ny,
                    size,
                    opacity: Math.random() * 0.7 + 0.3,
                    color: starColors[Math.floor(Math.random() * starColors.length)]
                });
            }

            draw();
        }

        function draw() {
            if (!canvas) return;
            ctx.clearRect(0, 0, width, height);

            // Deep space background
            const grad = ctx.createRadialGradient(
                width / 2, height / 2, 0,
                width / 2, height / 2, width * 0.7
            );
            grad.addColorStop(0, "#060609");
            grad.addColorStop(1, "#000000");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, width, height);

            const cx = width / 2;
            const cy = height / 2;
            // Use the diagonal as the max radius for normalization
            const maxR = Math.sqrt(cx * cx + cy * cy);

            stars.forEach((star) => {
                // Convert normalized coords to pixel offset from center
                let px = star.nx * cx;
                let py = star.ny * cy;

                // Distance from center, normalized to [0,1] across the diagonal
                const dist = Math.sqrt(px * px + py * py);
                const normDist = dist / maxR;

                // Barrel distortion: push stars outward near edges
                // The distortion factor increases with distance from center
                // Using a smooth power curve so the center stays undistorted
                const distortionStrength = 0.35;
                const distortionPower = 2.5;
                const distortionFactor = 1.0 + distortionStrength * Math.pow(normDist, distortionPower);

                let drawX, drawY;
                if (dist > 0.001) {
                    drawX = cx + (px / dist) * dist * distortionFactor;
                    drawY = cy + (py / dist) * dist * distortionFactor;
                } else {
                    drawX = cx;
                    drawY = cy;
                }

                // Stars near edges get slightly larger (stretched by distortion)
                const sizeScale = 1.0 + 0.8 * Math.pow(normDist, 2.0);
                const drawSize = star.size * sizeScale;

                // Slight brightness boost at edges for the stretching effect
                const alpha = Math.min(1.0, star.opacity * (1.0 + 0.3 * Math.pow(normDist, 2.0)));

                // Only draw if on screen (with margin)
                if (drawX > -20 && drawX < width + 20 && drawY > -20 && drawY < height + 20) {
                    const hex = star.color.replace('#', '');
                    const r = parseInt(hex.substring(0, 2), 16);
                    const g = parseInt(hex.substring(2, 4), 16);
                    const b = parseInt(hex.substring(4, 6), 16);

                    // Glow on brighter stars
                    if (drawSize > 1.5) {
                        ctx.shadowBlur = drawSize * 4;
                        ctx.shadowColor = star.color;
                    } else {
                        ctx.shadowBlur = 0;
                    }

                    ctx.beginPath();
                    ctx.arc(drawX, drawY, drawSize, 0, Math.PI * 2);
                    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
                    ctx.fill();
                }
            });

            // Reset shadow after drawing
            ctx.shadowBlur = 0;
        }

        init();

        window.addEventListener("resize", init);
        return () => {
            window.removeEventListener("resize", init);
        };
    });
</script>

<canvas
    bind:this={canvas}
    class="fixed inset-0 pointer-events-none z-[3000] transition-opacity duration-[4000ms] ease-in-out"
    style="opacity: {active ? 1 : 0};"
></canvas>

<style>
    canvas {
        background: black;
    }
</style>
