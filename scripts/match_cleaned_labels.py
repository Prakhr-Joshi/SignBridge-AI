import json
import re

with open("data/include_metadata/dataset_summary.json", "r", encoding="utf-8") as f:
    s = json.load(f)

labels = s["labels"]
print(f"Total labels: {len(labels)}")

# Clean label by removing leading numbers and dots
def clean(l):
    return re.sub(r"^\d+\.\s*", "", l).strip()

cleaned_map = {l: clean(l) for l in labels}

signbridge_vocab = [
    "namaste", "good", "bad", "stop", "eat", "water", 
    "help", "book", "time", "thank_you"
]

print("\n=== Match against cleaned labels ===")
for v in signbridge_vocab:
    v_norm = v.lower().replace("_", "").replace(" ", "")
    matches = []
    for orig, c in cleaned_map.items():
        c_norm = c.lower().replace("_", "").replace(" ", "")
        if v_norm == c_norm or (v_norm in c_norm and len(c_norm) <= len(v_norm) + 4):
            matches.append((orig, c))
    print(f"{v:12s} -> {matches}")

# Let's also check all cleaned labels containing common words
print("\n=== Search for action/common words in cleaned labels ===")
query_words = ["good", "bad", "book", "time", "thank", "eat", "food", "water", "drink", "help", "stop", "hello", "greet"]
for q in query_words:
    m = [c for c in cleaned_map.values() if q in c.lower()]
    print(f"Query '{q}': {m}")
