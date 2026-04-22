<script>
    import { onMount } from "svelte";

    let { active = false } = $props();
    let canvas = $state();

    onMount(() => {
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        let width, height;
        let stars = [];
        let destroyed = false; // Flag to stop animation on unmount

        function init() {
            if (!canvas) return;
            width = canvas.width = window.innerWidth;
            height = canvas.height = window.innerHeight;
            stars = [];
            // Create a dense field of stars
            for (let i = 0; i < 800; i++) {
                const x = Math.random() * width * 2 - width;
                const y = Math.random() * height * 2 - height;
                stars.push({
                    x,
                    y,
                    size: Math.random() * 1.2,
                    opacity: Math.random() * 0.8 + 0.2,
                    // Subtle twinkle speed
                    twinkle: Math.random() * 0.02,
                });
            }
        }

        let angle = 0;
        let lastTime = 0;

        function animate(time) {
            // Stop if component is destroyed or canvas is null
            if (destroyed || !canvas) return;

            const deltaTime = time - lastTime;
            lastTime = time;

            // Safe check for canvas.style
            const canvasOpacity = canvas?.style?.opacity ?? "0";
            if (active || parseFloat(canvasOpacity) > 0) {
                ctx.clearRect(0, 0, width, height);

                // Draw a very subtle deep space gradient
                const grad = ctx.createRadialGradient(
                    width / 2,
                    height / 2,
                    0,
                    width / 2,
                    height / 2,
                    width,
                );
                grad.addColorStop(0, "#050508");
                grad.addColorStop(1, "#000000");
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, width, height);

                ctx.save();
                ctx.translate(width / 2, height / 2);
                ctx.rotate(angle);

                stars.forEach((star) => {
                    // Twinkle effect
                    star.opacity += Math.sin(time * star.twinkle) * 0.01;
                    const alpha = Math.max(0.1, Math.min(1, star.opacity));

                    ctx.beginPath();
                    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
                    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
                    ctx.fill();

                    // Add a tiny bit of glow to some stars
                    if (star.size > 1) {
                        ctx.shadowBlur = 4;
                        ctx.shadowColor = "white";
                        ctx.fill();
                        ctx.shadowBlur = 0;
                    }
                });

                ctx.restore();
                angle += 0.0001; // Extremely slow rotation
            }
            requestAnimationFrame(animate);
        }

        init();
        requestAnimationFrame(animate);

        window.addEventListener("resize", init);
        return () => {
            destroyed = true; // Stop animation loop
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
