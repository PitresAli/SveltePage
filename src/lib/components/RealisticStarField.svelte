<script>
    import { onMount } from "svelte";

    let { 
        active = true, 
        density = 2500, 
        twinkleSpeed = 0.5, 
        twinkleIntensity = 0.3, 
        minBrightness = 0.3, 
        maxBrightness = 1.0, 
        colorVariation = 0.4,
        onupdate = () => {}
    } = $props();
    
    let canvas = $state();
    let width, height;
    let stars = [];
    let animationFrame;
    let mounted = false;

    // Spectral classes (O, B, A, F, G, K, M) approximated
    const colors = [
        { r: 155, g: 176, b: 255 }, // O/B: Blue
        { r: 170, g: 191, b: 255 }, // A: Blue-white
        { r: 202, g: 215, b: 255 }, // F: White
        { r: 248, g: 247, b: 255 }, // G: Yellow-white
        { r: 255, g: 244, b: 234 }, // K: Pale yellow-orange
        { r: 255, g: 210, b: 161 }, // M: Orange-red
    ];

    function init() {
        if (!canvas) return;
        const ctx = canvas.getContext("2d", { alpha: false });
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
        stars = [];

        for (let i = 0; i < density; i++) {
            const x = Math.random() * width;
            const y = Math.random() * height;
            
            // Exponential size distribution (mostly tiny)
            const size = Math.pow(Math.random(), 4) * 1.5 + 0.2;
            
            // Base brightness
            const baseOpacity = minBrightness + Math.random() * (maxBrightness - minBrightness);
            
            // Assign a color based on variation parameter
            const colorIdx = Math.random() < colorVariation 
                ? Math.floor(Math.random() * colors.length) 
                : 3; // Default to white-ish
            const color = colors[colorIdx];

            // Twinkle phase
            const phase = Math.random() * Math.PI * 2;
            const freq = (Math.random() * 0.5 + 0.5) * twinkleSpeed * 0.05;

            stars.push({ x, y, size, baseOpacity, color, phase, freq });
        }

        if (animationFrame) cancelAnimationFrame(animationFrame);
        draw();
    }

    function draw() {
        if (!canvas) return;
        const ctx = canvas.getContext("2d", { alpha: false });
        
        // Draw gradient background
        const grad = ctx.createRadialGradient(
            width / 2, height / 2, 0,
            width / 2, height / 2, Math.max(width, height) * 0.8
        );
        grad.addColorStop(0, "#060609");
        grad.addColorStop(1, "#000000");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        const time = Date.now() * 0.001;

        stars.forEach(star => {
            // Calculate twinkling
            const currentTwinkle = Math.sin(star.phase + time * star.freq * 60) * twinkleIntensity;
            const opacity = Math.max(0, Math.min(1, star.baseOpacity + currentTwinkle));

            if (opacity > 0) {
                ctx.fillStyle = `rgba(${star.color.r}, ${star.color.g}, ${star.color.b}, ${opacity})`;
                
                if (star.size > 1.2) {
                    ctx.shadowBlur = star.size * 2;
                    ctx.shadowColor = `rgba(${star.color.r}, ${star.color.g}, ${star.color.b}, 1)`;
                } else {
                    ctx.shadowBlur = 0;
                }
                
                ctx.beginPath();
                ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
                ctx.fill();
            }
        });

        onupdate();

        // Loop if active and twinkling is on
        if (active && twinkleIntensity > 0 && twinkleSpeed > 0) {
            animationFrame = requestAnimationFrame(draw);
        }
    }

    onMount(() => {
        mounted = true;
        init();
        window.addEventListener("resize", init);
        return () => {
            window.removeEventListener("resize", init);
            if (animationFrame) cancelAnimationFrame(animationFrame);
        };
    });

    $effect(() => {
        if (mounted) {
            // Re-init when density or size bounds change
            const _ = density;
            init();
        }
    });
</script>

<canvas
    bind:this={canvas}
    class="star-field-canvas fixed inset-0 pointer-events-none transition-opacity duration-1000 ease-in-out"
    style="opacity: 0.001; z-index: -1;"
></canvas>
