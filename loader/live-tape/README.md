# Nine loader: Live tape

A tiny live chart. Every 0.6s it shifts one candle to the left, prints the next candle out of the price line, then holds still. It loops every 3.0s with no visible seam, and a 0.5s intro builds the chart when the loader first appears.

Preview: the Loading tab of the Nine motion artifact.

## Files

| File | What it is |
| --- | --- |
| `nine-loader.js` | The source of truth (timing, geometry, price series) and a ready-made web component, `<nine-loader>`. No dependencies. |
| `nine-loader.on-dark.json` | Lottie, white ink, for dark screens. |
| `nine-loader.on-light.json` | Lottie, near-black ink (`#0B0E11`), for light screens. |
| `nine-loader-camera.on-dark.json` | Zoom-out variant, white ink. |
| `nine-loader-camera.on-light.json` | Zoom-out variant, near-black ink. |
| `build-lottie.mjs` | Rebuilds all four Lottie files from `nine-loader.js`. |

The standard Lottie files are about 14 KB each, 48 x 48, 60fps, 210 frames. The zoom-out files are about 15 KB and 276 frames. They use only paths, fills, group position, scale and opacity, and one mask: no skew, effects or expressions. So lottie-web, lottie-ios, lottie-android and lottie-react-native all draw them the same way.

## How it should play

1. Play frames **0 to 30 once**. This is the intro (marker `intro`).
2. Then loop frames **30 to 210** forever (marker `loop`).
3. If you skip the intro, just loop 30 to 210.

## Zoom-out variant

The same tape with a camera, for big moments such as app launch and full-screen waits. The intro starts pulled back and pushes in as the chart forms. After the dip prints, the camera pulls back to show the run-up, holds, then punches back in for the next rally. One camera move per loop, 4.1s in total.

- **Size:** 48px and up. Below that the pulled-back candles are too small to read, so use the standard loader.
- **Lottie:** use `nine-loader-camera.on-dark.json` or `nine-loader-camera.on-light.json`. Play frames 0 to 30 once, then loop **30 to 276** (same markers, `intro` and `loop`). In the code samples below, swap the file name and use 276 wherever you see 210.
- **Web:** add the `camera` attribute: `<nine-loader camera style="width:64px;height:64px"></nine-loader>`.

## Rules for using it

- **Size:** 20px and up, always square. Below 20px use concept B (Print).
- **Colour:** one colour only. Use the dark-UI file on dark screens and the light-UI file on light screens. On the web, the component takes its colour from CSS `color`.
- **When to show it:** only once a wait passes 300ms, so fast loads never flash a loader. When the content is ready, fade the loader out over 150ms.
- **Reduced motion:** if the person has turned on Reduce Motion, show frame 30 as a still image. A slow fade between full and 45% opacity is fine; movement is not.
- **Accessibility:** give it the label "Loading" (or something more specific, like "Loading prices").

## Web

1. Copy `nine-loader.js` into your project, for example into `public/`.
2. Load it once, anywhere in the page:

   ```html
   <script type="module" src="/nine-loader.js"></script>
   ```

3. Put the loader where you need it. Set its size and colour with CSS:

   ```html
   <nine-loader style="width:32px;height:32px;color:#fff"></nine-loader>
   ```

4. Optional attributes:
   - `label="Loading prices"` sets the name screen readers announce (default "Loading").
   - `no-intro` starts straight in the loop.

The component already handles reduced motion and pauses itself while it is offscreen.

If your web app already uses lottie-web, you can play the Lottie file instead:

```js
const anim = lottie.loadAnimation({
  container: document.getElementById("loader"),
  renderer: "svg",
  loop: true,
  autoplay: false,
  path: "/nine-loader.on-dark.json",
});
anim.addEventListener("DOMLoaded", () => anim.playSegments([[0, 30], [30, 210]], true));
```

## iOS (lottie-ios 4)

1. Add the Lottie package to the app: in Xcode, File, Add Package Dependencies, then `https://github.com/airbnb/lottie-spm`.
2. Drag `nine-loader.on-dark.json` into the Xcode project and tick your app target.
3. Show it:

   ```swift
   import Lottie

   let loader = LottieAnimationView(name: "nine-loader.on-dark")
   loader.frame = CGRect(x: 0, y: 0, width: 32, height: 32)
   loader.contentMode = .scaleAspectFit
   loader.accessibilityLabel = "Loading"
   view.addSubview(loader)

   if UIAccessibility.isReduceMotionEnabled {
     loader.currentFrame = 30   // still chart
   } else {
     loader.play(fromFrame: 0, toFrame: 30, loopMode: .playOnce) { finished in
       guard finished else { return }
       loader.play(fromFrame: 30, toFrame: 210, loopMode: .loop)
     }
   }
   ```

## Android (lottie-android)

1. Add the library to `app/build.gradle`: `implementation "com.airbnb.android:lottie:6.6.0"` (or newer).
2. Copy the file into `app/src/main/res/raw/` and rename it `nine_loader_on_dark.json`. Android resource names cannot contain dots or dashes.
3. Add the view to your layout:

   ```xml
   <com.airbnb.lottie.LottieAnimationView
       android:id="@+id/loader"
       android:layout_width="32dp"
       android:layout_height="32dp"
       android:contentDescription="Loading"
       app:lottie_rawRes="@raw/nine_loader_on_dark" />
   ```

4. Play the intro, then the loop:

   ```kotlin
   val loader = findViewById<LottieAnimationView>(R.id.loader)
   val reduceMotion = Settings.Global.getFloat(contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f

   if (reduceMotion) {
       loader.frame = 30   // still chart
   } else {
       loader.setMinAndMaxFrame(0, 30)
       loader.repeatCount = 0
       loader.addAnimatorListener(object : AnimatorListenerAdapter() {
           override fun onAnimationEnd(animation: Animator) {
               loader.removeAllAnimatorListeners()
               loader.setMinAndMaxFrame(30, 210)
               loader.repeatCount = LottieDrawable.INFINITE
               loader.playAnimation()
           }
       })
       loader.playAnimation()
   }
   ```

## React Native (lottie-react-native 6)

1. Install: `npm install lottie-react-native`, then `cd ios && pod install`.
2. Copy `nine-loader.on-dark.json` next to the component.
3. Use it:

   ```tsx
   import { useEffect, useRef } from "react";
   import LottieView from "lottie-react-native";

   export function NineLoader({ size = 32 }) {
     const ref = useRef<LottieView>(null);
     useEffect(() => { ref.current?.play(0, 30); }, []);   // intro
     return (
       <LottieView
         ref={ref}
         source={require("./nine-loader.on-dark.json")}
         style={{ width: size, height: size }}
         autoPlay={false}
         loop={false}
         onAnimationFinish={cancelled => { if (!cancelled) ref.current?.play(30, 210); }}   // then loop
         accessibilityLabel="Loading"
       />
     );
   }
   ```

   For reduced motion, check `AccessibilityInfo.isReduceMotionEnabled()` and, if it is on, skip `play` and pass `progress={30 / 210}` for a still chart.

## Changing the motion

Every number lives in `SPEC` at the top of `nine-loader.js`: timing in frames at 60fps, sizes in the 48-unit box, and the price series. After changing it:

1. Open a terminal in this folder.
2. Run `node build-lottie.mjs`. It rewrites both JSON files.
3. Keep `delta` summing to 5 times `step` (now 20), or the loop will jump.

The web component reads `SPEC` directly, so it updates on its own.
