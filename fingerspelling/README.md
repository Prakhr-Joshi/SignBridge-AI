# Fingerspelling Experiment Dataset

## Metadata
- **Source**: Kaggle "Indian Sign Language Dataset" (soumyakushwaha) — `https://www.kaggle.com/datasets/soumyakushwaha/indian-sign-language-dataset`
- **License**: UNVERIFIED
- **Labels**: Unverified against ISLRTC (Indian Sign Language Research and Training Centre)

## Scope & Isolation
- This folder is an isolated, optional fingerspelling experiment.
- It is NOT part of the SignBridge AI 10-sign canonical vocabulary (`src/config/isl-vocabulary.ts`).
- It is NOT included in `training/data/` or any production training pipeline.
- It is ignored and isolated from `scripts/dataset_status.py`, `scripts/train_classifier.py`, and `scripts/calibrate_knn.py`.
