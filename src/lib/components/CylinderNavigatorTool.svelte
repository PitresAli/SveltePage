<script>
    import LiquidGlass from "./LiquidGlass.svelte";
    import { glassSettings } from "$lib/glassSettings.svelte.js";
    import { Spring } from "svelte/motion";

    const baseSteps = [
        { id: 1, title: "inspired sketch", shortTitle: "sketch", description: "Initial creative exploration—capturing the essence.", images: ["/images/projects/projects/noid/1/step1.webp"], bgColor: "#f5f0eb", icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" stroke-linecap="round" stroke-linejoin="round"/></svg>` },
        { id: 2, title: "research", shortTitle: "research", description: "Deep-dive into humanoid robotics and designs.", images: ["/images/projects/projects/noid/2/step2.webp"], bgColor: "#e8f0f5", icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>` },
        { id: 3, title: "requirements", shortTitle: "specs", description: "Defining functional specifications and targets.", images: ["/images/projects/projects/noid/3/step3.webp"], bgColor: "#f0f5e8", icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 12h6M9 16h6M9 8h6"/></svg>` },
        { id: 4, title: "final sketches", shortTitle: "refine", description: "Developmental sketches evolving into finalized concepts.", images: ["/images/projects/projects/noid/4/step4.webp"], bgColor: "#f5f5f0", icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275Z"/></svg>` },
        { id: 5, title: "sculpting", shortTitle: "sculpt", description: "Iterating and developing the design through digital sculpting.", images: ["/images/projects/projects/noid/5/step5.webp"], bgColor: "#f0e8f5", icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="M3.27 6.96 12 12.01l8.73-5.05M12 22.08V12"/></svg>` },
        { id: 6, title: "optimizing", shortTitle: "optimize", description: "Optimizing the model and mechanisms for manufacturing.", images: ["/images/projects/projects/noid/6/step6.webp"], bgColor: "#e8f5f0", icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M3 12h3M18 12h3"/></svg>` },
        { id: 7, title: "materializing", shortTitle: "build", description: "Bringing the digital model into physical reality.", images: ["/images/projects/projects/noid/7/step7.webp"], bgColor: "#f5e8e8", icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4.5 16.5c-1.5 1.26-2.5 3.19-2.5 5.5h20c0-2.31-1-4.24-2.5-5.5M12 2v12"/></svg>` },
        { id: 8, title: "rendering", shortTitle: "render", description: "Animating and rendering the final humanoid.", images: ["/images/projects/projects/noid/8/step8.webp"], bgColor: "#f0f0f5", icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="4"/><path d="M12 2v1M12 21v1M3 12h1M20 12h1"/></svg>` },
    ];
    let processSteps = $state([...baseSteps]);
    const N = processSteps.length;
    let transforms = $state(processSteps.map(() => ({ scale: 1.0, x: 0.0, y: 0.0 })));
    let selectedIdx = $state(0);
    let hoveredIdx = $state(-1);
    const SLANT = 1600, minHeight = 50, maxHeight = 600, decay = 0.55;
    function getCellHeightWhenFocused(j, k) { return minHeight + Math.pow(decay, Math.abs(j-k)) * (maxHeight-minHeight); }
    function getExpectedY(i, k) { let y=0; for(let j=0;j<i;j++) y+=getCellHeightWhenFocused(j,k); return y; }
    const scrollTargets = (() => {
        const raw = processSteps.map((_,k) => getExpectedY(k,k)+(getCellHeightWhenFocused(k,k)+SLANT)/2);
        const step=(raw[N-1]-raw[0])/(N-1);
        return raw.map((_,i)=>raw[0]+i*step);
    })();
    const maxVirtualH = Math.max(...processSteps.map((_,k)=>getExpectedY(N-1,k)+getCellHeightWhenFocused(N-1,k)))+SLANT;
    let floatIdxSpring = new Spring(0,{stiffness:0.08,damping:1.0,precision:0.001});
    let hoverActivations = processSteps.map(()=>new Spring(0,{stiffness:0.15,damping:1.0,precision:0.001}));
    $effect(()=>{ for(let i=0;i<N;i++) hoverActivations[i].target=hoveredIdx===i?1.0:0.0; });
    let H = $derived.by(()=>{ const f=floatIdxSpring.current; return processSteps.map((_,i)=>minHeight+Math.max(Math.pow(decay,Math.abs(i-f)),hoverActivations[i].current)*(maxHeight-minHeight)); });
    let Y = $derived.by(()=>{ let a=[],c=0; for(let i=0;i<N;i++){a.push(c);c+=H[i];} return a; });
    let activeIdx = $derived(hoveredIdx!==-1?hoveredIdx:selectedIdx);
    $effect(()=>{
        if(typeof window==="undefined") return;
        const h=()=>{
            const c=document.querySelector(".tool-stack-container"); if(!c) return;
            const r=c.getBoundingClientRect(),cy=window.innerHeight*0.58,sc=r.height/maxVirtualH,vy=(cy-r.top)/sc;
            let fi=0;
            if(vy<=scrollTargets[0]) fi=0;
            else if(vy>=scrollTargets[N-1]) fi=N-1;
            else for(let i=0;i<N-1;i++) if(vy>=scrollTargets[i]&&vy<=scrollTargets[i+1]){fi=i+(vy-scrollTargets[i])/(scrollTargets[i+1]-scrollTargets[i]);break;}
            const s=(x)=>{const i=Math.round(x),r=x-i;return i+Math.pow(Math.abs(r)*2,5)*0.5*Math.sign(r);};
            floatIdxSpring.target=s(fi);
            const ni=Math.round(fi); if(selectedIdx!==ni) selectedIdx=ni;
        };
        window.addEventListener("scroll",h,{capture:true,passive:true});
        setTimeout(h,100);
        return ()=>window.removeEventListener("scroll",h,{capture:true});
    });
    function scrollToCell(i){
        const c=document.querySelector(".tool-stack-container"); if(!c) return;
        const r=c.getBoundingClientRect(),cy=window.innerHeight*0.58,sc=r.height/maxVirtualH;
        window.scrollTo({top:window.scrollY+r.top-(cy-scrollTargets[i]*sc),behavior:"smooth"});
    }
    function getRoundedPolygonPath(pts,r){
        const n=pts.length; if(n<3) return "";
        const tp=[];
        for(let i=0;i<n;i++){const B=pts[i],A=pts[(i-1+n)%n],C=pts[(i+1)%n],v1={x:A.x-B.x,y:A.y-B.y},v2={x:C.x-B.x,y:C.y-B.y},l1=Math.sqrt(v1.x*v1.x+v1.y*v1.y),l2=Math.sqrt(v2.x*v2.x+v2.y*v2.y),u1={x:v1.x/(l1||1),y:v1.y/(l1||1)},u2={x:v2.x/(l2||1),y:v2.y/(l2||1)},dot=u1.x*u2.x+u1.y*u2.y,theta=Math.acos(Math.max(-1,Math.min(1,dot)));let d=r/Math.tan(theta/2);if(d>Math.min(l1,l2)/2) d=Math.min(l1,l2)/2;tp.push({T1:{x:B.x+d*u1.x,y:B.y+d*u1.y},T2:{x:B.x+d*u2.x,y:B.y+d*u2.y},B});}
        let p=`M ${tp[0].T2.x},${tp[0].T2.y}`;
        for(let i=0;i<n;i++){const j=(i+1)%n;p+=` L ${tp[j].T1.x},${tp[j].T1.y} Q ${tp[j].B.x},${tp[j].B.y} ${tp[j].T2.x},${tp[j].T2.y}`;}
        return p+" Z";
    }
    function getParallelogramPath(h,r){return getRoundedPolygonPath([{x:0,y:0},{x:1600,y:SLANT},{x:1600,y:h+SLANT},{x:0,y:h}],r);}
    function computeVertices(i,h){return [0,0,1600,SLANT,1600,h+SLANT,0,h];}
    function calcCropPad(t){
        const s=t.scale,ox=t.x,oy=t.y,hv=0.5/s;
        const xMin=0.5-hv-ox,xMax=0.5+hv-ox,yMin=0.5-hv+oy,yMax=0.5+hv+oy;
        const side=(v,axis)=>v<0?{type:"CROP",a:-v}:{type:"ADD",a:v};
        const l=side(xMin),r=side(1-xMax),t2=side(yMin),b=side(1-yMax);
        const fmt=(s,axis)=>`${s.type} ${(s.a*100).toFixed(1)}% (${Math.round(s.a*(axis==='x'?1600:2200))}px)`;
        return {left:fmt(l,'x'),right:fmt(r,'x'),top:fmt(t2,'y'),bottom:fmt(b,'y')};
    }
    let cropInfo = $derived(calcCropPad(transforms[selectedIdx>=0?selectedIdx:0]));
    let copyMsg = $state("");
    function copyJSON(){
        const out=transforms.map((t,i)=>({id:processSteps[i].id,imageTransform:[+t.scale.toFixed(4),+t.x.toFixed(4),+t.y.toFixed(4)]}));
        navigator.clipboard.writeText(JSON.stringify(out,null,2));
        copyMsg="Copied!"; setTimeout(()=>copyMsg="",2000);
    }
    function resetCurrent(){transforms[selectedIdx]={scale:1.0,x:0.0,y:0.0};}

    function handleImageUpload(e, idx) {
        const file = e.target.files[0];
        if (file) {
            const url = URL.createObjectURL(file);
            processSteps[idx] = { 
                ...processSteps[idx], 
                images: [url, ...processSteps[idx].images.slice(1)] 
            };
        }
    }
</script>
<!-- ══ Navigator ═══════════════════════════════════════════════════════════ -->
<div class="tool-nav-wrap">
    <div class="tool-stack-container" style:aspect-ratio="1600 / {maxVirtualH}">
        {#each processSteps as step, i}
            {@const cellH = H[i]}
            {@const vertices = computeVertices(i, cellH)}
            {@const center = [800, (SLANT + cellH) / 2]}
            {@const depth = cellH / 2}
            {@const f = floatIdxSpring.current}
            {@const act = Math.max(Math.pow(decay, Math.abs(i - f)), hoverActivations[i].current)}
            {@const dynamicR = 15 + act * 60}
            {@const pathD = getParallelogramPath(cellH, dynamicR)}
            {@const tf = transforms[i]}
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class="rect-scene-wrapper"
                class:active={activeIdx === i}
                onclick={() => scrollToCell(i)}
                onmouseenter={() => hoveredIdx = i}
                onmouseleave={() => hoveredIdx = -1}
                style:top="{(Y[i]/maxVirtualH)*100}%"
                style:height="{((maxHeight+SLANT)/maxVirtualH)*100}%"
                style:transform="scale({0.95+act*0.05})"
                style:transform-origin="center {cellH/2+SLANT/2}px"
                style:z-index={activeIdx === i ? 10 : 1}
                style:backface-visibility="hidden"
            >
                <div class="rect-container-outer">
                    <LiquidGlass
                        imageSrc={step.images[0]}
                        isHovered={activeIdx===i}
                        shapeMode="polygon"
                        polygonVertices={vertices}
                        cornerRadius={dynamicR}
                        cellCenter={center}
                        maxDepth={depth}
                        imageTransform={[tf.scale, tf.x, tf.y]}
                        baseStrength={glassSettings.values.baseStrength*2.8}
                        hoverBoost={glassSettings.values.hoverBoost*2.8}
                        innerRadius={glassSettings.values.innerRadius}
                        outerRadius={glassSettings.values.outerRadius}
                        baseDispersion={glassSettings.values.baseDispersion*2.8}
                        hoverDispersion={glassSettings.values.hoverDispersion*2.8}
                        refractionIOR_R={glassSettings.values.refractionIOR_R}
                        refractionIOR_G={glassSettings.values.refractionIOR_G}
                        refractionIOR_B={glassSettings.values.refractionIOR_B}
                        shineStrength={glassSettings.values.shineStrength}
                        lightingIntensity={0}
                        refThickness={glassSettings.values.refThickness*3.5}
                        refFactor={glassSettings.values.refFactor}
                        dispersionR={glassSettings.values.dispersionR}
                        dispersionG={glassSettings.values.dispersionG}
                        dispersionB={glassSettings.values.dispersionB}
                        blurRadius={glassSettings.values.blurRadius*2.8}
                        fresnelRange={glassSettings.values.fresnelRange}
                        fresnelHardness={glassSettings.values.fresnelHardness}
                        fresnelFactor={glassSettings.values.fresnelFactor}
                        glareAngle={glassSettings.values.glareAngle}
                        glareFactor={glassSettings.values.glareFactor}
                        glareConvergence={glassSettings.values.glareConvergence}
                        glareRange={glassSettings.values.glareRange}
                        glareHardness={glassSettings.values.glareHardness}
                        tintColor={[1, 1, 1, (1 - act) * 0.55]}
                    />
                </div>
                <svg class="rect-svg-overlay" viewBox="0 0 1600 {maxHeight+SLANT}" preserveAspectRatio="none">
                    <path d={pathD} fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="3" />
                </svg>
            </div>
        {/each}
    </div>
    <div class="edge-fade edge-fade-left"></div>
    <div class="edge-fade edge-fade-right"></div>
</div>

<!-- ══ Control Panel ════════════════════════════════════════════════════════ -->
<div class="ctrl-panel">
    <div class="ctrl-header">
        <span class="ctrl-title">Image Transform</span>
        <button class="copy-btn" onclick={copyJSON}>{copyMsg || "Copy JSON"}</button>
    </div>
    <div class="cell-picker">
        {#each processSteps as step, i}
            <button class="cell-btn" class:active={selectedIdx===i} onclick={()=>scrollToCell(i)}>
                <span class="cell-num">{String(step.id).padStart(2,"0")}</span>
                <span class="cell-name">{step.shortTitle}</span>
            </button>
        {/each}
    </div>
    {#if selectedIdx>=0}
        {@const tf=transforms[selectedIdx]}
        {@const step=processSteps[selectedIdx]}
        <div class="ctrl-active-label">
            <div style="display: flex; align-items: center; gap: 8px;">
                Editing: <strong>{step.title}</strong>
                <label class="upload-btn">
                    Upload
                    <input type="file" accept="image/*" onchange={(e) => handleImageUpload(e, selectedIdx)} style="display: none;" />
                </label>
            </div>
            <button class="reset-btn" onclick={resetCurrent}>Reset</button>
        </div>
        <div class="ctrl-row">
            <label class="ctrl-label" for="cell-scale">Scale</label>
            <input id="cell-scale" type="range" min="0.3" max="3.0" step="0.01" value={tf.scale}
                oninput={(e)=>transforms[selectedIdx]={...tf,scale:+e.target.value}} />
            <span class="ctrl-val">{tf.scale.toFixed(2)}x</span>
        </div>
        <div class="ctrl-row">
            <label class="ctrl-label" for="cell-offset-x">Offset X</label>
            <input id="cell-offset-x" type="range" min="-0.5" max="0.5" step="0.005" value={tf.x}
                oninput={(e)=>transforms[selectedIdx]={...tf,x:+e.target.value}} />
            <span class="ctrl-val">{(tf.x*100).toFixed(1)}%</span>
        </div>
        <div class="ctrl-row">
            <label class="ctrl-label" for="cell-offset-y">Offset Y</label>
            <input id="cell-offset-y" type="range" min="-0.5" max="0.5" step="0.005" value={tf.y}
                oninput={(e)=>transforms[selectedIdx]={...tf,y:+e.target.value}} />
            <span class="ctrl-val">{(tf.y*100).toFixed(1)}%</span>
        </div>
        <div class="crop-info">
            <div class="crop-title">Image edits to remove bars:</div>
            <div class="crop-grid">
                <div class="crop-side"><span class="crop-dir">Left</span><span class="crop-val" class:is-add={cropInfo.left.startsWith("ADD")}>{cropInfo.left}</span></div>
                <div class="crop-side"><span class="crop-dir">Right</span><span class="crop-val" class:is-add={cropInfo.right.startsWith("ADD")}>{cropInfo.right}</span></div>
                <div class="crop-side"><span class="crop-dir">Top</span><span class="crop-val" class:is-add={cropInfo.top.startsWith("ADD")}>{cropInfo.top}</span></div>
                <div class="crop-side"><span class="crop-dir">Bottom</span><span class="crop-val" class:is-add={cropInfo.bottom.startsWith("ADD")}>{cropInfo.bottom}</span></div>
            </div>
            <div class="crop-note">Target image size: <strong>1600 x 2200 px</strong> (8:11 ratio). Scale 1.0 = no bars at this size.</div>
        </div>
        <div class="raw-vals">
            <span class="raw-label">imageTransform:</span>
            <code>[{tf.scale.toFixed(4)}, {tf.x.toFixed(4)}, {tf.y.toFixed(4)}]</code>
        </div>
    {/if}
</div>

<style>
.tool-nav-wrap{position:relative;width:100%;padding-top:50vh;padding-bottom:50vh;overflow-x:clip;overflow-y:visible;display:flex;flex-direction:column;align-items:center;}
.tool-stack-container{position:relative;width:100%;max-width:1600px;margin:0 auto;}
.rect-scene-wrapper{position:absolute;left:0;width:100%;cursor:pointer;pointer-events:none;will-change:transform;}
.rect-container-outer{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;pointer-events:auto;}
.rect-container-outer :global(.liquid-glass-container){width:100%!important;height:100%!important;aspect-ratio:auto!important;}
.rect-svg-overlay{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;overflow:visible;}
.edge-fade{position:absolute;top:0;bottom:0;width:30%;pointer-events:none;z-index:99999;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);}
.edge-fade-left{left:0;background:linear-gradient(to right,rgba(255,255,255,1) 0%,rgba(255,255,255,0) 100%);mask-image:linear-gradient(to right,rgba(0,0,0,1) 0%,rgba(0,0,0,0) 100%);-webkit-mask-image:linear-gradient(to right,rgba(0,0,0,1) 0%,rgba(0,0,0,0) 100%);}
.edge-fade-right{right:0;background:linear-gradient(to left,rgba(255,255,255,1) 0%,rgba(255,255,255,0) 100%);mask-image:linear-gradient(to left,rgba(0,0,0,1) 0%,rgba(0,0,0,0) 100%);-webkit-mask-image:linear-gradient(to left,rgba(0,0,0,1) 0%,rgba(0,0,0,0) 100%);}
.ctrl-panel{position:fixed;bottom:24px;right:24px;width:340px;background:rgba(12,12,16,0.97);backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,0.12);border-radius:16px;padding:20px;z-index:200000;font-family:"Inter",system-ui,sans-serif;box-shadow:0 24px 64px rgba(0,0,0,0.6);color:#fff;}
.ctrl-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;}
.ctrl-title{font-size:0.8rem;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:rgba(255,255,255,0.5);}
.copy-btn{background:rgba(120,100,255,0.2);border:1px solid rgba(120,100,255,0.4);color:#a89bff;border-radius:8px;padding:4px 12px;font-size:0.72rem;font-weight:600;cursor:pointer;transition:all 0.2s;}
.copy-btn:hover{background:rgba(120,100,255,0.4);color:#fff;}
.cell-picker{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px;}
.cell-btn{display:flex;flex-direction:column;align-items:center;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.08);color:rgba(255,255,255,0.5);border-radius:8px;padding:6px 8px;font-size:0.65rem;cursor:pointer;transition:all 0.2s;min-width:36px;gap:2px;}
.cell-btn:hover{background:rgba(255,255,255,0.1);color:#fff;}
.cell-btn.active{background:rgba(120,100,255,0.25);border-color:rgba(120,100,255,0.6);color:#c4b9ff;}
.cell-num{font-weight:700;font-size:0.75rem;}
.cell-name{font-size:0.6rem;opacity:0.7;}
.ctrl-active-label{font-size:0.78rem;color:rgba(255,255,255,0.6);margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;}
.ctrl-active-label strong{color:#fff;}
.upload-btn{background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.2);color:#fff;border-radius:6px;padding:2px 8px;font-size:0.65rem;cursor:pointer;transition:all 0.2s;}
.upload-btn:hover{background:rgba(255,255,255,0.2);}
.reset-btn{background:rgba(255,80,80,0.15);border:1px solid rgba(255,80,80,0.3);color:#ff8080;border-radius:6px;padding:2px 10px;font-size:0.68rem;cursor:pointer;}
.reset-btn:hover{background:rgba(255,80,80,0.3);}
.ctrl-row{display:grid;grid-template-columns:64px 1fr 50px;align-items:center;gap:10px;margin-bottom:10px;}
.ctrl-label{font-size:0.72rem;color:rgba(255,255,255,0.5);font-weight:500;}
input[type="range"]{-webkit-appearance:none;appearance:none;width:100%;height:4px;background:rgba(255,255,255,0.1);border-radius:2px;outline:none;cursor:pointer;}
input[type="range"]::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;background:#a89bff;cursor:pointer;}
.ctrl-val{font-size:0.7rem;font-variant-numeric:tabular-nums;color:#a89bff;font-weight:600;text-align:right;}
.crop-info{margin-top:16px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:12px;}
.crop-title{font-size:0.68rem;font-weight:600;color:rgba(255,255,255,0.4);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:10px;}
.crop-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;}
.crop-side{display:flex;flex-direction:column;gap:2px;}
.crop-dir{font-size:0.62rem;color:rgba(255,255,255,0.3);}
.crop-val{font-size:0.7rem;font-weight:700;color:#ff8080;font-variant-numeric:tabular-nums;}
.crop-val.is-add{color:#80ffb0;}
.crop-note{font-size:0.62rem;color:rgba(255,255,255,0.3);line-height:1.5;}
.crop-note strong{color:rgba(255,255,255,0.6);}
.raw-vals{margin-top:12px;padding:8px 10px;background:rgba(0,0,0,0.3);border-radius:8px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
.raw-label{font-size:0.65rem;color:rgba(255,255,255,0.3);white-space:nowrap;}
code{font-size:0.68rem;color:#80d4ff;word-break:break-all;}
</style>
