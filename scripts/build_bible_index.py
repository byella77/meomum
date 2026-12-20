"""Index the existing external Bible JSON by byte offsets without publishing text.

Usage: python scripts/build_bible_index.py SOURCE_JSON REVISION bible-index.json
The external repository's immutable revision supplies the actual text; this
public index contains only offsets, chapter counts and verse counts.
"""
import argparse
import json
import pathlib
import re


def build(raw, revision):
    if not re.fullmatch(r"[0-9a-f]{40}", revision):
        raise ValueError("Expected a full Git commit SHA")
    text = raw.decode("utf-8")
    decoder = json.JSONDecoder()
    pos = byte_pos = 0

    def advance(end):
        nonlocal pos, byte_pos
        byte_pos += len(text[pos:end].encode("utf-8"))
        pos = end

    def space():
        end = pos
        while end < len(text) and text[end].isspace():
            end += 1
        advance(end)

    space()
    if text[pos] != "[":
        raise ValueError("Expected JSON array")
    advance(pos + 1)
    books = {}
    active = None
    verse = 0
    while True:
        space()
        if text[pos] == "]":
            advance(pos + 1)
            break
        start = byte_pos
        row, end = decoder.raw_decode(text, pos)
        advance(end)
        book, chapter, number = row["book"], row["chapter"], row["verse"]
        if not isinstance(row["content"], str) or not row["content"].strip():
            raise ValueError("Invalid verse content")
        if not isinstance(chapter, int) or not isinstance(number, int) or number < 1:
            raise ValueError("Invalid verse identifier")
        chapters = books.setdefault(book, [])
        if active != (book, chapter):
            if chapter != len(chapters) + 1:
                raise ValueError("Chapter not in order")
            chapters.append([start, byte_pos, 0, number])
            active, verse = (book, chapter), 0
        if number <= verse:
            raise ValueError("Verse numbers not increasing")
        verse = number
        chapter_entry = chapters[-1]
        chapter_entry[1] = byte_pos
        chapter_entry[2] += 1
        chapter_entry[3] = number
        space()
        if text[pos] == ",":
            advance(pos + 1)
        elif text[pos] != "]":
            raise ValueError("Invalid array separator")
    space()
    if byte_pos != len(raw) or len(books) != 66 or sum(map(len, books.values())) != 1189:
        raise ValueError("Unexpected Bible structure")
    return {"revision": revision, "bytes": len(raw), "books": books}


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("source", type=pathlib.Path)
    p.add_argument("revision")
    p.add_argument("output", type=pathlib.Path)
    args = p.parse_args()
    index = build(args.source.read_bytes(), args.revision)
    args.output.write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print("Chapter index:", len(index["books"]), "books,", sum(map(len, index["books"].values())), "chapters")
