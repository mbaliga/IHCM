# Third-party code and models

## Face and voice models

Not in this repository. `npm run models` fetches them, checks each hash, and puts them in `web/models/`.
Builds that include them carry these terms with them.

| Model | Use | Source | Licence, as recorded |
|---|---|---|---|
| `face_landmarker.task` | Finds the face, its landmarks and expressions | Google MediaPipe model store | Apache-2.0 on the model cards of its three parts. Google publishes no single licence line for the bundle |
| `face_recognition_model` | The 128-number face template (dlib's ResNet, converted for face-api) | npm `@vladmandic/face-api` 1.7.15 | dlib's author released the weights to the public domain. Trained on about 3 million faces, including sets collected from the web |
| `voice-model.bin` | The 256-number voice template (Resemblyzer's GE2E encoder) | PyPI `Resemblyzer` 0.1.4 | Apache-2.0 (the package). Trained on public speech sets, by the author's account |

## Code

| What | Where | Licence |
|---|---|---|
| security-kit and its native plugin | `web/vendor/security-kit/`, `native/` | Apache-2.0 |
| dlib's five-point face template | `web/vendor/security-kit/align.js` | BSL-1.0 |
| `@mediapipe/tasks-vision` 0.10.35 | fetched with the models | Apache-2.0 |
| `@vladmandic/face-api` 1.7.15, which bundles TensorFlow.js | fetched with the models | MIT (TensorFlow.js: Apache-2.0) |
| `androidx.biometric` 1.1.0 | Android build | Apache-2.0 |
| Hyle and the fonts | `web/vendor/hyle/`, `web/fonts/` | their own licence files there |
