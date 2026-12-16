# RallyScope

[Open the synchronized replay](https://neel-j.github.io/tennis-replay/)

A three-dimensional replay of the [25-shot Sinner–Alcaraz point in Miami](https://www.atptour.com/en/news/sinner-alcaraz-miami-2023-point-of-year-candidate). The video starts with Sinner's serve already in flight and ends just before the broadcast cuts to a close-up. Sound effects are synthesized because the screen capture had no audio track. Footage and broadcast graphics belong to their respective owners.

## Use

Drag to orbit, right-drag to pan, and scroll or pinch to zoom. Press Space to pause, the arrow keys to move between shots, and comma or period to step one frame. Keys 1–4 select the four cameras. R resets the view. The video crosshair shows where the reconstructed ball projects onto the source frame. Turn off Video to enlarge the 3D court.

## Reconstruction and limits

The 648 × 864 H.264 clip is a cropped, transcoded excerpt of the supplied recording. The video clock drives the player poses, current shot, ball position and sound cues. The fitted path retains the clip's speed changes. Playback speed controls do not reveal real-world ball speed.

The moving centre service line establishes horizontal registration. Court intersections and standard dimensions constrain a perspective projection. Ball candidates from motion and colour were matched to manually identified changes of direction. Each flight was fitted between contacts and bounces using a curved trajectory with net clearance, time adjustment and image-space residuals. Player paths use shirt and shoe detections with smoothing, contact reach constraints and interpolation during occlusions. The articulated figures, strides, racket poses and dive are procedural. The rendered ball is enlarged for legibility.

A single image point determines a viewing ray. The court plane constrains a bounce, but depth and height during flight cannot be independently measured from this recording. Contact depths, occluded motion and joint poses depend on assumptions. This is a reconstruction, unsuitable for officiating or exact biomechanical measurement.

- `src/track.json` contains the contact and bounce frame indices and one row per frame at 60 fps. Row values are ball X/Y/Z, Sinner X/Z, Alcaraz X/Z in millimetres. The net centre is the origin. X points right, Y up and Z toward Sinner.
- `src/center.json` holds the horizontal reference in pixels per frame. The projection is implemented in `src/rally.ts`.
- `tests/observations.csv` contains 1,304 selected image points, including manual annotations near the opening graphics, relative to the centre stripe horizontally and the image top vertically. Reprojection error on these in-fit samples is 3.6 pixels at the median and 9.8 pixels at the 95th percentile. These are fitting diagnostics, not independent measurements of 3D accuracy. Frames with missing or rejected detections are excluded.

## Development

Use Node.js 24. Run `npm ci`, then `npm run dev`. Run `npm test` for trajectory and projection checks and `npm run build` for a production build. Pushes to main test and publish dist to GitHub Pages.

Three.js WebGPURenderer uses WebGPU when available and falls back to WebGL 2. The playing surface uses Three Shading Language for its lighting and reflections. The application uses TypeScript, Vite and the Web Audio API. Fonts are served locally.
