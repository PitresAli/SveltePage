<script>
    import { projectCoverSettings } from "$lib/projectCoverSettings.svelte.js";

    let isCollapsed = $state(false);

    function toggleCollapse() {
        isCollapsed = !isCollapsed;
    }

    function close() {
        projectCoverSettings.showControls = false;
    }
</script>

{#if projectCoverSettings.showControls}
    <div class="controls-panel" class:collapsed={isCollapsed}>
        <div class="panel-header">
            <span class="panel-title">COVER CONTROLS</span>
            <div class="header-buttons">
                <button class="collapse-btn" onclick={toggleCollapse}>
                    {isCollapsed ? "▼" : "▲"}
                </button>
                <button class="close-btn" onclick={close}>×</button>
            </div>
        </div>

        {#if !isCollapsed}
            <div class="panel-content">
                <!-- Playback Speed -->
                <div class="control-group">
                    <div class="control-header">
                        <span
                            >Playback Speed ({projectCoverSettings.playbackSpeed.toFixed(
                                1,
                            )}x)</span
                        >
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField(
                                    "playbackSpeed",
                                )}>↻</button
                        >
                    </div>
                    <input
                        type="range"
                        min="1"
                        max="20"
                        step="0.1"
                        bind:value={projectCoverSettings.playbackSpeed}
                    />
                </div>

                <!-- Reverse Speed -->
                <div class="control-group">
                    <div class="control-header">
                        <span
                            >Reverse Speed ({projectCoverSettings.reverseSpeed.toFixed(
                                1,
                            )}x)</span
                        >
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField("reverseSpeed")}
                            >↻</button
                        >
                    </div>
                    <input
                        type="range"
                        min="1"
                        max="20"
                        step="0.1"
                        bind:value={projectCoverSettings.reverseSpeed}
                    />
                </div>

                <!-- Brightness -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Brightness</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField("brightness")}
                            >↻</button
                        >
                    </div>
                    <span class="value"
                        >{projectCoverSettings.brightness.toFixed(2)}</span
                    >
                    <input
                        type="range"
                        min="0.5"
                        max="2"
                        step="0.01"
                        bind:value={projectCoverSettings.brightness}
                    />
                </div>

                <!-- Contrast -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Contrast</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField("contrast")}
                            >↻</button
                        >
                    </div>
                    <span class="value"
                        >{projectCoverSettings.contrast.toFixed(2)}</span
                    >
                    <input
                        type="range"
                        min="0.5"
                        max="2"
                        step="0.01"
                        bind:value={projectCoverSettings.contrast}
                    />
                </div>

                <!-- Saturation -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Saturation</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField("saturation")}
                            >↻</button
                        >
                    </div>
                    <span class="value"
                        >{projectCoverSettings.saturation.toFixed(2)}</span
                    >
                    <input
                        type="range"
                        min="0"
                        max="2"
                        step="0.01"
                        bind:value={projectCoverSettings.saturation}
                    />
                </div>

                <!-- Hue -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Hue Shift</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField("hue")}
                            >↻</button
                        >
                    </div>
                    <span class="value">{projectCoverSettings.hue}°</span>
                    <input
                        type="range"
                        min="-180"
                        max="180"
                        step="1"
                        bind:value={projectCoverSettings.hue}
                    />
                </div>

                <!-- Transition Duration -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Transition Duration</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField(
                                    "transitionDuration",
                                )}>↻</button
                        >
                    </div>
                    <span class="value"
                        >{projectCoverSettings.transitionDuration.toFixed(
                            2,
                        )}s</span
                    >
                    <input
                        type="range"
                        min="0.1"
                        max="1"
                        step="0.05"
                        bind:value={projectCoverSettings.transitionDuration}
                    />
                </div>

                <!-- Rotation Speed -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Rotation Speed</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField(
                                    "rotationSpeed",
                                )}>↻</button
                        >
                    </div>
                    <span class="value"
                        >{projectCoverSettings.rotationSpeed.toFixed(2)}</span
                    >
                    <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.02"
                        bind:value={projectCoverSettings.rotationSpeed}
                    />
                </div>

                <!-- Cover Width -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Cover Width</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField("coverWidth")}
                            >↻</button
                        >
                    </div>
                    <span class="value"
                        >{projectCoverSettings.coverWidth}px</span
                    >
                    <input
                        type="range"
                        min="300"
                        max="800"
                        step="10"
                        bind:value={projectCoverSettings.coverWidth}
                    />
                </div>

                <!-- Expanded Height -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Expanded Height</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField(
                                    "expandedHeight",
                                )}>↻</button
                        >
                    </div>
                    <span class="value"
                        >{projectCoverSettings.expandedHeight}px</span
                    >
                    <input
                        type="range"
                        min="400"
                        max="1000"
                        step="10"
                        bind:value={projectCoverSettings.expandedHeight}
                    />
                </div>

                <!-- Collapsed Height -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Collapsed Height</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField(
                                    "collapsedHeight",
                                )}>↻</button
                        >
                    </div>
                    <span class="value"
                        >{projectCoverSettings.collapsedHeight}px</span
                    >
                    <input
                        type="range"
                        min="50"
                        max="300"
                        step="5"
                        bind:value={projectCoverSettings.collapsedHeight}
                    />
                </div>

                <!-- Glow Opacity -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Glow Opacity</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField("glowOpacity")}
                            >↻</button
                        >
                    </div>
                    <span class="value"
                        >{projectCoverSettings.glowOpacity.toFixed(2)}</span
                    >
                    <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        bind:value={projectCoverSettings.glowOpacity}
                    />
                </div>

                <!-- Glow Blur -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Glow Blur</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField("glowBlur")}
                            >↻</button
                        >
                    </div>
                    <span class="value">{projectCoverSettings.glowBlur}px</span>
                    <input
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        bind:value={projectCoverSettings.glowBlur}
                    />
                </div>

                <!-- Cover Spacing (Normal) -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Cover Gap (Normal)</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField("coverSpacing")}
                            >↻</button
                        >
                    </div>
                    <span class="value"
                        >{projectCoverSettings.coverSpacing.toFixed(1)}°</span
                    >
                    <input
                        type="range"
                        min="5"
                        max="25"
                        step="0.5"
                        bind:value={projectCoverSettings.coverSpacing}
                    />
                </div>

                <!-- Cover Spacing (Expanded) -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Cover Gap (Hover)</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField(
                                    "coverSpacingExpanded",
                                )}>↻</button
                        >
                    </div>
                    <span class="value"
                        >{projectCoverSettings.coverSpacingExpanded.toFixed(
                            1,
                        )}°</span
                    >
                    <input
                        type="range"
                        min="5"
                        max="40"
                        step="0.5"
                        bind:value={projectCoverSettings.coverSpacingExpanded}
                    />
                </div>

                <!-- Arc Radius -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Arc Radius</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField(
                                    "arcRadiusMultiplier",
                                )}>↻</button
                        >
                    </div>
                    <span class="value"
                        >{(
                            projectCoverSettings.arcRadiusMultiplier * 100
                        ).toFixed(0)}%</span
                    >
                    <input
                        type="range"
                        min="0.3"
                        max="1.0"
                        step="0.05"
                        bind:value={projectCoverSettings.arcRadiusMultiplier}
                    />
                </div>

                <!-- Arc Center X -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Arc Center X</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField(
                                    "arcCenterXMultiplier",
                                )}>↻</button
                        >
                    </div>
                    <span class="value"
                        >{(
                            projectCoverSettings.arcCenterXMultiplier * 100
                        ).toFixed(0)}%</span
                    >
                    <input
                        type="range"
                        min="-1.5"
                        max="0.5"
                        step="0.05"
                        bind:value={projectCoverSettings.arcCenterXMultiplier}
                    />
                </div>

                <!-- Scroll Interpolation -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Scroll Interpolation</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField(
                                    "scrollSmoothing",
                                )}>↻</button
                        >
                    </div>
                    <span class="value"
                        >{(projectCoverSettings.scrollSmoothing * 100).toFixed(
                            0,
                        )}% (lower = floatier)</span
                    >
                    <input
                        type="range"
                        min="0.01"
                        max="0.3"
                        step="0.01"
                        bind:value={projectCoverSettings.scrollSmoothing}
                    />
                </div>

                <!-- Carousel Motion -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Carousel Motion</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField(
                                    "carouselDuration",
                                )}>↻</button
                        >
                    </div>
                    <span class="value"
                        >{projectCoverSettings.carouselDuration.toFixed(
                            2,
                        )}s</span
                    >
                    <input
                        type="range"
                        min="0.1"
                        max="2.0"
                        step="0.1"
                        bind:value={projectCoverSettings.carouselDuration}
                    />
                </div>

                <!-- Spotlight Scale -->
                <div class="control-group">
                    <div class="control-header">
                        <span>Spotlight Scale</span>
                        <button
                            class="reset-btn"
                            onclick={() =>
                                projectCoverSettings.resetField(
                                    "spotlightScale",
                                )}>↻</button
                        >
                    </div>
                    <span class="value"
                        >{(projectCoverSettings.spotlightScale * 100).toFixed(
                            0,
                        )}%</span
                    >
                    <input
                        type="range"
                        min="1.0"
                        max="2.0"
                        step="0.05"
                        bind:value={projectCoverSettings.spotlightScale}
                    />
                </div>

                <!-- Reset All -->
                <button
                    class="reset-all-btn"
                    onclick={() => projectCoverSettings.reset()}
                >
                    Reset All to Defaults
                </button>
            </div>
        {/if}
    </div>
{/if}

<style>
    .controls-panel {
        position: fixed;
        top: 80px;
        right: 20px;
        width: 260px;
        background: rgba(0, 0, 0, 0.9);
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 12px;
        z-index: 9999;
        font-family: system-ui, sans-serif;
        font-size: 12px;
        color: white;
        max-height: calc(100vh - 100px);
        overflow: hidden;
        display: flex;
        flex-direction: column;
    }

    .controls-panel.collapsed {
        max-height: 40px;
    }

    .panel-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 10px 12px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        background: rgba(255, 255, 255, 0.05);
    }

    .panel-title {
        font-weight: 600;
        letter-spacing: 0.5px;
    }

    .header-buttons {
        display: flex;
        gap: 8px;
    }

    .collapse-btn,
    .close-btn {
        background: none;
        border: none;
        color: rgba(255, 255, 255, 0.6);
        cursor: pointer;
        font-size: 14px;
        padding: 0 4px;
    }

    .collapse-btn:hover,
    .close-btn:hover {
        color: white;
    }

    .panel-content {
        padding: 12px;
        overflow-y: auto;
        flex: 1;
    }

    .control-group {
        margin-bottom: 16px;
    }

    .control-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 4px;
    }

    .control-header span {
        color: rgba(255, 255, 255, 0.8);
    }

    .value {
        display: block;
        color: rgba(255, 255, 255, 0.5);
        font-size: 11px;
        margin-bottom: 4px;
    }

    .reset-btn {
        background: none;
        border: none;
        color: rgba(255, 255, 255, 0.4);
        cursor: pointer;
        font-size: 14px;
        padding: 0 4px;
    }

    .reset-btn:hover {
        color: white;
    }

    input[type="range"] {
        width: 100%;
        height: 4px;
        -webkit-appearance: none;
        appearance: none;
        background: rgba(255, 255, 255, 0.2);
        border-radius: 2px;
        outline: none;
    }

    input[type="range"]::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 14px;
        height: 14px;
        background: #4a7c4e;
        border-radius: 50%;
        cursor: pointer;
    }

    input[type="range"]::-moz-range-thumb {
        width: 14px;
        height: 14px;
        background: #4a7c4e;
        border-radius: 50%;
        cursor: pointer;
        border: none;
    }

    .reset-all-btn {
        width: 100%;
        padding: 10px;
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 6px;
        color: white;
        cursor: pointer;
        font-size: 12px;
        margin-top: 8px;
    }

    .reset-all-btn:hover {
        background: rgba(255, 255, 255, 0.15);
    }
</style>
