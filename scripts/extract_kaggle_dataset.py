#!/usr/bin/env python3
"""
SignBridge AI — Kaggle ISL Dataset Extractor & Ingestion Helper
Dataset: soumyakushwaha/indian-sign-language-dataset
Script: scripts/extract_kaggle_dataset.py

Usage:
  1. Automated download (requires kaggle API credentials in ~/.kaggle/kaggle.json):
       python scripts/extract_kaggle_dataset.py --download

  2. Extract manually downloaded zip file:
       python scripts/extract_kaggle_dataset.py --zip path/to/archive.zip

  3. Auto-detect zip file in ~/Downloads or ./data:
       python scripts/extract_kaggle_dataset.py
"""

import os
import sys
import zipfile
import shutil
import argparse
from pathlib import Path

DATASET_SLUG = "soumyakushwaha/indian-sign-language-dataset"
TARGET_DIR = Path("data/kaggle_isl")

def search_for_zip() -> Path:
    """Look for downloaded zip in common locations."""
    search_paths = [
        Path("data"),
        Path.cwd(),
        Path.home() / "Downloads"
    ]
    patterns = ["*indian-sign-language*.zip", "*archive*.zip"]
    
    for base in search_paths:
        if not base.exists():
            continue
        for pat in patterns:
            for match in base.glob(pat):
                if match.is_file() and match.stat().st_size > 1024 * 1024: # > 1MB
                    return match
    return None

def extract_zip(zip_path: Path, dest_dir: Path):
    """Extract zip file with progress output."""
    print(f"\n[+] Extracting '{zip_path}' to '{dest_dir}'...")
    dest_dir.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zip_path, 'r') as zip_ref:
        file_list = zip_ref.namelist()
        total_files = len(file_list)
        print(f"    Total items in archive: {total_files}")
        zip_ref.extractall(dest_dir)
    print(f"[✓] Extraction completed successfully!")

def inspect_dataset(dest_dir: Path):
    """Inspect and summarize classes and images in extracted directory."""
    print(f"\n" + "="*60)
    print("DATASET AUDIT & SUMMARY:")
    print("="*60)
    
    image_extensions = {".jpg", ".jpeg", ".png", ".bmp"}
    all_images = [f for f in dest_dir.rglob("*") if f.suffix.lower() in image_extensions]
    
    if not all_images:
        print("[!] No images found in destination folder.")
        return

    # Group by immediate folder name
    class_counts = {}
    for img in all_images:
        class_name = img.parent.name
        class_counts[class_name] = class_counts.get(class_name, 0) + 1
        
    print(f"Total image files found: {len(all_images)}")
    print(f"Total classes / subfolders identified: {len(class_counts)}")
    print("\nClass Distribution:")
    for cls_name in sorted(class_counts.keys()):
        print(f"  - {cls_name:15}: {class_counts[cls_name]:5} images")

    print("\n" + "="*60)
    print("NOTE ON INTEGRATION WITH SIGNBRIDGE AI:")
    print("  * This Kaggle dataset contains static 2D images of ISL fingerspelling / alphabets.")
    print("  * The current SignBridge AI model uses temporal continuous videos for 10 word signs")
    print("    ('namaste', 'good', 'bad', etc.) normalized into 137D landmark vectors.")
    print("  * You can use this dataset to train an ISL alphabet/fingerspelling static model.")
    print("="*60)

def try_kaggle_api(dest_dir: Path) -> bool:
    """Attempt download via kaggle python package or CLI."""
    kaggle_json = Path.home() / ".kaggle" / "kaggle.json"
    env_user = os.environ.get("KAGGLE_USERNAME")
    env_key = os.environ.get("KAGGLE_KEY")
    
    if not kaggle_json.exists() and not (env_user and env_key):
        print("\n[!] Kaggle credentials not found.")
        print(f"    Kaggle API requires an API token at: {kaggle_json}")
        print("    You can create one at: https://www.kaggle.com/settings -> 'Create New Token'")
        return False
        
    print("\n[+] Kaggle credentials detected. Initializing download...")
    try:
        import kaggle
        dest_dir.mkdir(parents=True, exist_ok=True)
        kaggle.api.dataset_download_files(DATASET_SLUG, path=str(dest_dir), unzip=True)
        print("[✓] Dataset downloaded and extracted via Kaggle API.")
        return True
    except ImportError:
        print("[!] 'kaggle' Python module not installed. Run: pip install kaggle")
        return False
    except Exception as e:
        print(f"[!] Error during Kaggle API download: {e}")
        return False

def main():
    parser = argparse.ArgumentParser(description="Extract Kaggle ISL Dataset")
    parser.add_argument("--zip", type=str, help="Path to downloaded zip file")
    parser.add_argument("--download", action="store_true", help="Download via Kaggle API")
    parser.add_argument("--dest", type=str, default="data/kaggle_isl", help="Destination folder")
    args = parser.parse_args()

    dest_dir = Path(args.dest)

    if args.download:
        if try_kaggle_api(dest_dir):
            inspect_dataset(dest_dir)
            return
        else:
            print("\nFalling back to searching for a local zip archive...")

    zip_file = None
    if args.zip:
        zip_file = Path(args.zip)
        if not zip_file.exists():
            print(f"[!] Specified zip file not found: {zip_file}")
            sys.exit(1)
    else:
        zip_file = search_for_zip()

    if zip_file:
        print(f"[+] Found zip archive: {zip_file}")
        extract_zip(zip_file, dest_dir)
        inspect_dataset(dest_dir)
    else:
        print("\n" + "="*60)
        print("INSTRUCTIONS TO EXTRACT THE DATASET:")
        print("="*60)
        print(f"Dataset URL: https://www.kaggle.com/datasets/{DATASET_SLUG}")
        print("\nOption 1: Download from browser (Quickest)")
        print("  1. Open the URL above and click the 'Download' button.")
        print("  2. Place the downloaded 'archive.zip' in the 'data/' folder or leave in Downloads.")
        print("  3. Run: python scripts/extract_kaggle_dataset.py")
        print("\nOption 2: Using Kaggle API")
        print("  1. Download your kaggle.json from https://www.kaggle.com/settings")
        print(f"  2. Place it in: {Path.home() / '.kaggle' / 'kaggle.json'}")
        print("  3. Run: pip install kaggle")
        print("  4. Run: python scripts/extract_kaggle_dataset.py --download")
        print("="*60)

if __name__ == "__main__":
    main()
