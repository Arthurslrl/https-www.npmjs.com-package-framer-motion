"""Prépare les polices du moteur de rendu.

Les polices viennent des paquets @fontsource (licence OFL). On fige Archivo (variable)
en une graisse large, et on garde les autres telles quelles. Le même fichier sert au
navigateur et au rendu serveur : une image faite sur le téléphone est identique à
celle que le serveur publie la nuit.
"""
from pathlib import Path
import shutil
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

RACINE = Path(__file__).resolve().parent.parent
MODULES = RACINE / "node_modules"
SORTIE = RACINE / "src" / "polices"
SORTIE.mkdir(parents=True, exist_ok=True)


def renommer(police: TTFont, famille: str) -> None:
    table = police["name"]
    for entree in list(table.names):
        if entree.nameID in (1, 3, 4, 6, 16, 17, 21, 22, 25):
            table.removeNames(nameID=entree.nameID)
    for plateforme, codage, langue in ((3, 1, 0x409), (1, 0, 0)):
        table.setName(famille, 1, plateforme, codage, langue)
        table.setName("Regular", 2, plateforme, codage, langue)
        table.setName(famille, 4, plateforme, codage, langue)
        table.setName(famille.replace(" ", ""), 6, plateforme, codage, langue)


def ecrire(police: TTFont, famille: str, fichier: str) -> None:
    renommer(police, famille)
    police["OS/2"].usWeightClass = 400
    police["OS/2"].usWidthClass = 5
    police.flavor = "woff2"
    chemin = SORTIE / f"{fichier}.woff2"
    police.save(chemin)
    print(f"{chemin.name:28} {chemin.stat().st_size // 1024} Ko")


archivo = MODULES / "@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2"
large = instancer.instantiateVariableFont(TTFont(archivo), {"wght": 800, "wdth": 125})
ecrire(large, "TbBlocs", "tb-blocs")

for source, famille, fichier in (
    ("@fontsource/anton/files/anton-latin-400-normal.woff2", "TbAffiche", "tb-affiche"),
    ("@fontsource/figtree/files/figtree-latin-800-normal.woff2", "TbDirect", "tb-direct"),
    ("@fontsource/figtree/files/figtree-latin-500-normal.woff2", "TbTexte", "tb-texte"),
    ("@fontsource/jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff2", "TbConsole", "tb-console"),
    ("@fontsource/young-serif/files/young-serif-latin-400-normal.woff2", "TbRevue", "tb-revue"),

):
    ecrire(TTFont(MODULES / source), famille, fichier)

shutil.copy(archivo, SORTIE / "archivo-variable.woff2")
print("archivo-variable.woff2", (SORTIE / "archivo-variable.woff2").stat().st_size // 1024, "Ko")
