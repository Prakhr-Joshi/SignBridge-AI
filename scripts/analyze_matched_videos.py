import pyarrow.parquet as pq
import re
import json

train_table = pq.read_table("data/include_metadata/train.parquet")
val_table = pq.read_table("data/include_metadata/val.parquet")
test_table = pq.read_table("data/include_metadata/test.parquet")

def clean(l):
    return re.sub(r"^\d+\.\s*", "", l).strip()

target_classes = {
    "94. good": "good",
    "95. bad": "bad",
    "37. Book": "book",
    "86. Time": "time",
    "55. Thank you": "thank_you"
}

def analyze_table(table, split_name):
    d = table.to_pydict()
    matched_rows = []
    for i in range(len(table)):
        lbl = d["label"][i]
        if lbl in target_classes:
            matched_rows.append({
                "split": split_name,
                "target_class": target_classes[lbl],
                "raw_label": lbl,
                "parent_label": d["parent_label"][i],
                "video_path": d["video_path"][i],
                "include_50": d["include_50"][i]
            })
    return matched_rows

rows = (
    analyze_table(train_table, "train") +
    analyze_table(val_table, "val") +
    analyze_table(test_table, "test")
)

print(f"Total matching videos found: {len(rows)}")

# Breakdown by class and split
breakdown = {}
for r in rows:
    tc = r["target_class"]
    sp = r["split"]
    if tc not in breakdown:
        breakdown[tc] = {"train": 0, "val": 0, "test": 0, "total": 0, "parents": set(), "include_50": set(), "sample_paths": []}
    breakdown[tc][sp] += 1
    breakdown[tc]["total"] += 1
    breakdown[tc]["parents"].add(r["parent_label"])
    breakdown[tc]["include_50"].add(r["include_50"])
    if len(breakdown[tc]["sample_paths"]) < 3:
        breakdown[tc]["sample_paths"].append(r["video_path"])

for tc, info in breakdown.items():
    print(f"\nSign: {tc:10s} (Total: {info['total']}) | Train: {info['train']}, Val: {info['val']}, Test: {info['test']}")
    print(f"  Parent labels: {info['parents']}")
    print(f"  include_50: {info['include_50']}")
    print("  Sample video paths:")
    for p in info["sample_paths"]:
        print("   ", p)

# Save matched records to JSON
with open("data/include_metadata/matched_5_classes_metadata.json", "w", encoding="utf-8") as f:
    json.dump([{**r, "include_50": bool(r["include_50"])} for r in rows], f, indent=2)
