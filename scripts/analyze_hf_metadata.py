import pyarrow.parquet as pq
import json
import os

train_table = pq.read_table("data/include_metadata/train.parquet")
val_table = pq.read_table("data/include_metadata/val.parquet")
test_table = pq.read_table("data/include_metadata/test.parquet")

print("=== SPLIT ROW COUNTS ===")
print("Train rows:", len(train_table))
print("Val rows:", len(val_table))
print("Test rows:", len(test_table))
print("Total rows:", len(train_table) + len(val_table) + len(test_table))

print("\nSchema:")
print(train_table.schema)

# Convert to dictionaries / lists of dicts
def to_records(table, split_name):
    df_dict = table.to_pydict()
    records = []
    num_rows = len(table)
    for i in range(num_rows):
        records.append({
            "split": split_name,
            "parent_label": df_dict["parent_label"][i],
            "label": df_dict["label"][i],
            "video_path": df_dict["video_path"][i],
            "include_50": df_dict["include_50"][i],
        })
    return records

all_records = (
    to_records(train_table, "train") +
    to_records(val_table, "val") +
    to_records(test_table, "test")
)

# Inspect unique labels and parent_labels
unique_labels = sorted(list(set(r["label"] for r in all_records)))
unique_parents = sorted(list(set(r["parent_label"] for r in all_records)))
print(f"\nTotal unique labels across splits: {len(unique_labels)}")
print(f"Total unique parent categories: {len(unique_parents)}")
print("Categories:", unique_parents)

# Overlap with SignBridge vocabulary
signbridge_vocab = [
    "namaste", "good", "bad", "stop", "eat", "water", 
    "help", "book", "time", "thank_you"
]

print("\n=== VOCABULARY OVERLAP WITH SIGNBRIDGE ===")
for v in signbridge_vocab:
    matching = [l for l in unique_labels if v == l.lower() or (v in l.lower() and len(l) <= len(v) + 3)]
    # also check exact matches ignoring underscores/spaces
    v_clean = v.replace("_", "")
    matching_clean = [l for l in unique_labels if v_clean == l.lower().replace("_", "").replace(" ", "")]
    all_matches = sorted(list(set(matching + matching_clean)))
    
    # count occurrences across splits
    counts = {"train": 0, "val": 0, "test": 0}
    sample_paths = []
    parent_cat = None
    for r in all_records:
        if r["label"] in all_matches:
            counts[r["split"]] += 1
            parent_cat = r["parent_label"]
            if len(sample_paths) < 3:
                sample_paths.append(r["video_path"])
    total_cnt = sum(counts.values())
    print(f"Word: {v:12s} | Matches in INCLUDE: {all_matches} | Parent: {parent_cat} | Train: {counts['train']}, Val: {counts['val']}, Test: {counts['test']} (Total: {total_cnt})")
    if sample_paths:
        print(f"     Sample video_path: {sample_paths[0]}")

# Export full metadata summary to JSON
summary = {
    "total_videos": len(all_records),
    "unique_labels": len(unique_labels),
    "unique_parents": len(unique_parents),
    "parent_categories": unique_parents,
    "labels": unique_labels,
    "records_sample": all_records[:5]
}
with open("data/include_metadata/dataset_summary.json", "w", encoding="utf-8") as f:
    json.dump(summary, f, indent=2)

print("\nSaved summary to data/include_metadata/dataset_summary.json")
