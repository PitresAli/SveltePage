---
description: Update the CD video sequence from source images, generate transparent webm files, and update the website implementation.
---

# Update CD Video Workflow

This workflow processes a sequence of PNG images in `public/videos/CDVideoSeq1`, converts them to transparent WebM videos (forward and reverse), updates the project cover component to use the new files, and cleans up old video files.

## 1. Analyze Source Frames

First, we need to determine the range of frames available in the source directory.

1.  List the files in `public/videos/CDVideoSeq1` to find the last frame number.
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
ffmpeg -y -f image2 -framerate 24 -i public/videos/CDVideoSeq1/%04d.png -vf "scale=864:864,gblur=sigma=0.5" -c:v libvpx-vp9 -b:v 0 -crf 34 -pix_fmt yuva420p -auto-alt-ref 0 public/videos/0001-[END_FRAME]-trans-opt.webm
```

**Generate Reverse Video:**
```powershell
ffmpeg -y -f image2 -framerate 24 -i public/videos/CDVideoSeq1/%04d.png -vf "reverse,scale=864:864,gblur=sigma=0.5" -c:v libvpx-vp9 -b:v 0 -crf 34 -pix_fmt yuva420p -auto-alt-ref 0 public/videos/0001-[END_FRAME]-r-trans-opt.webm
```

## 4. Update Implementation

We need to update both the default values in the component and the explicit references in the projects data.

### Update Component Defaults
1.  Search `src/` for the current filenames (`trans-opt.webm`) to find the project cover component's
    fallback `videoSrc` and `videoReverseSrc` values.
2.  Replace the old filenames with the newly generated filenames.

### Update Projects Data
1.  Read `src/lib/content/projects.json` (the file the `/admin` editor writes).
2.  Replace all occurrences of the old video filenames in `videoSrc` and `videoReverseSrc` with the new filenames:
    *   `/videos/0001-[END_FRAME]-trans-opt.webm`
    *   `/videos/0001-[END_FRAME]-r-trans-opt.webm`
3.  Update the same filenames in `mirroredMediaPaths` in `src/lib/media.ts`, or the build's media check
    will look for the old files on the media bucket.

## 5. Remove Old Files

Clean up the directory by removing the old WebM files that are no longer in use.

1.  List files in `public/videos`.
2.  Identify files matching the pattern `*-trans-opt.webm`, `*-r-trans-opt.webm`, or standard names like `cover-forward.webm`, `cover-reverse.webm`.
3.  Delete any video files that do **not** match the new filenames we just created.

## 6. Update Experimental Assets

The experimental project cover uses duplicate video files located in `public/assets/experimental`. We need to update these as well to ensure consistency.

1.  Copy the newly generated forward video to `public/assets/experimental/forward.webm`.
2.  Copy the newly generated reverse video to `public/assets/experimental/reverse.webm`.

```powershell
Copy-Item "public/videos/0001-[END_FRAME]-trans-opt.webm" "public/assets/experimental/forward.webm" -Force
Copy-Item "public/videos/0001-[END_FRAME]-r-trans-opt.webm" "public/assets/experimental/reverse.webm" -Force
```
