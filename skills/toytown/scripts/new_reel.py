r"""Start a reel from the example: new_reel.py <studio_dir> <slug>   (lowercase letters, digits, dashes)

Creates <studio_dir>/reels/<slug>/ with story.json, sfx.json, scene/, public/ and vo/. Never overwrites a reel."""
import os
import re
import shutil
import sys

EXAMPLE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "reel")


def main():
    if len(sys.argv) != 3 or not re.fullmatch(r"[a-z0-9][a-z0-9-]*", sys.argv[2]):
        sys.exit(__doc__)
    studio, slug = os.path.abspath(sys.argv[1]), sys.argv[2]
    if not os.path.exists(os.path.join(studio, "render.mjs")):
        sys.exit(f"{studio} is not a studio yet: run setup_studio.py first")
    d = os.path.join(studio, "reels", slug)
    if os.path.exists(d):
        sys.exit(f"already exists, pick another name: {d}")
    shutil.copytree(EXAMPLE, d)
    os.makedirs(os.path.join(d, "vo", "raw"))
    print(f"{d}\nIt still holds the example story: rewrite story.json, sfx.json, scene/config.ts and the shots in scene/stage.ts.")


if __name__ == "__main__":
    main()
