"""Fetch real movie posters (Wikipedia page images) into assets/img/."""
import json
import os
import time
import urllib.parse
import urllib.request

FILMS = [
    ("dune-2", "Dune:_Part_Two"),
    ("spiderverse", "Spider-Man:_Across_the_Spider-Verse"),
    ("interstellar", "Interstellar_(film)"),
    ("parasite", "Parasite_(2019_film)"),
    ("lion-king", "The_Lion_King"),
    ("eeaao", "Everything_Everywhere_All_at_Once"),
    ("black-panther", "Black_Panther_(film)"),
    ("lalaland", "La_La_Land"),
    ("get-out", "Get_Out"),
    ("budapest", "The_Grand_Budapest_Hotel"),
]

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "img")
os.makedirs(OUT, exist_ok=True)
UA = {
    "User-Agent": "SeatWiseCampus/1.0 (student project; poster lookup)",
    "Accept": "application/json",
}


def get(url, raw=False):
    request = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(request, timeout=45) as response:
        return response.read() if raw else json.load(response)


def main():
    for slug, page in FILMS:
        try:
            data = get("https://en.wikipedia.org/api/rest_v1/page/summary/" + page)
            image = data.get("originalimage") or data.get("thumbnail") or {}
            src = image.get("source")
            if not src:
                print(f"{slug} | NO IMAGE | {page}")
                time.sleep(1.5)
                continue

            ext = os.path.splitext(urllib.parse.urlparse(src).path)[1].lower()
            if ext not in (".jpg", ".jpeg", ".png", ".webp"):
                ext = ".jpg"
            name = slug + ext
            payload = get(src, raw=True)
            with open(os.path.join(OUT, name), "wb") as handle:
                handle.write(payload)
            print(f"{slug} | {name} | {len(payload)} bytes | {image.get('width')}x{image.get('height')}")
        except Exception as error:  # noqa: BLE001
            print(f"{slug} | ERROR | {str(error)[:100]}")
        time.sleep(1.5)


if __name__ == "__main__":
    main()
