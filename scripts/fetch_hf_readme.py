import urllib.request

url = "https://huggingface.co/datasets/ai4bharat/INCLUDE/raw/main/README.md"
req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
with urllib.request.urlopen(req) as resp:
    content = resp.read().decode("utf-8")
    print(content)
    with open("data/include_metadata/HF_README.md", "w", encoding="utf-8") as f:
        f.write(content)
