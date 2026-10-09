#!/usr/bin/env python3
"""Refresh a deployment bundle without removing existing archive URLs.

The base must be the bundle currently on the server. This script never changes
the recovery source. Removed duplicate captures remain as compatibility records;
only verified, exact-URL image matches may fill their missing placements.
"""
import argparse
import copy
import hashlib
import json
from pathlib import Path
import shutil
import tarfile
import tempfile


def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def records(root):
    return {p.parent.name: json.loads(p.read_text())
            for p in sorted((root / "posts").glob("*/article.json"))}


def chosen(rows):
    out = {}
    for folder, post in sorted(rows.items()):
        prev = out.get(post["slug"])
        if prev is None or len(post["blocks"]) > len(prev[1]["blocks"]):
            out[post["slug"]] = (folder, post)
    return out


def asset_path(root, folder, asset):
    rel = asset.get("local_path")
    if not rel:
        return None
    file = (root / "posts" / folder / rel).resolve()
    base = (root / "posts" / folder / "assets").resolve()
    if base not in file.parents:
        raise ValueError("Unsafe asset path: " + str(rel))
    return file


def verified(root, folder, asset):
    file = asset_path(root, folder, asset)
    return (file is not None and file.is_file() and
            bool(asset.get("sha256")) and digest(file) == asset["sha256"])


def package(base, latest, output):
    with tempfile.TemporaryDirectory(prefix="psf-archive-refresh-") as tmp:
        stage = Path(tmp)
        with tarfile.open(base) as tar:
            for member in tar.getmembers():
                name = Path(member.name)
                if (name.is_absolute() or ".." in name.parts or
                        name.parts[0] not in ("posts", "catalog") or
                        not (member.isfile() or member.isdir())):
                    raise ValueError("Unsafe bundle member: " + member.name)
            tar.extractall(stage)
        old = records(stage)
        new = records(latest)
        if not old or not new:
            raise ValueError("Both archives must contain article records")
        old_ledger = {f: digest(stage / "posts" / f / "article.json") for f in old}
        variants = {}
        for folder in new:
            for p in (latest / "posts" / folder / "source-variants").glob("*/article.json"):
                if p.parent.name in variants:
                    raise ValueError("Ambiguous duplicate mapping: " + p.parent.name)
                variants[p.parent.name] = folder
        unmapped = set(old) - set(new) - set(variants)
        if unmapped:
            raise ValueError("Removed records lack recovery evidence: " + str(sorted(unmapped)))
        for folder, post in new.items():
            if folder in old and (post["slug"] != old[folder]["slug"] or
                                  post["published_at"] != old[folder]["published_at"]):
                raise ValueError("Existing slug or publication date changed: " + folder)
            for asset in post["assets"]:
                if asset.get("status") != "missing" and not verified(latest, folder, asset):
                    raise ValueError("Latest recovered asset fails SHA-256: " + folder + "/" + asset["id"])
            pdf = latest / "posts" / folder / "article.pdf"
            if not pdf.is_file() or pdf.stat().st_size == 0:
                raise ValueError("Latest reviewed PDF missing: " + folder)
            target = stage / "posts" / folder
            target.mkdir(exist_ok=True)
            shutil.copy2(latest / "posts" / folder / "article.json", target / "article.json")
            shutil.copy2(pdf, target / "article.pdf")
            if (latest / "posts" / folder / "assets").is_dir():
                shutil.copytree(latest / "posts" / folder / "assets", target / "assets", dirs_exist_ok=True)

        variant_restores = []
        excluded = []
        for folder in sorted(set(old) - set(new)):
            primary = variants[folder]
            post = copy.deepcopy(old[folder])
            if post["published_at"] != new[primary]["published_at"]:
                raise ValueError("Verified variant publication dates differ: " + folder)
            by_url = {a["original_url"]: a for a in new[primary]["assets"]
                      if a.get("status") != "missing"}
            for a in post["assets"]:
                good = a.get("status") != "missing" and verified(stage, folder, a)
                if good:
                    continue
                source = by_url.get(a.get("original_url"))
                if source:
                    target_rel = "assets/refreshed-" + a["id"] + Path(source["local_path"]).suffix
                    target = stage / "posts" / folder / target_rel
                    target.parent.mkdir(exist_ok=True)
                    shutil.copy2(asset_path(latest, primary, source), target)
                    # Preserve the old placement's ID, role, caption and alt text.
                    for key in ("width", "height", "mime_type", "sha256", "archive_url",
                                "capture_timestamp", "downloaded_from_original_url", "used_nearby_capture"):
                        if key in source:
                            a[key] = source[key]
                    a.update(status="recovered", local_path=target_rel,
                             refresh_source_folder=primary)
                    a.pop("failure_reason", None)
                    variant_restores.append({"folder": folder, "asset": a["id"], "primary": primary})
                elif a.get("status") != "missing":
                    # Retain the old file as evidence, but never serve bytes that
                    # do not match their recorded hash.
                    excluded.append({"folder": folder, "asset": a["id"]})
                    a.update(status="missing", local_path=None,
                             failure_reason="Preserved capture failed recorded SHA-256; no verified URL-matched replacement")
            post["missing_assets"] = [a["id"] for a in post["assets"] if a.get("status") == "missing"]
            post["deployment_refresh"] = {"primary_folder": primary,
                "reason": "Preserved existing slug; verified duplicate recovery supplies updated assets and reviewed PDF"}
            (stage / "posts" / folder / "article.json").write_text(json.dumps(post, ensure_ascii=False, indent=2) + "\n")
            shutil.copy2(latest / "posts" / primary / "article.pdf", stage / "posts" / folder / "article.pdf")

        after = records(stage)
        before_chosen, after_chosen = chosen(old), chosen(after)
        if not set(before_chosen).issubset(after_chosen):
            raise ValueError("Refresh would remove a live slug")
        for folder, post in after.items():
            for a in post["assets"]:
                if a.get("status") != "missing" and not verified(stage, folder, a):
                    raise ValueError("Staged asset fails SHA-256: " + folder + "/" + a["id"])
        gains = []
        for slug, (folder, post) in after_chosen.items():
            if slug not in before_chosen:
                continue
            _, previous = before_chosen[slug]
            urls = {a["original_url"] for a in previous["assets"] if a.get("status") != "missing"}
            added = [a for a in post["assets"] if a.get("status") != "missing" and a["original_url"] not in urls]
            if added:
                gains.append({"slug": slug, "folder": folder,
                              "assets": [{"id": a["id"], "local_path": a["local_path"], "sha256": a["sha256"], "role": a.get("role")} for a in added]})
        output.parent.mkdir(parents=True, exist_ok=True)
        with tarfile.open(output, "w:gz") as tar:
            tar.add(stage / "posts", arcname="posts")
            tar.add(stage / "catalog", arcname="catalog")
        sha = digest(output)
        output.with_name(output.name + ".sha256").write_text(sha + "  " + output.name + "\n")
        report = {"base_bundle": base.name, "base_sha256": digest(base),
            "base_article_ledger_sha256": hashlib.sha256(json.dumps(old_ledger, sort_keys=True).encode()).hexdigest(),
            "latest_primary_folders": len(new), "preserved_compatibility_folders": len(old) - len(set(old) & set(new)),
            "before_slugs": len(before_chosen), "after_slugs": len(after_chosen),
            "publication_dates_preserved": all(old[f]["published_at"] == after[f]["published_at"] for f in old),
            "variant_asset_restores": variant_restores, "invalid_variant_assets_excluded": excluded,
            "public_article_image_gains": gains, "bundle_sha256": sha, "bundle_bytes": output.stat().st_size}
        output.with_name(output.name + ".report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
        print(json.dumps({k: v for k, v in report.items() if k not in ("public_article_image_gains", "variant_asset_restores", "invalid_variant_assets_excluded")}, indent=2))
        print("Public articles gaining recovered images:", len(gains))
        print("Additional selected recovered placements:", sum(len(g["assets"]) for g in gains))
        print("Invalid preserved asset records excluded:", len(excluded))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", required=True, type=Path)
    parser.add_argument("--latest", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    package(args.base.resolve(), args.latest.resolve(), args.output.resolve())
