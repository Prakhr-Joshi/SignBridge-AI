# AI & Vision Service Architecture

This directory serves as the isolated boundary for AI model integration in SignBridge AI.

## Philosophy
1. **Zero Fake AI**: We never mock random predictions or hardcode pretend detections to look like real AI.
2. **Modular Decoupling**: UI components depend only on the contracts defined in `types.ts`, not on specific model implementations.
3. **Local & Free**: All planned models (MediaPipe Vision, TF.js or ONNX) run locally on the client's device using WebAssembly or WebGL, ensuring zero hosting costs and full user privacy.

## Upcoming Milestones
- **Milestone 2**: Landmark detection using MediaPipe Hands / Pose (`mediapipe-service.ts`).
- **Milestone 3**: ISL Gesture Classifier (`isl-classifier.ts`).
