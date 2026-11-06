# Performance observations — 6 November 2026

## Method

A local Vite development server was opened in headless Chromium at 1280 × 800. Each route was loaded in a fresh page and observed for eight seconds after `DOMContentLoaded`. Responses were recorded from the browser; `HTMLCanvasElement.getContext` was instrumented before page scripts to count successful WebGL context requests. Response `Content-Length` describes a response, not necessarily bytes transferred over the network. Browser cache, range requests, development tooling, host GPU, and software rendering can affect these observations. This is not a production or physical-device benchmark.

## Observations

- `/projects` rendered ten video elements. Ten HTTP 206 responses referenced two repeated WebM assets, whose response lengths were 709,222 and 707,332 bytes. Resource Timing showed cache/shared-transfer effects, so these response sizes cannot be summed to calculate transfer cost. The page also requested `/images/BGCD.png` (8,014,670 bytes).
- `/experimental-projects` rendered ten video elements and produced five requests each for its forward and reverse WebM files (response lengths 1,574,121 and 1,573,367 bytes), as well as the same background image. Request counts do not establish total transferred bytes.
- `/pictures` created 15 successful WebGL contexts and requested the 15 gallery thumbnails. The count does not establish a leak or quantify GPU load.

## Follow-up

Profile a production build with cold and warm caches, desktop and representative physical mobile hardware, and record transferred bytes, frame time, memory and GPU usage. Consider loading or sharing carousel videos only where necessary, while preserving both animation directions and testing all transitions. Compare a compressed or responsive background visually before replacing it. Investigate a shared gallery renderer or static/visible-only alternative if profiling shows context pressure, with tests for appearance, selection, lifecycle cleanup and WebGL failure. Do not infer an improvement from request count alone.
