"""
Quasselfuchs – Stimmen erzeugen
Liest alle Wörter und Sätze aus js/content.js und erzeugt dafür MP3-Dateien
mit neuronalen Stimmen (edge-tts). Ergebnis: audio/<sprache>/<f|m>_<hash>.mp3
und audio/index.json. Bereits vorhandene Dateien werden übersprungen.

Läuft automatisch über GitHub Actions (.github/workflows/deploy.yml).
Lokal:  pip install edge-tts   und dann   python tools/generate_voices.py
"""
import asyncio, json, os, re, sys, unicodedata

import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'audio')

# f = Erzählerin / Lucía / Sanne, m = Mateo / Daan
VOICES = {
    'es': {'f': ['es-ES-ElviraNeural', 'es-ES-XimenaNeural'], 'm': ['es-ES-AlvaroNeural']},
    'nl': {'f': ['nl-NL-FennaNeural', 'nl-NL-ColetteNeural'], 'm': ['nl-NL-MaartenNeural']},
}
EXTRA = {  # Sätze, die nur im App-Code stehen
    'es': [('¡Hola! Me llamo Lucía.', 'f'), ('¡Hola! Soy Mateo.', 'm'), ('Hola, ¿qué tal?', 'f')],
    'nl': [('Hoi! Ik heet Sanne.', 'f'), ('Hallo! Ik ben Daan.', 'm'), ('Hallo, hoe gaat het?', 'f')],
}
PUNCT = re.compile(r'[¿¡?!.,;:"„“”\'’…]')


def fnv(text):  # identisch zu fnv() in js/app.js
    h = 0x811c9dc5
    for x in unicodedata.normalize('NFC', text).encode('utf-8'):
        h ^= x
        h = (h * 0x01000193) & 0xffffffff
    return f'{h:08x}'


def collect():
    src = open(os.path.join(ROOT, 'js', 'content.js'), encoding='utf-8').read()
    es_part, nl_part = src.split('\n  nl: {', 1)
    es_part = es_part.split('\n  es: {', 1)[1]
    items = set()
    for lang, part in (('es', es_part), ('nl', nl_part)):
        for raw in re.findall(r"'([^'\n]*\|[^'\n]*)'", part):
            fields = raw.split('|')
            target = fields[0]
            items.add((lang, 'f', target))
            if len(fields) == 2:  # Satz: auch Männerstimme + einzelne Wörter für Wortbausteine
                items.add((lang, 'm', target))
                for tok in PUNCT.sub('', target).split():
                    items.add((lang, 'f', tok))
        for text, g in EXTRA[lang]:
            items.add((lang, g, text))
    return sorted(items)


async def make(lang, g, text, sem, stats):
    path = os.path.join(OUT, lang, f'{g}_{fnv(text)}.mp3')
    if os.path.exists(path) and os.path.getsize(path) > 500:
        stats['skip'] += 1
        return
    async with sem:
        for voice in VOICES[lang][g]:
            for attempt in range(3):
                try:
                    await edge_tts.Communicate(text, voice, rate='-8%').save(path)
                    if os.path.getsize(path) > 500:
                        stats['new'] += 1
                        return
                except Exception as e:  # noqa
                    err = e
                await asyncio.sleep(1.5 * (attempt + 1))
        if os.path.exists(path):
            os.remove(path)
        stats['fail'] += 1
        print(f'  ✗ {lang}/{g}: {text!r} – {err}', file=sys.stderr)


def write_index():
    idx = {}
    for lang in VOICES:
        d = os.path.join(OUT, lang)
        if not os.path.isdir(d):
            continue
        for f in sorted(os.listdir(d)):
            if f.endswith('.mp3') and os.path.getsize(os.path.join(d, f)) > 500:
                g, h = f[:-4].split('_', 1)
                idx.setdefault(lang, {}).setdefault(g, []).append(h)
    with open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8') as fh:
        json.dump(idx, fh, separators=(',', ':'))
    return sum(len(v) for L in idx.values() for v in L.values())


async def main():
    items = collect()
    for lang in VOICES:
        os.makedirs(os.path.join(OUT, lang), exist_ok=True)
    print(f'{len(items)} Aufnahmen insgesamt …')
    stats = {'new': 0, 'skip': 0, 'fail': 0}
    sem = asyncio.Semaphore(6)
    await asyncio.gather(*(make(l, g, t, sem, stats) for l, g, t in items))
    total = write_index()
    print(f"Fertig: {stats['new']} neu, {stats['skip']} schon da, {stats['fail']} fehlgeschlagen · {total} im Index")


if __name__ == '__main__':
    asyncio.run(main())
