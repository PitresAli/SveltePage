<script>
    import { onMount } from "svelte";

    let { 
        active = true, 
        density = 2500, 
        speedX = 0.5,
        twinkleSpeed = 0.5, 
        twinkleIntensity = 0.3, 
        minBrightness = 0.3, 
        maxBrightness = 1.0, 
        colorVariation = 0.4,
        hue = 0, saturation = 1,
        opacity = 1,
        zIndex = 0,
        onupdate = () => {},
        onready = () => {},
        bloomFilter = null
    } = $props();
    
    let canvas = $state();
    let width, height, pixelRatio = 1;
    let stars = [];
    let context, gradient;
    let animationFrame;
    let mounted = false;
    let readySent = false;

    // Spectral classes (O, B, A, F, G, K, M) approximated
    const colors = [
        { r: 155, g: 176, b: 255 }, // O/B: Blue
        { r: 170, g: 191, b: 255 }, // A: Blue-white
        { r: 202, g: 215, b: 255 }, // F: White
        { r: 248, g: 247, b: 255 }, // G: Yellow-white
        { r: 255, g: 244, b: 234 }, // K: Pale yellow-orange
        { r: 255, g: 210, b: 161 }, // M: Orange-red
    ];

    // Stable indexed noise keeps every star at the same normalized coordinate.
    // Resizing only changes the projection, never the generated sky.
    function random(index, channel) {
        const value = Math.sin((index + 1) * 127.1 + channel * 311.7) * 43758.5453123;
        return value - Math.floor(value);
    }

    function gradeStar(c) {
        const a = hue * Math.PI / 180, co = Math.cos(a), si = Math.sin(a) / Math.sqrt(3);
        const rgb = [c.r, c.g, c.b], mean = (c.r + c.g + c.b) / 3;
        const rotated = rgb.map((v, i) => v * co + (rgb[(i + 2) % 3] - rgb[(i + 1) % 3]) * si + mean * (1 - co));
        const luma = rotated[0] * .2126 + rotated[1] * .7152 + rotated[2] * .0722;
        const [r,g,b] = rotated.map(v => Math.round(Math.max(0, Math.min(255, luma + (v - luma) * saturation))));
        return `rgba(${r}, ${g}, ${b}, `;
    }

    function generateStars() {
        const palette = colors.map(gradeStar);
        stars = Array.from({ length: Math.max(0, Math.round(density)) }, (_, index) => {
            const colorIdx = random(index, 4) < colorVariation
                ? Math.floor(random(index, 5) * colors.length)
                : 3;
            const size = Math.pow(random(index, 2), 4) * 1.5 + 0.2;
            const speedFactor = 0.6 + 0.8 * ((size - 0.2) / 1.5);
            return {
                x: random(index, 0),
                y: random(index, 1),
                size,
                speedFactor,
                baseOpacity: minBrightness + random(index, 3) * (maxBrightness - minBrightness),
                color: palette[colorIdx],
                phase: random(index, 6) * Math.PI * 2,
                frequencyFactor: random(index, 7) * 0.5 + 0.5
            };
        });
    }

    function resizeCanvas() {
        if (!canvas || !context) return;
        width = window.innerWidth;
        height = window.innerHeight;
        pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(width * pixelRatio);
        canvas.height = Math.round(height * pixelRatio);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        gradient = context.createRadialGradient(
            width / 2, height / 2, 0,
            width / 2, height / 2, Math.max(width, height) * 0.8
        );
        gradient.addColorStop(0, "#060609");
        gradient.addColorStop(1, "#000000");
        onupdate();
        if (!(active && ((twinkleIntensity > 0 && twinkleSpeed > 0) || Math.abs(speedX) > 0.00001))) draw();
    }

    function init() {
        if (!canvas) return;
        generateStars();
        resizeCanvas();
        if (animationFrame) cancelAnimationFrame(animationFrame);
        draw();
    }

    function drawStar(ctx, x, y, star, opacity) {
        if (star.size > 1.2) {
            ctx.fillStyle = `${star.color}${opacity * 0.35})`;
            ctx.beginPath();
            ctx.arc(x, y, star.size * 2.2, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.fillStyle = `${star.color}${opacity})`;
        ctx.beginPath();
        ctx.arc(x, y, star.size, 0, Math.PI * 2);
        ctx.fill();
    }

    function draw() {
        const ctx = context;
        if (!ctx || !gradient) return;
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);

        const time = Date.now() * 0.001;

        stars.forEach(star => {
            const currentTwinkle = Math.sin(star.phase + time * star.frequencyFactor * twinkleSpeed * 3) * twinkleIntensity;
            const opacity = Math.max(0, Math.min(1, star.baseOpacity + currentTwinkle));
            if (opacity > 0) {
                const drift = time * speedX * 0.01 * star.speedFactor;
                const normX = ((star.x + drift) % 1 + 1) % 1;
                const px = normX * width;
                const py = star.y * height;

                drawStar(ctx, px, py, star, opacity);
                if (px < 15) {
                    drawStar(ctx, px + width, py, star, opacity);
                } else if (px > width - 15) {
                    drawStar(ctx, px - width, py, star, opacity);
                }
            }
        });

        if (!readySent) {
            readySent = true;
            onready();
        }

        if (active && ((twinkleIntensity > 0 && twinkleSpeed > 0) || Math.abs(speedX) > 0.00001)) {
            animationFrame = requestAnimationFrame(draw);
        } else {
            animationFrame = null;
        }
    }

    onMount(() => {
        mounted = true;
        context = canvas.getContext("2d", { alpha: false });
        if (!context) return;
        init();
        window.addEventListener("resize", resizeCanvas);
        return () => {
            window.removeEventListener("resize", resizeCanvas);
            if (animationFrame) cancelAnimationFrame(animationFrame);
        };
    });

    $effect(() => {
        if (mounted) {
            const _ = [density, minBrightness, maxBrightness, colorVariation, hue, saturation];
            init();
        }
    });

    $effect(() => {
        if (mounted) {
            const _ = [active, twinkleSpeed, twinkleIntensity, speedX];
            if (active && ((twinkleIntensity > 0 && twinkleSpeed > 0) || Math.abs(speedX) > 0.00001)) {
                if (!animationFrame) animationFrame = requestAnimationFrame(draw);
            } else {
                draw();
            }
        }
    });
</script>

<canvas
    bind:this={canvas}
    class="star-field-canvas fixed inset-0 pointer-events-none transition-opacity duration-1000 ease-in-out"
    style="opacity: {opacity}; z-index: {zIndex};"
    style:filter={bloomFilter}
></canvas>
