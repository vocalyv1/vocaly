import "server-only";
import { inflateRawSync } from "node:zlib";
import Anthropic from "@anthropic-ai/sdk";

// Les connaissances acceptent tout type de fichier. ElevenLabs n'indexe que PDF, Word, texte, HTML et EPUB :
// les autres formats sont convertis en texte ici (images lues par Claude, tableurs et présentations décompressés).
export type Converted = { kind: "file" } | { kind: "text"; text: string };

const NATIVE = /\.(pdf|docx|txt|md|html?|epub)$/i;
const IMAGE: Record<string, "image/jpeg" | "image/png" | "image/webp" | "image/gif"> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };
const TEXTLIKE = /\.(csv|tsv|json|xml|rtf|log|ini|yaml|yml|vcf|ics|srt)$/i;
const ZIPPED = /\.(xlsx|pptx|odt|ods|odp)$/i;

const ext = (name: string) => (name.split(".").pop() ?? "").toLowerCase();

export async function convertForKnowledge(data: Blob, filename: string): Promise<Converted> {
  if (NATIVE.test(filename)) return { kind: "file" };
  const buf = Buffer.from(await data.arrayBuffer());
  const e = ext(filename);
  if (IMAGE[e]) return { kind: "text", text: await readImage(buf, IMAGE[e]) };
  if (TEXTLIKE.test(filename)) return { kind: "text", text: buf.toString("utf8").replace(/\{\\[^ ]+ ?|\\[a-z]+\d* ?|[{}]/g, e === "rtf" ? " " : "$&").slice(0, 300_000) };
  if (ZIPPED.test(filename)) return { kind: "text", text: officeText(buf, e) };
  if (/\.(heic|heif)$/i.test(filename)) throw new Error("Photo iPhone (HEIC) : enregistrez-la en JPEG ou faites une capture d'écran, puis réessayez.");
  // Format inconnu : on tente une lecture texte ; si c'est du binaire, on le dit clairement.
  const txt = buf.toString("utf8");
  if (/�/.test(txt.slice(0, 2000)) || /[\x00-\x08]/.test(txt.slice(0, 2000))) {
    throw new Error("Ce format ne peut pas être lu. Enregistrez le fichier en PDF ou en image, puis réessayez.");
  }
  return { kind: "text", text: txt.slice(0, 300_000) };
}

// Image (photo de menu, tarif, affiche, carte de visite…) : Claude transcrit tout le texte utile.
async function readImage(buf: Buffer, media: "image/jpeg" | "image/png" | "image/webp" | "image/gif") {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("La lecture des images n'est pas encore activée (clé Anthropic manquante dans Vercel).");
  const client = new Anthropic();
  const msg = await client.messages.create({
    model: "claude-opus-5-5",
    max_tokens: 4000,
    messages: [{
      role: "user",
      content: [
        { type: "image", source: { type: "base64", media_type: media, data: buf.toString("base64") } },
        { type: "text", text: "Cette image a été ajoutée aux connaissances d'un agent téléphonique d'entreprise. Transcris fidèlement tout le texte utile (prix, services, horaires, adresses, conditions), en gardant la structure (listes, tableaux en lignes « élément : valeur »). S'il n'y a pas de texte, décris en quelques phrases ce que montre l'image et ce qu'un client pourrait demander à son sujet. N'invente rien. Réponds uniquement avec le contenu, en français." },
      ],
    }],
  });
  const text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("\n").trim();
  if (!text) throw new Error("L'image n'a pas pu être lue.");
  return text;
}

// Lecteur ZIP minimal (répertoire central) pour les formats Office/OpenDocument.
function unzip(buf: Buffer): Map<string, Buffer> {
  const out = new Map<string, Buffer>();
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66_000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("Fichier illisible (archive invalide).");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let n = 0; n < count && p + 46 <= buf.length; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nameLen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + csize);
    if (/\.xml$/i.test(name)) out.set(name, method === 8 ? inflateRawSync(raw) : Buffer.from(raw));
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

const decode = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const strip = (xml: string) => decode(xml.replace(/<\/(a:p|text:p|text:h|w:p|row|table:table-row)>/g, "\n").replace(/<[^>]+>/g, " ")).replace(/[ \t]+/g, " ").replace(/\n\s+/g, "\n").trim();

function officeText(buf: Buffer, e: string) {
  const files = unzip(buf);
  const get = (n: string) => files.get(n)?.toString("utf8") ?? "";
  let text = "";
  if (e === "xlsx") {
    const shared = [...get("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => decode(m[1].replace(/<[^>]+>/g, "")));
    const sheets = [...files.keys()].filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a, b) => parseInt(a.replace(/\D/g, "")) - parseInt(b.replace(/\D/g, "")));
    for (const s of sheets) {
      const rows = [...get(s).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((r) =>
        [...r[1].matchAll(/<c([^>]*)>([\s\S]*?)<\/c>/g)].map((c) => {
          const v = /<v>([\s\S]*?)<\/v>/.exec(c[2])?.[1] ?? /<t[^>]*>([\s\S]*?)<\/t>/.exec(c[2])?.[1] ?? "";
          return /t="s"/.test(c[1]) ? shared[Number(v)] ?? "" : decode(v);
        }).filter(Boolean).join(" | "));
      text += rows.filter(Boolean).join("\n") + "\n\n";
    }
  } else if (e === "pptx") {
    const slides = [...files.keys()].filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k)).sort((a, b) => parseInt(a.replace(/\D/g, "")) - parseInt(b.replace(/\D/g, "")));
    text = slides.map((s, i) => `Diapositive ${i + 1}\n${strip(get(s))}`).join("\n\n");
  } else {
    text = strip(get("content.xml"));
  }
  text = text.trim();
  if (!text) throw new Error("Aucun texte trouvé dans ce fichier.");
  return text.slice(0, 300_000);
}
