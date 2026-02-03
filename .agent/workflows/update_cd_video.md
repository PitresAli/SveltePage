---
description: Update the CD video sequence from source images, generate transparent webm files, and update the website implementation.
---

# Update CD Video Workflow

This workflow processes a sequence of PNG images in `static/videos/CDVideoSeq1`, converts them to transparent WebM videos (forward and reverse), updates the Svelte component to use the new files, and cleans up old video files.

## 1. Analyze Source Frames

First, we need to determine the range of frames available in the source directory.

1.  List the files in `static/videos/CDVideoSeq1` to find the last frame number.
    *   Files should be named `0001.png`, `0002.png`, etc.
    *   Identify the highest number (e.g., `0150` or `0200`).
    *   Let's call the first frame `0001` and the last frame `END_FRAME`.

## 2. Define New Filenames

Based on the frame range, define the new target filenames:
*   **Forward**: `0001-[END_FRAME]-trans-opt.webm`
*   **Reverse**: `0001-[END_FRAME]-r-trans-opt.webm`

## 3. Generate Videos

Use `ffmpeg` to generate the new video files. Run the following commands (substitute `[END_FRAME]` with the actual number you found):

**Generate Forward Video:**
```powershell
ffmpeg -y -f image2 -framerate 24 -i static/videos/CDVideoSeq1/%04d.png -vf "scale=864:864,gblur=sigma=0.5" -c:v libvpx-vp9 -b:v 0 -crf 34 -pix_fmt yuva420p -auto-alt-ref 0 static/videos/0001-[END_FRAME]-trans-opt.webm
```

**Generate Reverse Video:**
```powershell
ffmpeg -y -f image2 -framerate 24 -i static/videos/CDVideoSeq1/%04d.png -vf "reverse,scale=864:864,gblur=sigma=0.5" -c:v libvpx-vp9 -b:v 0 -crf 34 -pix_fmt yuva420p -auto-alt-ref 0 static/videos/0001-[END_FRAME]-r-trans-opt.webm
```

## 4. Update Implementation

We need to update both the default values in the component and the explicit references in the projects data.

### Update Component Defaults
1.  Read `src/lib/components/ProjectCover.svelte`.
2.  Find the lines defining `videoSrc` and `videoReverseSrc` defaults:
    ```javascript
    let videoSrc = $derived(
        project?.videoSrc || "/videos/0001-XXXX-trans-opt.webm",
    );
    let videoReverseSrc = $derived(
        project?.videoReverseSrc || "/videos/0001-XXXX-r-trans-opt.webm",
    );
    ```
3.  Replace the old filenames with the newly generated filenames.

### Update Projects Data
1.  Read `src/lib/projects.js`.
2.  Replace all occurrences of the old video filenames (e.g., `/videos/cover-forward.webm` or previous numbered versions) with the new filenames:
    *   `/videos/0001-[END_FRAME]-trans-opt.webm`
    *   `/videos/0001-[END_FRAME]-r-trans-opt.webm`

## 5. Remove Old Files

Clean up the directory by removing the old WebM files that are no longer in use.

1.  List files in `static/videos`.
2.  Identify files matching the pattern `*-trans-opt.webm`, `*-r-trans-opt.webm`, or standard names like `cover-forward.webm`, `cover-reverse.webm`.
3.  Delete any video files that do **not** match the new filenames we just created.

## 6. Update Experimental Assets

The `src/lib/components/experimental/ExperimentalProjectCover.svelte` component uses duplicate video files located in `static/assets/experimental`. We need to update these as well to ensure consistency.

1.  Copy the newly generated forward video to `static/assets/experimental/forward.webm`.
2.  Copy the newly generated reverse video to `static/assets/experimental/reverse.webm`.

```powershell
Copy-Item "static/videos/0001-[END_FRAME]-trans-opt.webm" "static/assets/experimental/forward.webm" -Force
Copy-Item "static/videos/0001-[END_FRAME]-r-trans-opt.webm" "static/assets/experimental/reverse.webm" -Force
```
