/**
 * Marquage lisible par machine, au vocabulaire IPTC « digital source type ».
 * Le rendu de Tambour est calculé, sans modèle entraîné : `algorithmicMedia`.
 * Si une IA a écrit le texte, on le dit : `compositeWithTrainedAlgorithmicMedia`.
 */
const SOURCE = 'http://cv.iptc.org/newscodes/digitalsourcetype/';
const UUID_XMP = [0xbe, 0x7a, 0xcf, 0xcb, 0x97, 0xa9, 0x42, 0xe8, 0x9c, 0x71, 0x99, 0x94, 0x91, 0xe3, 0xaf, 0xac];

const echapper = (t: string) => t.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function xmp(ecritParIa: boolean, titre: string): string {
  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/" Iptc4xmpExt:DigitalSourceType="${SOURCE}${ecritParIa ? 'compositeWithTrainedAlgorithmicMedia' : 'algorithmicMedia'}" xmp:CreatorTool="Tambour"><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${echapper(titre)}</rdf:li></rdf:Alt></dc:title></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;
}

function assembler(morceaux: Uint8Array[]): Uint8Array {
  const total = new Uint8Array(morceaux.reduce((n, m) => n + m.length, 0));
  let o = 0;
  for (const m of morceaux) {
    total.set(m, o);
    o += m.length;
  }
  return total;
}

const u32 = (n: number) => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);

/** Ajoute une boîte `uuid` XMP à la fin du MP4 : les lecteurs l'ignorent, les plateformes la lisent. */
export function marquerMp4(mp4: Uint8Array, ecritParIa: boolean, titre: string): Uint8Array {
  const corps = new TextEncoder().encode(xmp(ecritParIa, titre));
  return assembler([mp4, u32(8 + 16 + corps.length), new TextEncoder().encode('uuid'), new Uint8Array(UUID_XMP), corps]);
}

let table: Uint32Array | undefined;
function crc32(octets: Uint8Array): number {
  table ??= Uint32Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  let c = 0xffffffff;
  for (const o of octets) c = table[(c ^ o) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Insère un bloc `iTXt` XMP juste après l'en-tête du PNG. */
export function marquerPng(png: Uint8Array, ecritParIa: boolean, titre: string): Uint8Array {
  const enc = new TextEncoder();
  const donnees = assembler([enc.encode('iTXtXML:com.adobe.xmp'), new Uint8Array([0, 0, 0, 0, 0]), enc.encode(xmp(ecritParIa, titre))]);
  const apresEntete = 8 + 25;
  return assembler([png.subarray(0, apresEntete), u32(donnees.length - 4), donnees, u32(crc32(donnees)), png.subarray(apresEntete)]);
}
