import zipfile

with zipfile.ZipFile("data/include_metadata/include50_augs_lstm.pth", "r") as z:
    names = z.namelist()
    print(f"Total entries in .pth archive: {len(names)}")
    for n in names[:30]:
        print(" ", n)
