<script>
	import ToolboxPanel from "$lib/components/ToolboxPanel.svelte";
	import { onMount } from 'svelte';
	import CommonBackButton from '$lib/components/CommonBackButton.svelte';
	import SoftImageGrid from '$lib/components/SoftImageGrid.svelte';
	import CommonLightbox from '$lib/components/CommonLightbox.svelte';
	import { interfaceContent } from '$lib/content/index.js';

	const STORAGE_KEY = 'interface-project-page-v1';
	const defaultImages = Array.isArray(interfaceContent.images) ? interfaceContent.images : [];
	const defaultGridOptions = { seam: 3, radius: 14, bevel: 18, lift: 10, shadow: 0.2, ...(interfaceContent.gridOptions ?? {}) };
	const gridControls = [
		['Seam blend', 'seam', 1, 16, 0.5, 'px'],
		['Corner rounding', 'radius', 0, 40, 1, 'px'],
		['Bevel width', 'bevel', 4, 40, 1, 'px'],
		['Hover depth', 'lift', 0, 24, 1, 'px'],
		['Neighbor shadow', 'shadow', 0, 0.5, 0.01, '']
	];

	let title = $state(interfaceContent.title || 'better computer interface');
	let titleSize = $state(Number.isFinite(interfaceContent.titleSize) ? interfaceContent.titleSize : 5.2);
	let titleWeight = $state(Number.isFinite(interfaceContent.titleWeight) ? interfaceContent.titleWeight : 315);
	let titleColor = $state(interfaceContent.titleColor || '#111111');
	let images = $state(defaultImages);
	let gridOptions = $state({ ...defaultGridOptions });
	let lightboxOpen = $state(false);
	let lightboxIndex = $state(0);
	const galleryImages = $derived(images.slice(1).map((src, index) => ({
		src,
		thumbnail: /^\/images\/gallery_\d+\.png$/.test(src) ? src.replace('.png', '_thumb.webp') : src,
		alt: `Interface gallery image ${index + 1}`
	})));
	let toolboxOpen = $state(false);
	let uploadState = $state('');
	let uploading = $state(false);
	let fileInput = $state();

	const headingStyle = $derived(
		`--title-size: ${titleSize}; --title-weight: ${titleWeight}; --title-color: ${titleColor};`
	);

	function persist() {
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify({ title, titleSize, titleWeight, titleColor, images, gridOptions }));
		} catch {
			uploadState = 'Could not save these settings in this browser.';
		}
	}

	function reset() {
		title = interfaceContent.title || 'better computer interface';
		titleSize = Number.isFinite(interfaceContent.titleSize) ? interfaceContent.titleSize : 5.2;
		titleWeight = Number.isFinite(interfaceContent.titleWeight) ? interfaceContent.titleWeight : 315;
		titleColor = interfaceContent.titleColor || '#111111';
		images = [...defaultImages];
		gridOptions = { ...defaultGridOptions };
		persist();
	}

	async function addImages(event) {
		const selected = Array.from(event.currentTarget.files ?? []);
		if (!selected.length) return;
		uploading = true;
		try {
			// The server limits a single request, not the number of gallery images.
			for (let offset = 0; offset < selected.length; offset += 20) {
				uploadState = `Uploading ${offset + 1}–${Math.min(offset + 20, selected.length)} of ${selected.length}…`;
				const form = new FormData();
				for (const file of selected.slice(offset, offset + 20)) form.append('files', file);
				const response = await fetch('/api/interface-images', { method: 'POST', body: form });
				const result = await response.json();
				if (!response.ok) throw new Error(result.error || 'Image upload failed.');
				images = [...images, ...result.paths];
				persist();
			}
			uploadState = `${selected.length} image${selected.length === 1 ? '' : 's'} added.`;
		} catch (error) {
			uploadState = error.message || 'Image upload failed.';
		} finally {
			uploading = false;
			if (fileInput) fileInput.value = '';
		}
	}

	function moveImage(index, direction) {
		const next = index + direction;
		if (next < 0 || next >= images.length) return;
		const reordered = [...images];
		[reordered[index], reordered[next]] = [reordered[next], reordered[index]];
		images = reordered;
		persist();
	}

	function removeImage(index) {
		images = images.filter((_, imageIndex) => imageIndex !== index);
		persist();
	}

	onMount(() => {
		try {
			const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
			if (saved && typeof saved === 'object') {
				if (typeof saved.title === 'string') title = saved.title;
				if (Number.isFinite(saved.titleSize)) titleSize = saved.titleSize;
				if (Number.isFinite(saved.titleWeight)) titleWeight = saved.titleWeight;
				if (typeof saved.titleColor === 'string') titleColor = saved.titleColor;
				if (Array.isArray(saved.images)) {
					const previous = saved.images.filter((image) => typeof image === 'string');
					// Upgrade the original two demo images without replacing a customized gallery.
					if (!(previous.length === 2 && previous[0] === '/images/projects/interface/interface-01.png' && previous[1] === '/images/projects/interface/interface-02.png')) images = previous;
				}
				for (const [, key, min, max] of gridControls) {
					if (Number.isFinite(saved.gridOptions?.[key])) gridOptions[key] = Math.max(min, Math.min(max, saved.gridOptions[key]));
				}
			}
		} catch {
			localStorage.removeItem(STORAGE_KEY);
		}
	});
</script>

<svelte:head>
	<title>Interface — Projects</title>
	<meta name="description" content="A study in better computer interfaces." />
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link href="https://fonts.googleapis.com/css2?family=Sono:MONO,wght@0..1,200..800&display=swap" rel="stylesheet" />
</svelte:head>

<main class="interface-page">
	<CommonBackButton href="/projects" />
	{#if images.length}
		<section class="hero-image" aria-label="Interface project cover">
			<img src={images[0]} alt="Interface project visual" fetchpriority="high" />
		</section>
	{/if}

	<section class="statement" aria-label="Project title">
		<h1 style={headingStyle}>{title}</h1>
	</section>

	<section id="image-grid" class="image-gallery" aria-label="Interface project images">
		<SoftImageGrid images={galleryImages} options={gridOptions} onselect={(index) => { lightboxIndex = index; lightboxOpen = true; }} />
	</section>
	<footer><span>INTERFACE</span><span>2026</span></footer>

	<button class="toolbox-trigger" type="button" aria-label="Open Interface toolbox" aria-expanded={toolboxOpen} onclick={() => (toolboxOpen = !toolboxOpen)}>
		<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.64 5.64l1.42 1.42m9.88 9.88 1.42 1.42m0-12.72-1.42 1.42m-9.88 9.88-1.42 1.42"/><circle cx="12" cy="12" r="4"/></svg>
	</button>

	{#if toolboxOpen}
		<ToolboxPanel label="Interface toolbox">
		<aside class="toolbox toolbox-surface" aria-label="Interface settings">
			<header><h2>Interface toolbox</h2><button class="close" type="button" aria-label="Close toolbox" onclick={() => (toolboxOpen = false)}>×</button></header>
			<label class="field">Title<input bind:value={title} oninput={persist} /></label>
			<label class="field" for="interface-title-size">Size <output>{Math.round(titleSize * 15.38)}px</output><input id="interface-title-size" type="range" min="2.5" max="5.2" step="0.1" bind:value={titleSize} oninput={persist} /></label>
			<label class="field" for="interface-title-weight">Weight <output>{titleWeight}</output><input id="interface-title-weight" type="range" min="200" max="800" step="5" bind:value={titleWeight} oninput={persist} /></label>
			<label class="field color-field">Color<input type="color" bind:value={titleColor} oninput={persist} /></label>
			<section class="image-tools">
				<h3>Grid surface</h3>
				{#each gridControls as [label, key, min, max, step, unit]}
					<label class="field" for={`interface-grid-${key}`}>{label}<output>{gridOptions[key]}{unit}</output><input id={`interface-grid-${key}`} type="range" {min} {max} {step} bind:value={gridOptions[key]} oninput={persist} /></label>
				{/each}
			</section>
			<section class="image-tools">
				<div class="section-heading"><h3>Images</h3><button type="button" disabled={uploading} onclick={() => fileInput?.click()}>Add images</button></div>
				<input bind:this={fileInput} class="file-input" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" multiple onchange={addImages} />
				{#each images as image, index}
					<div class="image-row">
						<img src={image} alt="" />
						<span>{index === 0 ? 'Cover' : `Image ${index + 1}`}</span>
						<div><button type="button" aria-label="Move image up" disabled={index === 0} onclick={() => moveImage(index, -1)}>↑</button><button type="button" aria-label="Move image down" disabled={index === images.length - 1} onclick={() => moveImage(index, 1)}>↓</button><button type="button" aria-label="Remove image" onclick={() => removeImage(index)}>×</button></div>
					</div>
				{/each}
			</section>
			<div class="toolbox-footer"><button type="button" onclick={reset}>Reset</button><span role="status">{uploadState || 'Changes save in this browser.'}</span></div>
		</aside>
		</ToolboxPanel>
	{/if}
	{#if lightboxOpen}
		<CommonLightbox images={galleryImages} bind:index={lightboxIndex} title="Interface" displayFont="Sono" onclose={() => (lightboxOpen = false)} />
	{/if}
</main>

<style>
	:global(html) { scroll-behavior: smooth; }
	.interface-page { min-height: 100vh; background: #f5f5f2; color: #111; padding: 0 clamp(18px, 4vw, 64px) 28px; }
	.hero-image { height: min(88svh, 980px); min-height: 420px; display: grid; place-items: center; padding: 56px 0 20px; }
	.hero-image img { display: block; width: 100%; height: 100%; object-fit: contain; }
	.statement { width: 100%; min-height: clamp(210px, 32vh, 340px); display: grid; place-items: center; padding: 28px 0; }
	.statement h1 { max-width: 100%; margin: 0; text-align: center; color: var(--title-color); font-family: "Sono", sans-serif; font-size: clamp(40px, calc(var(--title-size) * 1vw), 80px); font-weight: var(--title-weight); font-variation-settings: "MONO" 0, "wght" var(--title-weight); line-height: 1.1; letter-spacing: -0.065em; }
	.image-gallery { width: min(100%, 1440px); margin: 0 auto; }
	footer { display: flex; justify-content: space-between; margin: 56px auto 0; max-width: 1440px; font: 11px/1.4 system-ui, sans-serif; letter-spacing: .12em; color: #aaa; }
	.toolbox-trigger { position: fixed; z-index: 50; top: 24px; right: 24px; display: grid; place-items: center; width: 44px; height: 44px; border: 1px solid #1113; border-radius: 50%; background: #f5f5f2dd; color: #111; cursor: pointer; backdrop-filter: blur(12px); }
	.toolbox-trigger svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; }
	.toolbox { z-index: 60;     overflow: auto; padding: 20px; }
	.toolbox header, .section-heading, .toolbox-footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
	.toolbox h2 { margin: 0; font-size: 16px; }
	.toolbox h3 { margin: 0; font-size: 12px; text-transform: uppercase; letter-spacing: .08em; }
	.toolbox button { border: 1px solid #ffffff26; border-radius: 7px; background: #ffffff12; color: inherit; padding: 6px 9px; cursor: pointer; }
	.toolbox button:disabled { opacity: .35; cursor: default; }
	.toolbox .close { border: 0; background: transparent; font-size: 22px; padding: 0 5px; }
	.field { display: block; margin-top: 18px; }
	.field output { float: right; color: #aaa; }
	.field input:not([type="color"]) { display: block; box-sizing: border-box; width: 100%; margin-top: 8px; }
	.field input:not([type="range"]) { padding: 8px 10px; border: 1px solid #ffffff26; border-radius: 7px; background: #fff; color: #111; }
	.field input[type="range"] { accent-color: #fff; }
	.color-field { display: flex; justify-content: space-between; align-items: center; }
	.color-field input { width: 42px; height: 30px; padding: 2px; border: 1px solid #ffffff26; border-radius: 6px; background: white; }
	.image-tools { margin-top: 20px; padding-top: 16px; border-top: 1px solid #1112; }
	.section-heading button { font-size: 12px; }
	.file-input { display: none; }
	.image-row { display: grid; grid-template-columns: 48px 1fr auto; align-items: center; gap: 9px; margin-top: 10px; }
	.image-row img { width: 48px; height: 38px; border-radius: 5px; object-fit: cover; background: #ddd; }
	.image-row span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #bbb; }
	.image-row div { display: flex; gap: 3px; }
	.image-row button { padding: 3px 7px; }
	.toolbox-footer { margin-top: 18px; padding-top: 12px; border-top: 1px solid #1112; align-items: flex-start; }
	.toolbox-footer span { text-align: right; color: #aaa; font-size: 11px; }
	@media (max-width: 700px) { .interface-page { padding-inline: 16px; } .hero-image { min-height: 340px; height: 72svh; } .statement { min-height: 190px; } .statement h1 { letter-spacing: -.055em; } .toolbox-trigger { top: 16px; right: 16px; }  }
</style>
