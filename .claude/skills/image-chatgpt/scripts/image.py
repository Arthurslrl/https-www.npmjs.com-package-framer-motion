#!/usr/bin/env python3
"""Crée ou modifie une image avec l'API d'images d'OpenAI (celle de ChatGPT).

Bibliothèque standard uniquement. La clé vient de OPENAI_API_KEY ; dans une
session cloud, le proxy de l'environnement la remplace par la clé enregistrée
pour api.openai.com, donc la variable peut être absente.
"""

import argparse
import base64
import json
import mimetypes
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

API = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
MODELS = {"fin": "gpt-image-2.6-sunburst", "rapide": "gpt-image-2.6-flare"}
FORMATS = {".png": "png", ".webp": "webp", ".jpg": "jpeg", ".jpeg": "jpeg"}


def check_size(value):
    if value == "auto":
        return value
    match = re.fullmatch(r"(\d+)x(\d+)", value)
    if not match:
        raise argparse.ArgumentTypeError("format attendu : LARGEURxHAUTEUR, ou auto")
    w, h = int(match[1]), int(match[2])
    if w == 0 or h == 0 or w % 16 or h % 16 or max(w, h) > 3840:
        raise argparse.ArgumentTypeError("côtés multiples de 16, 3840 px au plus")
    if max(w, h) > 3 * min(w, h):
        raise argparse.ArgumentTypeError("rapport largeur/hauteur entre 1:3 et 3:1")
    if not 655_360 <= w * h <= 8_294_400:
        raise argparse.ArgumentTypeError("surface entre 655 360 et 8 294 400 pixels")
    return value


def data_url(path):
    mime = mimetypes.guess_type(path)[0]
    if mime not in ("image/png", "image/webp", "image/jpeg"):
        sys.exit(f"Erreur : {path} doit être un PNG, WebP ou JPEG.")
    return f"data:{mime};base64,{base64.b64encode(Path(path).read_bytes()).decode()}"


def call(endpoint, body):
    request = urllib.request.Request(
        f"{API}/images/{endpoint}",
        data=json.dumps(body).encode(),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {os.environ.get('OPENAI_API_KEY', 'absente')}",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=300) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        text = error.read().decode(errors="replace")
        try:
            text = json.loads(text)["error"]["message"]
        except (ValueError, KeyError, TypeError):
            pass
        # OpenAI répète une partie de la clé dans ses messages d'erreur.
        text = re.sub(r"sk-[\w*.-]+", "[clé masquée]", text)
        sys.exit(f"Erreur OpenAI (HTTP {error.code}) : {text[:600]}")
    except (urllib.error.URLError, TimeoutError) as error:
        sys.exit(f"Connexion impossible à {API} : {getattr(error, 'reason', error)}")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("prompt")
    parser.add_argument("-o", "--sortie", required=True, help=".png, .webp ou .jpg")
    parser.add_argument("-r", "--reference", action="append", default=[],
                        help="image à modifier ou à suivre (répétable, 16 au plus)")
    parser.add_argument("--modele", choices=MODELS, default="fin")
    parser.add_argument("--taille", type=check_size, default="1536x1024")
    parser.add_argument("--qualite", default="medium",
                        choices=["low", "medium", "high", "xhigh", "max"])
    parser.add_argument("--fond", default="auto", choices=["auto", "opaque", "transparent"])
    parser.add_argument("-n", "--nombre", type=int, default=1, choices=range(1, 11),
                        metavar="1-10")
    args = parser.parse_args()

    output = Path(args.sortie)
    image_format = FORMATS.get(output.suffix.lower())
    if not image_format:
        parser.error("la sortie doit finir par .png, .webp ou .jpg")
    if args.fond == "transparent" and image_format == "jpeg":
        parser.error("un fond transparent demande une sortie .png ou .webp")
    if len(args.reference) > 16:
        parser.error("16 images de référence au plus")
    targets = [output] if args.nombre == 1 else [
        output.with_stem(f"{output.stem}-{i}") for i in range(1, args.nombre + 1)
    ]
    # Vérifié avant l'appel : une image payée ne doit jamais être perdue.
    for target in targets:
        if target.exists():
            sys.exit(f"Erreur : {target} existe déjà, choisis un autre nom.")
    for reference in args.reference:
        if not Path(reference).is_file():
            sys.exit(f"Erreur : image de référence introuvable : {reference}")
    output.parent.mkdir(parents=True, exist_ok=True)

    body = {
        "model": MODELS[args.modele],
        "prompt": args.prompt,
        "size": args.taille,
        "quality": args.qualite,
        "background": args.fond,
        "output_format": image_format,
        "n": args.nombre,
    }
    if args.reference:
        body["images"] = [{"image_url": data_url(path)} for path in args.reference]
    result = call("edits" if args.reference else "generations", body)

    images = result.get("data") or []
    if not images:
        sys.exit("Erreur : OpenAI n'a renvoyé aucune image.")
    for target, image in zip(targets, images):
        target.write_bytes(base64.b64decode(image["b64_json"]))
        print(f"{target} ({target.stat().st_size // 1024} Ko)")
    usage = result.get("usage") or {}
    if usage:
        print(f"Jetons : {usage.get('input_tokens')} en entrée, "
              f"{usage.get('output_tokens')} en sortie")


if __name__ == "__main__":
    main()
