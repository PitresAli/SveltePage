<script>
    import { onMount } from "svelte";
    import LiquidGlass from "./LiquidGlass.svelte";
    import { glassSettings } from "$lib/glassSettings.svelte.js";

    let width = $state(0);
    let height = $state(0);
    let starCanvas = $state(null);
    let polygonVertices = $state([]);
    let cellCenter = $state([0, 0]);
    let maxDepth = $state(100);
    let refThickness = $state(150);

    function generateStars(w, h) {
        const canvas = document.createElement("canvas");
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        const ctx = canvas.getContext("2d", { alpha: false });

        // Background
        const grad = ctx.createRadialGradient(
            canvas.width / 2, canvas.height / 2, 0,
            canvas.width / 2, canvas.height / 2, canvas.width
        );
        grad.addColorStop(0, "#050508");
        grad.addColorStop(1, "#000000");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const starColors = ["#ffffff", "#f8f7ff", "#e0edff", "#ffebd1", "#ffdfc4"];

        for (let i = 0; i < 2000; i++) {
            const x = Math.random() * canvas.width;
            const y = Math.random() * canvas.height;
            // Exponential size distribution
            const size = (Math.pow(Math.random(), 5) * 3.0 + 0.2) * dpr;
            const colorHex = starColors[Math.floor(Math.random() * starColors.length)];

            // Draw star
            if (size <= 1.2 * dpr) {
                // Small dot
                ctx.fillStyle = colorHex;
                ctx.globalAlpha = Math.random() * 0.5 + 0.5;
                ctx.beginPath();
                ctx.arc(x, y, size, 0, Math.PI*2);
                ctx.fill();
                ctx.globalAlpha = 1.0;
            } else {
                // Large star with starburst
                const r = parseInt(colorHex.substring(1, 3), 16);
                const g = parseInt(colorHex.substring(3, 5), 16);
                const b = parseInt(colorHex.substring(5, 7), 16);
                
                const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 2.5);
                glow.addColorStop(0, `rgba(255, 255, 255, 1)`);
                glow.addColorStop(0.2, `rgba(${r}, ${g}, ${b}, 0.9)`);
                glow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
                
                ctx.fillStyle = glow;
                ctx.beginPath();
                ctx.arc(x, y, size * 2.5, 0, Math.PI*2);
                ctx.fill();

                if (size > 2.0 * dpr) {
                    const spikeLen = size * 5;
                    const spikeThickness = size * 0.2;
                    
                    const spikeH = ctx.createLinearGradient(x - spikeLen, y, x + spikeLen, y);
                    spikeH.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
                    spikeH.addColorStop(0.5, `rgba(255, 255, 255, 0.9)`);
                    spikeH.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
                    
                    ctx.fillStyle = spikeH;
                    ctx.beginPath();
                    ctx.ellipse(x, y, spikeLen, spikeThickness, 0, 0, Math.PI*2);
                    ctx.fill();

                    const spikeV = ctx.createLinearGradient(x, y - spikeLen, x, y + spikeLen);
                    spikeV.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
                    spikeV.addColorStop(0.5, `rgba(255, 255, 255, 0.9)`);
                    spikeV.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
                    
                    ctx.fillStyle = spikeV;
                    ctx.beginPath();
                    ctx.ellipse(x, y, spikeThickness, spikeLen, 0, 0, Math.PI*2);
                    ctx.fill();
                }
            }
        }
        return canvas;
    }

    function init() {
        width = window.innerWidth;
        height = window.innerHeight;
        
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const pw = Math.round(width * dpr);
        const ph = Math.round(height * dpr);
        
        polygonVertices = [
            0, 0,
            pw, 0,
            pw, ph,
            0, ph
        ];
        
        cellCenter = [pw / 2, ph / 2];
        maxDepth = Math.min(pw, ph) * 0.5;
        // Distort the outer 250 pixels of the screen to give a thick glass bevel
        refThickness = Math.min(maxDepth * 0.8, 250 * dpr); 
        
        starCanvas = generateStars(width, height);
    }

    onMount(() => {
        init();
        window.addEventListener("resize", init);
        return () => window.removeEventListener("resize", init);
    });
</script>

<div class="fixed inset-0 z-0 bg-black">
    {#if starCanvas}
        <LiquidGlass 
            sourceElement={starCanvas}
            shapeMode="polygon"
            polygonVertices={polygonVertices}
            cornerRadius={0}
            cellCenter={cellCenter}
            maxDepth={maxDepth}
            
            refThickness={refThickness} 
            refFactor={1.4}
            baseDispersion={3.0}
            
            fresnelRange={40.0}
            fresnelHardness={0.2}
            fresnelFactor={0.5}
            
            glareFactor={0.4}
            glareHardness={0.1}
            
            dispersionR={glassSettings.values.dispersionR}
            dispersionG={glassSettings.values.dispersionG}
            dispersionB={glassSettings.values.dispersionB}
            
            tintColor={[0,0,0,0]}
        />
    {/if}
</div>
