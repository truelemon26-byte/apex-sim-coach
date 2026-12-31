#!/usr/bin/env python3
"""Rewrite Unix paths in an NSIS script to Wine Z: paths.

NSIS switches such as /oname= must stay unchanged.
"""
import re
import sys

src = sys.stdin.read()

def wine_path(path: str) -> str:
    return "Z:" + path.replace("/", "\\")

def quoted(match: re.Match[str]) -> str:
    path = match.group(1)
    if path.startswith("/") and path.count("/") >= 2 and not path.startswith("/oname"):
        return '"' + wine_path(path) + '"'
    return match.group(0)

src = re.sub(r'"([^"]+)"', quoted, src)
src = re.sub(
    r'(?<![\w$])(/[A-Za-z0-9._+-]+(?:/[A-Za-z0-9._${}+-]+)+)',
    lambda m: wine_path(m.group(1)),
    src,
)
sys.stdout.write(src)
