import glob

files = ["include_train.txt", "include_val.txt", "include_test.txt"]

matched_classes = {
    "94. good": "good",
    "95. bad": "bad",
    "37. Book": "book",
    "86. Time": "time",
    "55. Thank you": "thank_you"
}

all_entries = []
for f in files:
    split = f.replace("include_", "").replace(".txt", "")
    lines = open(f"data/include_metadata/{f}").read().splitlines()
    for l in lines:
        for c_prefix, c_name in matched_classes.items():
            if c_prefix in l or f"/{c_name}/" in l:
                all_entries.append((split, c_name, l))

print(f"Total matching video paths found in official splits: {len(all_entries)}")
from collections import Counter
counts = Counter((e[0], e[1]) for e in all_entries)
for (split, c_name), cnt in sorted(counts.items()):
    print(f"Split: {split:6s} | Class: {c_name:10s} | Count: {cnt}")

sample_entries = {}
for e in all_entries:
    if e[1] not in sample_entries:
        sample_entries[e[1]] = []
    if len(sample_entries[e[1]]) < 3:
        sample_entries[e[1]].append(f"[{e[0]}] {e[2]}")

print("\nSample paths:")
for c_name, samples in sample_entries.items():
    print(f"Class {c_name}:")
    for s in samples:
        print("  ", s)
