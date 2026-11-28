import urllib.request
import json

url = "https://api.github.com/repos/AI4Bharat/INCLUDE/contents"
req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
try:
    with urllib.request.urlopen(req) as resp:
        items = json.load(resp)
        print("AI4Bharat/INCLUDE repository root contents:")
        for it in items:
            print(f"  {it.get('name')} ({it.get('type')}) - {it.get('path')}")
except Exception as e:
    print(f"GitHub API error: {e}")
