#!/usr/bin/env python3
"""Rewrite quoted Unix paths in an NSIS script to Wine Z: paths.

NSIS switches such as /oname= must stay unchanged.
"""
import re
import sys

src = sys.stdin.read()

def repl(match: re.Match[str]) -> str:
    path = match.group(1)
    if path.startswith("/") and path.count("/") >= 2 and not path.startswith("/oname"):
        return '"Z:' + path.replace("/", "\\") + '"'
    return match.group(0)

sys.stdout.write(re.sub(r'"([^"]+)"', repl, src))
