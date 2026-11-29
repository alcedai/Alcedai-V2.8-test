"""Veille des sources Alcedai.
Télécharge chaque page de veille/urls.txt, en garde le texte principal,
le compare à l'empreinte de la dernière fois et écrit veille/rapport.md.
Aucune dépendance : Python standard uniquement."""
import hashlib, html, json, os, re, sys, time, urllib.request, datetime

ICI = os.path.dirname(os.path.abspath(__file__))
URLS = os.path.join(ICI, 'urls.txt')
EMPR = os.path.join(ICI, 'empreintes.json')
RAPP = os.path.join(ICI, 'rapport.md')
UA = 'Mozilla/5.0 (compatible; AlcedaiVeille/1.0; +https://alcedai.com)'

def texte(page):
    m = re.search(r'<main\b.*?</main>', page, re.S | re.I)
    if m: page = m.group(0)
    page = re.sub(r'<(script|style|noscript|svg|nav|footer|header)\b.*?</\1>', ' ', page, flags=re.S | re.I)
    page = re.sub(r'<[^>]+>', ' ', page)
    t = html.unescape(page)
    # retire les éléments qui changent sans que le fond change
    t = re.sub(r'(V|v)érifié le \d{1,2}\s+\w+\s+\d{4}', ' ', t)
    t = re.sub(r'\s+', ' ', t).strip()
    return t

def lire(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'fr-FR,fr'})
    with urllib.request.urlopen(req, timeout=25) as r:
        brut = r.read()
        enc = r.headers.get_content_charset() or 'utf-8'
    return brut.decode(enc, 'replace')

def main():
    urls = [l.strip() for l in open(URLS, encoding='utf-8') if l.strip() and not l.startswith('#')]
    avant = json.load(open(EMPR, encoding='utf-8')) if os.path.exists(EMPR) else {}
    premier = not avant
    apres, change, erreur = {}, [], []
    for u in urls:
        try:
            t = texte(lire(u))
            if len(t) < 200: raise ValueError('page presque vide (%d caractères)' % len(t))
            h = hashlib.sha256(t.encode()).hexdigest()
            apres[u] = h
            if u in avant and avant[u] != h: change.append(u)
        except Exception as e:
            erreur.append((u, str(e)[:120]))
            if u in avant: apres[u] = avant[u]  # on garde l'ancienne empreinte
        time.sleep(1)
    json.dump(apres, open(EMPR, 'w', encoding='utf-8'), indent=0, sort_keys=True)
    jour = datetime.date.today().isoformat()
    with open(RAPP, 'w', encoding='utf-8') as f:
        f.write(f'# Veille des sources du {jour}\n\n')
        if premier:
            f.write(f'Premier passage : {len(apres)} pages enregistrées comme point de départ. Les changements seront signalés à partir du prochain passage.\n\n')
        f.write(f'**Pages modifiées : {len(change)}** · pages inaccessibles : {len(erreur)} · pages suivies : {len(urls)}\n\n')
        if change:
            f.write('## Pages qui ont changé\nRelire les fiches qui citent ces pages.\n\n' + ''.join(f'- {u}\n' for u in change) + '\n')
        if erreur:
            f.write('## Pages inaccessibles\nSouvent un blocage des robots : vérifier à la main de temps en temps.\n\n' + ''.join(f'- {u} ({e})\n' for u, e in erreur) + '\n')
    # signal pour GitHub Actions
    gh = os.environ.get('GITHUB_OUTPUT')
    if gh:
        with open(gh, 'a') as f: f.write(f'changements={len(change)}\n')
    print(f'{len(change)} modifiées, {len(erreur)} inaccessibles, {len(urls)} suivies')

if __name__ == '__main__':
    main()
