import json
import re

with open("data/include_metadata/dataset_summary.json", "r", encoding="utf-8") as f:
    s = json.load(f)

labels = s["labels"]
cleaned = sorted(list(set(re.sub(r"^\d+\.\s*", "", l).strip() for l in labels)))
print(f"Total cleaned distinct labels: {len(cleaned)}")

with open("data/include_metadata/all_263_include_labels.txt", "w", encoding="utf-8") as f:
    for c in cleaned:
        f.write(c + "\n")

print("Saved to data/include_metadata/all_263_include_labels.txt")
