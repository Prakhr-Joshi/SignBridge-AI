import os
import json
import urllib.request

os.makedirs("data/include_metadata", exist_ok=True)

# 1. Fetch label maps from AI4Bharat repo
maps = {}
for map_name in ["label_map_include50.json", "label_map_include.json"]:
    url = f"https://raw.githubusercontent.com/AI4Bharat/INCLUDE/master/label_maps/{map_name}"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            maps[map_name] = data
            print(f"=== {map_name} ({len(data)} classes) ===")
            keys = list(data.keys())
            print("Sample classes (first 25):", keys[:25])
            with open(f"data/include_metadata/{map_name}", "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)
    except Exception as e:
        print(f"Error fetching {map_name}: {e}")

# 2. Check overlap with SignBridge AI 10 active vocabulary items
signbridge_vocab = [
    "namaste", "good", "bad", "stop", "eat", "water", 
    "help", "book", "time", "thank_you"
]

print("\n=== Vocabulary Overlap Check ===")
for map_name, data in maps.items():
    print(f"\nChecking against {map_name}:")
    classes_lower = {k.lower(): k for k in data.keys()}
    for word in signbridge_vocab:
        # Check direct or partial matches
        matched = []
        for c_lower, c_orig in classes_lower.items():
            if word == c_lower or word in c_lower or c_lower in word:
                matched.append(c_orig)
        print(f"  {word:12s} -> {matched if matched else 'NO MATCH'}")

# 3. Check Zenodo Record API
zenodo_url = "https://zenodo.org/api/records/4010759"
print(f"\n=== Checking Zenodo API: {zenodo_url} ===")
try:
    req = urllib.request.Request(zenodo_url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req) as resp:
        record = json.loads(resp.read().decode("utf-8"))
        print("Zenodo Record Title:", record.get("metadata", {}).get("title"))
        print("Zenodo Files count:", len(record.get("files", [])))
        for f in record.get("files", [])[:10]:
            print(f"  File: {f.get('key')} | Size: {f.get('size')} bytes | URL: {f.get('links', {}).get('self')}")
except Exception as e:
    print(f"Zenodo request error: {e}")
