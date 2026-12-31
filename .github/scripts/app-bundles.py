#!/usr/bin/env python3
"""Check that an Expo export holds the iPhone and Android apps' real bundles.

Reads the folder `expo export` wrote and fails unless both platforms are there
as Hermes bytecode, with every picture and sound they list. Writes the sizes,
or what is wrong, to $GITHUB_STEP_SUMMARY and stdout.
"""

import json
import os
import sys

APPS = (("ios", "iPhone and iPad"), ("android", "Android"))
HERMES_MAGIC = bytes.fromhex("c61fbc03c103191f")


def read_index(folder):
    try:
        with open(os.path.join(folder, "metadata.json"), encoding="utf-8") as handle:
            index = json.load(handle)["fileMetadata"]
        if not isinstance(index, dict):
            raise TypeError("fileMetadata does not list the apps by platform")
        return index, None
    except (OSError, ValueError, KeyError, TypeError) as error:
        return {}, f"The export's metadata.json could not be read: {error!r}"


def problems_with(folder, app):
    if not app:
        return ["not exported"]
    try:
        bundle = os.path.join(folder, app["bundle"])
        assets = [os.path.join(folder, asset["path"]) for asset in app["assets"]]
    except (KeyError, TypeError) as error:
        return [f"its entry in metadata.json could not be read: {error!r}"]
    found = []
    if not os.path.isfile(bundle):
        found.append("its bundle is missing")
    else:
        with open(bundle, "rb") as handle:
            if handle.read(len(HERMES_MAGIC)) != HERMES_MAGIC:
                found.append("its bundle is not Hermes bytecode, which is what the app runs")
    missing = [asset for asset in assets if not os.path.isfile(asset)]
    if not assets:
        found.append("no pictures or sounds came with it")
    elif missing:
        found.append(f"{len(missing)} of its {len(assets)} pictures and sounds are missing")
    return found


def main():
    folder = sys.argv[1]
    index, unreadable = read_index(folder)
    problems = [unreadable] if unreadable else [
        f"{name}: {problem}" for key, name in APPS for problem in problems_with(folder, index.get(key))
    ]

    lines = ["### App bundles", ""]
    if problems:
        lines += [f"- {problem}" for problem in problems]
    else:
        lines += ["| App | Bundle | Pictures and sounds |", "|---|---|---|"]
        for key, name in APPS:
            size = os.path.getsize(os.path.join(folder, index[key]["bundle"])) / 1_000_000
            lines.append(f"| {name} | {size:.1f} MB | {len(index[key]['assets'])} |")

    text = "\n".join(lines) + "\n"
    print(text)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as handle:
            handle.write(text)
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
