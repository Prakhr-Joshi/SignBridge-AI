import json
import urllib.request

with open("data/include_metadata/label_map_include.json", "r", encoding="utf-8") as f:
    full_labels = json.load(f)

print(f"Total full labels: {len(full_labels)}")
classes = sorted(list(full_labels.keys()))

# Search for any words related to our vocabulary
keywords = [
    "namaste", "hello", "greet", "good", "bad", "stop", "halt",
    "eat", "food", "drink", "water", "help", "assist", "book",
    "time", "clock", "thank", "welcome", "please", "yes", "no"
]

print("\n--- Search for related keywords in INCLUDE 263 labels ---")
for kw in keywords:
    matches = [c for c in classes if kw in c.lower()]
    print(f"Keyword '{kw}': {matches}")

# Let's inspect Hugging Face API for ai4bharat/INCLUDE
print("\n--- Checking Hugging Face Dataset API ---")
hf_url = "https://huggingface.co/api/datasets/ai4bharat/INCLUDE"
req = urllib.request.Request(hf_url, headers={"User-Agent": "Mozilla/5.0"})
try:
    with urllib.request.urlopen(req) as resp:
        hf_data = json.loads(resp.read().decode("utf-8"))
        print("HF Dataset ID:", hf_data.get("id"))
        print("HF Tags:", hf_data.get("tags", []))
        print("HF Siblings (files in repo):")
        for s in hf_data.get("siblings", []):
            print(" ", s.get("rfilename"))
except Exception as e:
    print(f"HF API error: {e}")
