<script>
 import {onMount} from 'svelte'; import PageHeader from '$lib/components/PageHeader.svelte'; import ContactSettingsPanel from '$lib/components/ContactSettingsPanel.svelte'; import RealisticStarField from '$lib/components/RealisticStarField.svelte'; import EarthGlobe from '$lib/components/EarthGlobe.svelte'; import {contactSettings} from '$lib/contactSettings.svelte.js';
 let stage=$state(null),fallbackCanvas=$state(null),hoveredIndex=$state(-1),hoverBounds=$state.raw(Array.from({length:4},()=>[0,0,1,0])),showSettings=$state(false),activeModal=$state(null),copied=$state(false),planetTexturesLoaded=$state(false),starsReady=$state(false),sceneVisible=$state(false),frame,mounted=$state(false),pageReady=$state(false); const cs=$derived(contactSettings.values); const v=(o,k,f)=>o?.[k]??f; const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
 let sceneRevealQueued=false;
 function revealScene(){if(sceneVisible||sceneRevealQueued)return;sceneRevealQueued=true;requestAnimationFrame(()=>requestAnimationFrame(()=>{sceneVisible=true;sceneRevealQueued=false}))}
 function markPageReady(){if(pageReady||contactSettings.loading||cs.planet?.enabled&&!planetTexturesLoaded||cs.stars?.enabled&&!starsReady)return;pageReady=true;requestAnimationFrame(()=>{document.dispatchEvent(new CustomEvent('sveltepage:ready'));if(!document.querySelector('.navigation-loader')&&document.documentElement.dataset.navigationCovered!=='true')revealScene()})}
 function textTop(){return Math.min(Math.max(innerHeight*.21,180),224)}
 const grade=$derived(cs.grade??{}),gradeEnabled=$derived(grade.enabled!==false),gradeExposure=$derived(Math.pow(2,v(grade,'exposure',0))),gradeGamma=$derived(1/Math.max(.05,v(grade,'gamma',1))),gradeLift=$derived(v(grade,'lift',0));
 const gradeR=$derived(Math.max(.05,gradeExposure*v(grade,'gain',1)*v(grade,'redGain',1)*(1+v(grade,'temperature',0)*.18+v(grade,'tint',0)*.07))),gradeG=$derived(Math.max(.05,gradeExposure*v(grade,'gain',1)*v(grade,'greenGain',1)*(1-v(grade,'tint',0)*.14))),gradeB=$derived(Math.max(.05,gradeExposure*v(grade,'gain',1)*v(grade,'blueGain',1)*(1-v(grade,'temperature',0)*.18+v(grade,'tint',0)*.07)));
 const gradeIsNeutral=$derived(gradeR===1&&gradeG===1&&gradeB===1&&gradeGamma===1&&gradeLift===0&&v(grade,'brightness',1)===1&&v(grade,'contrast',1)===1&&v(grade,'saturation',1)*(1+v(grade,'vibrance',0)*.5)===1&&v(grade,'hue',0)===0&&v(grade,'sepia',0)===0);
 const gradeFilter=$derived(gradeEnabled&&!gradeIsNeutral?`url(#contact-scene-grade) brightness(${v(grade,'brightness',1)}) contrast(${v(grade,'contrast',1)}) saturate(${Math.max(0,v(grade,'saturation',1)*(1+v(grade,'vibrance',0)*.5))}) hue-rotate(${v(grade,'hue',0)}deg) sepia(${v(grade,'sepia',0)})`:'none');
 const splitToneStyle=$derived(`position:absolute;inset:0;pointer-events:none;z-index:50;mix-blend-mode:color;background:linear-gradient(to bottom,rgba(${v(grade,'highlightR',255)},${v(grade,'highlightG',220)},${v(grade,'highlightB',184)},${v(grade,'highlightAmount',0)}) 0%,transparent 47%,rgba(${v(grade,'shadowR',34)},${v(grade,'shadowG',52)},${v(grade,'shadowB',92)},${v(grade,'shadowAmount',0)}) 100%);opacity:${gradeEnabled?1:0}`);
 const vignetteStart=$derived(Math.round(v(grade,'vignetteSize',.58)*75)),vignetteMid=$derived(Math.min(99,Math.round(vignetteStart+(100-vignetteStart)*v(grade,'vignetteSoftness',.42)))),vignetteStyle=$derived(`position:absolute;inset:0;pointer-events:none;z-index:52;background:radial-gradient(ellipse at center,transparent ${vignetteStart}%,rgba(0,0,0,${v(grade,'vignette',0)*.45}) ${vignetteMid}%,rgba(0,0,0,${v(grade,'vignette',0)}) 100%);opacity:${gradeEnabled?1:0}`);
 const grainStyle=$derived(`position:absolute;inset:-2%;pointer-events:none;z-index:53;mix-blend-mode:overlay;opacity:${gradeEnabled?v(grade,'grain',0)*.32:0};filter:url(#contact-scene-noise);transform:scale(${1+v(grade,'grainSize',1)*.002})`),fadeStyle=$derived(`position:absolute;inset:0;pointer-events:none;z-index:51;background:#a6a09a;mix-blend-mode:screen;opacity:${gradeEnabled?v(grade,'fade',0)*.22:0}`);
 function includePoint(b,x,y){b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y)}
 function includeRotatedRect(b,cx,cy,l,t,r,bt,a){const c=Math.cos(a),s=Math.sin(a);for(const [x,y] of [[l,t],[r,t],[r,bt],[l,bt]])includePoint(b,cx+x*c-y*s,cy+x*s+y*c)}
 function drawFlatLines(ctx,w,h,top,contentH,font,items){const gap=v(cs.layout,'lineGap',.82),align=v(cs.layout,'alignment','center'),ox=v(cs.layout,'offsetX',0)*w,oy=v(cs.layout,'offsetY',0)*h,baseX=(align==='left'?w*.025:align==='right'?w*.975:w*.5)+ox,row=contentH/Math.max(items.length,1),mid=(items.length-1)/2,step=v(cs.layout,'lineStepX',0)*w,bounds=[];ctx.font=font;ctx.textAlign=align;ctx.textBaseline='middle';items.forEach((item,i)=>{const x=baseX+(i-mid)*step,y=top+contentH*.5+(i-mid)*row*gap+oy,m=ctx.measureText(item.text),left=align==='left'?x:align==='right'?x-m.width:x-m.width/2,ascent=m.actualBoundingBoxAscent||parseFloat(font)*.55,descent=m.actualBoundingBoxDescent||parseFloat(font)*.18;ctx.fillText(item.text,x,y);bounds.push([left,y-ascent,left+m.width,y+descent])});return bounds}
 function drawWrappedLines(ctx,w,h,family,weight,items){const l=cs.layout,follow=v(l,'wrapFollowPlanet',true),cx=(follow?50+v(cs.planet,'positionX',0)*.5:v(l,'wrapCenterX',50))/100*w,cy=(follow?50+v(cs.planet,'positionY',0)*.5:v(l,'wrapCenterY',50))/100*h,ox=v(l,'offsetX',0)*w,oy=v(l,'offsetY',0)*h,maxWidth=v(l,'wrapWidth',74)/100*w,depth=v(l,'wrapDepth',9)/100*h,lineSpacing=v(l,'wrapLineSpacing',11)/100*h,rotation=v(l,'wrapRotation',.7),fontSize=Math.min(w,h)*.105*v(cs.text,'fontScale',1)*v(l,'wrapFontScale',.58),font=`${weight} ${fontSize}px ${family}`,mid=(items.length-1)/2,step=v(l,'lineStepX',0)*w,bounds=[];ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';items.forEach((item,lineIndex)=>{const chars=Array.from(item.text),advances=chars.map(ch=>Math.max(ctx.measureText(ch).width,fontSize*.18)),natural=advances.reduce((sum,n)=>sum+n,0),target=Math.min(maxWidth,natural*1.22),scale=target/Math.max(natural,1),lineX=(lineIndex-mid)*step,baseY=cy+(lineIndex-mid)*lineSpacing+oy,b=[Infinity,Infinity,-Infinity,-Infinity];let cursor=-natural/2;chars.forEach((ch,i)=>{const advance=advances[i],naturalCenter=cursor+advance/2,normalized=naturalCenter/Math.max(natural/2,1),phase=normalized*Math.PI/2,x=cx+ox+lineX+naturalCenter*scale,y=baseY+depth*(1-Math.cos(phase)),slope=depth*Math.sin(phase)*(Math.PI/2)/Math.max(target/2,1),angle=Math.atan(slope)*rotation,m=ctx.measureText(ch),left=-m.width/2,right=m.width/2,top=-(m.actualBoundingBoxAscent||fontSize*.55),bottom=m.actualBoundingBoxDescent||fontSize*.18;ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillText(ch,0,0);ctx.restore();includeRotatedRect(b,x,y,left,top,right,bottom,angle);cursor+=advance});bounds.push(b)});return bounds}
 function normalizedBounds(bounds,w,h){const p=Math.max(12,Math.min(w,h)*.018);return bounds.map(([l,t,r,b])=>[clamp((l-p)/w),clamp((t-p)/h),clamp((r+p)/w),clamp((b+p)/h)])}
 let persistentMask = null, persistentText = null;
 function renderFlatText(w, h, top, contentH) {
  if (!fallbackCanvas) return;
  if (fallbackCanvas.width !== w || fallbackCanvas.height !== h) {
   fallbackCanvas.width = w; fallbackCanvas.height = h;
  }
  const fctx = fallbackCanvas.getContext('2d');
  fctx.clearRect(0, 0, w, h);
  const items = cs.text.items || [], family = getComputedStyle(stage).getPropertyValue('--heading-font').trim() || "'NeueMetana', sans-serif", weight = v(cs.text, 'fontWeight', 700), fontSize = Math.min(w * 0.11, contentH / Math.max(items.length, 1) * 0.72) * v(cs.text, 'fontScale', 1);
  if (!persistentMask) persistentMask = document.createElement('canvas');
  if (persistentMask.width !== w || persistentMask.height !== h) { persistentMask.width = w; persistentMask.height = h; }
  const mx = persistentMask.getContext('2d');
  mx.clearRect(0, 0, w, h); mx.fillStyle = '#fff';
  const measured = drawFlatLines(mx, w, h, top, contentH, `${weight} ${fontSize}px ${family}`, items);
  if (!persistentText) persistentText = document.createElement('canvas');
  if (persistentText.width !== w || persistentText.height !== h) { persistentText.width = w; persistentText.height = h; }
  const tx = persistentText.getContext('2d');
  tx.clearRect(0, 0, w, h);
  tx.globalCompositeOperation = 'source-over';
  const vertical = tx.createLinearGradient(0, 0, 0, h), grey = v(cs.text, 'bottomGrey', 188);
  vertical.addColorStop(0, `rgba(255,255,255,${v(cs.text, 'topOpacity', 1)})`);
  vertical.addColorStop(1, `rgba(${grey},${grey},${grey},${v(cs.text, 'bottomOpacity', 0.68)})`);
  tx.fillStyle = vertical; tx.fillRect(0, 0, w, h);
  tx.globalCompositeOperation = 'destination-in';
  tx.drawImage(persistentMask, 0, 0);
  fctx.drawImage(persistentText, 0, 0);
  hoverBounds = normalizedBounds(measured, w, h);
 }
 function renderSource(){
  if(!stage)return;const rect=stage.getBoundingClientRect();if(rect.width<2||rect.height<2)return;
  try{
   const d=Math.min(devicePixelRatio||1,1.5),w=Math.round(rect.width*d),h=Math.round(rect.height*d),top=Math.round(textTop()*d),contentH=h-top;
   if(!cs.layout?.wrapEnabled){renderFlatText(w,h,top,contentH)}
   else if(fallbackCanvas){const fctx=fallbackCanvas.getContext('2d');fctx.clearRect(0,0,fallbackCanvas.width,fallbackCanvas.height)}
   markPageReady();
  }catch(error){console.error('renderSource error',error)}
 }
 function queue(){if(!frame)frame=requestAnimationFrame(()=>{frame=null;renderSource()})}
 function handleStarsReady(){starsReady=true;queue()}
 function handlePlanetUpdate(state){
  planetTexturesLoaded=!!state?.texturesLoaded;
  if(cs.layout?.wrapEnabled&&state?.contactBounds?.length)hoverBounds=state.contactBounds;
  markPageReady();
 } function hitIndex(event){if(!stage)return -1;const rect=stage.getBoundingClientRect(),x=(event.clientX-rect.left)/Math.max(rect.width,1),y=(event.clientY-rect.top)/Math.max(rect.height,1),hits=hoverBounds.map((bounds,index)=>({bounds,index,area:Math.max(.000001,(bounds[2]-bounds[0])*(bounds[3]-bounds[1]))})).filter(({bounds})=>x>=bounds[0]&&x<=bounds[2]&&y>=bounds[1]&&y<=bounds[3]).sort((a,b)=>a.area-b.area);return hits[0]?.index??-1} function pointerMove(event){hoveredIndex=hitIndex(event)} function pointerClick(event){const index=hitIndex(event);if(index>=0)openItem(cs.text.items[index])} function openItem(item){if(item.copyValue?.trim()){activeModal=item;copied=false}else openDirect(item)} function openDirect(item){if(/^(mailto:|tel:)/i.test(item.href))location.href=item.href;else window.open(item.href,'_blank','noopener,noreferrer');activeModal=null} async function copy(){try{await navigator.clipboard.writeText(activeModal.copyValue);copied=true;setTimeout(()=>activeModal=null,900)}catch{}} function direct(){if(activeModal)openDirect(activeModal)}
 $effect(()=>{JSON.stringify([cs.text,cs.layout,cs.planet,cs.stars,contactSettings.loading]);if(mounted)queue()});onMount(()=>{mounted=true;const ro=new ResizeObserver(queue);ro.observe(stage);addEventListener('resize',queue);document.addEventListener('contact-settings-change',queue);document.addEventListener('sveltepage:uncovered',revealScene);document.fonts?.ready.then(queue);queue();return()=>{ro.disconnect();removeEventListener('resize',queue);document.removeEventListener('contact-settings-change',queue);document.removeEventListener('sveltepage:uncovered',revealScene);cancelAnimationFrame(frame)}});
</script>
<svelte:head><title>Contacts</title></svelte:head>
<main class="contact-page" class:visible={sceneVisible} data-navigation-ready={pageReady}><ContactSettingsPanel bind:open={showSettings}/>
<svg class="grade-defs" aria-hidden="true"><defs><filter id="contact-scene-grade" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="gamma" amplitude={gradeR} exponent={gradeGamma} offset={gradeLift}/><feFuncG type="gamma" amplitude={gradeG} exponent={gradeGamma} offset={gradeLift}/><feFuncB type="gamma" amplitude={gradeB} exponent={gradeGamma} offset={gradeLift}/><feFuncA type="identity"/></feComponentTransfer></filter><filter id="contact-scene-noise" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency={Math.max(.08,.72/v(grade,'grainSize',1))} numOctaves="3" seed="19" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>{#each ['stars','text'] as layer}
    {#if cs.bloom[layer]>0}
        <filter id={'contact-bloom-'+layer} x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
            <feComponentTransfer>
                <feFuncR type="linear" slope="1.25" intercept="-0.05"/>
                <feFuncG type="linear" slope="1.25" intercept="-0.05"/>
                <feFuncB type="linear" slope="1.25" intercept="-0.05"/>
            </feComponentTransfer>
            <feGaussianBlur stdDeviation="3"/>
            <feComponentTransfer><feFuncA type="linear" slope={Math.min(1,cs.bloom[layer]/2)}/></feComponentTransfer>
            <feBlend in2="SourceGraphic" mode="screen"/>
        </filter>
    {/if}
{/each}
</defs></svg>
<PageHeader title="contacts"/><div class="graded-scene" style:filter={gradeFilter}>
{#if cs.stars?.enabled}<RealisticStarField active={true} {...cs.stars} bloomFilter={cs.bloom.stars>0?'url(#contact-bloom-stars)':null} opacity={1} zIndex={0} onready={handleStarsReady}/>{/if}{#if cs.planet?.enabled}{#key cs.planet.textureQuality}<EarthGlobe {...cs.planet} bloom={cs.bloom} contactText={{enabled:cs.layout?.wrapEnabled,layout:cs.layout,text:cs.text}} contactHoverIndex={hoveredIndex} contactSun={cs.sunEdge} contactHover={cs.hover} onupdate={handlePlanetUpdate}/>{/key}{/if}
<section class="contact-stage" bind:this={stage} aria-label="Contact links"><canvas class="source-layer" class:visible={!cs.layout?.wrapEnabled} bind:this={fallbackCanvas} style:filter={cs.bloom.text>0&&!cs.layout?.wrapEnabled?'url(#contact-bloom-text)':null}></canvas><div class="contact-targets"><button type="button" class="hit-surface" tabindex="-1" aria-label="Contact text links" style:cursor={hoveredIndex>=0?'pointer':'default'} onpointermove={pointerMove} onpointerleave={()=>hoveredIndex=-1} onclick={pointerClick}></button>{#each cs.text.items as item,index}{@const bounds=hoverBounds[index]??[0,0,1,0]}<button type="button" class="keyboard-target" style={`left:${bounds[0]*100}%;top:${bounds[1]*100}%;width:${Math.max(0,bounds[2]-bounds[0])*100}%;height:${Math.max(0,bounds[3]-bounds[1])*100}%`} aria-label={item.copyValue?.trim()?`Contact via ${item.label}`:`Open ${item.label}`} onfocus={()=>hoveredIndex=index} onblur={()=>hoveredIndex=-1} onclick={()=>openItem(item)}></button>{/each}</div></section><div class="grade-overlays" aria-hidden="true">{#if gradeEnabled}
    {#if v(grade,'highlightAmount',0)||v(grade,'shadowAmount',0)}<div class="grade-split" style={splitToneStyle}></div>{/if}
    {#if v(grade,'fade',0)}<div class="grade-fade" style={fadeStyle}></div>{/if}
    {#if v(grade,'vignette',0)}<div class="grade-vignette" style={vignetteStyle}></div>{/if}
    {#if v(grade,'grain',0)}<div class="grade-grain" style={grainStyle}></div>{/if}
{/if}</div></div>
{#if activeModal}<div class="modal-backdrop" role="presentation" onclick={()=>activeModal=null} onkeydown={event=>{if(event.key==='Escape')activeModal=null}}><div class="modal-card" role="dialog" tabindex="-1" onclick={event=>event.stopPropagation()} onkeydown={event=>event.stopPropagation()}><strong>{activeModal.label}</strong><div>{activeModal.copyValue}</div><button onclick={copy}>{copied?'Copied':'Copy to clipboard'}</button><button onclick={direct}>Open directly</button><button onclick={()=>activeModal=null}>Cancel</button></div></div>{/if}</main>
<style>.contact-page{position:relative;min-height:100svh;overflow:hidden;background:linear-gradient(#000 0%,#000 34%,#1f0213 100%);opacity:0;transition:opacity 900ms cubic-bezier(.65,0,.35,1)}.contact-page.visible{opacity:1}.contact-stage{position:absolute;inset:0;overflow:hidden;background:transparent;z-index:2}.source-layer{position:absolute;inset:0;width:100%!important;height:100%!important;border-radius:0!important;opacity:0;pointer-events:none}.source-layer.visible{opacity:1}.contact-targets{position:absolute;inset:0;z-index:5}.contact-targets button{position:absolute;min-width:44px;min-height:44px;border:0;background:transparent}.contact-targets .hit-surface{inset:0;z-index:1;width:100%;height:100%;border-radius:0}.contact-targets .keyboard-target{z-index:2;border-radius:12px;pointer-events:none}.contact-targets button:focus-visible{outline:1px solid #ffffffaa;background:#ffffff0b}.modal-backdrop{position:fixed;inset:0;z-index:1200;display:grid;place-items:center;background:#000b;backdrop-filter:blur(12px)}.modal-card{width:min(420px,calc(100vw - 2rem));padding:1.5rem;border:1px solid #ffffff2e;border-radius:18px;background:#160b15;color:#fff;display:grid;gap:.7rem}.modal-card button{padding:.7rem;border:1px solid #ffffff2e;border-radius:10px;background:#ffffff12;color:#fff;cursor:pointer}</style>
