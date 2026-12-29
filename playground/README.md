# Reflow Trace playground

[Try the hosted playground](https://reflow-trace.butteryjoust257.chatgpt.site/). For a local build with the current library, run the following from the repository root.

```sh
npm ci
npm run build
cp dist/index.js playground/engine.js
python3 -m http.server 3000 --bind 127.0.0.1 --directory playground
```

Open http://127.0.0.1:3000. The hosted build uses the v0.1.0 package. The example runs in a same-origin iframe. The outer page resizes that frame and the inner adapter runs the measurement function in its own document. The preview scale changes how the frame is displayed, not its internal CSS width. No external page, login or telemetry service is involved.

Check the 360-pixel card at 320 and 375. Try the long title and the deliberately truncated label. Apply each fix and undo it. This is an educational illustration of the browser measurement function. Exercise actual Playwright navigation, zoom and assistive technology in your own application.
