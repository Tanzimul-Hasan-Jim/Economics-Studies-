# Manual mobile browser acceptance checks

Automated browser runs use desktop Chromium, Firefox, and WebKit engines with emulated viewports. They do not prove behavior on physical iOS or Android devices. Please use the isolated QA course `QA SSC Economics` at `/courses/qa-course-ssc` when testing a real device.

## iOS Safari and Android Chrome

- Open `/courses/qa-course-ssc`; confirm the demo heading is above the video card, the thumbnail retains its landscape ratio, and exactly one centered triangular play control is visible.
- Tap the play control and wait for the video to begin. Confirm picture and sound, then pause and resume using YouTube’s controls.
- Seek forward and backward; confirm audio remains in sync.
- Enter fullscreen, rotate the device once if practical, exit fullscreen, and confirm the page layout returns without horizontal scrolling.
- Navigate away and reopen the same course; tap play again.
- Repeat on a mobile connection if available and note any YouTube consent, network, or autoplay prompts.
- For error behavior, temporarily use a restricted network or an invalid test-only video URL in the local QA database; confirm the browser/provider’s error is understandable and the rest of the course page remains usable. Do not change the production course record.

Record device model, OS version, browser version, network type, and the observed result for each step. No physical iOS or Android device is connected to this QA environment, so these checks remain pending.
