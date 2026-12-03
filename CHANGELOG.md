# Changelog / Journal des changements

## Unreleased / Non publié

- Folders: a folder action opens a sub-grid of keys with a back key; new "next page" and "previous page" actions navigate between pages. Existing profiles load unchanged (tested migration).
- Stream Deck import now keeps folders (open child / back to parent) and page navigation as real folders and next/previous actions.
- Script actions: run a local program or script with separate arguments, launched directly without a shell. Scripts coming from an imported profile are disabled until you explicitly confirm them, and the full path is always shown.
- Dependencies: Tauri 2.13, Vite 8.4, `cookie` 0.18.3 (RUSTSEC-2026-0594), `url` 2.5.9 (RUSTSEC-2026-0592).

- Dossiers : une action dossier ouvre une sous-grille de touches avec une touche retour ; de nouvelles actions « page suivante » et « page précédente » permettent de naviguer entre les pages. Les profils existants se chargent sans changement (migration testée).
- L’import Stream Deck conserve désormais les dossiers (ouvrir un sous-profil / retour au parent) et la navigation entre pages sous forme de vrais dossiers et d’actions suivante/précédente.
- Actions script : lancer un programme ou un script local avec des arguments séparés, directement et sans shell. Les scripts d’un profil importé sont désactivés tant que vous ne les confirmez pas explicitement, et le chemin complet est toujours affiché.
- Dépendances : Tauri 2.13, Vite 8.4, `cookie` 0.18.3 (RUSTSEC-2026-0594), `url` 2.5.9 (RUSTSEC-2026-0592).

## 0.2.1 — 2026-11-11

- Ship installers on every platform: a universal macOS disk image (`.dmg`, Apple silicon and Intel) replaces the ZIP archives, and Linux gains an AppImage next to the `.deb`.
- Release files come with a `SHA256SUMS.txt` checksum list.

- Installateurs sur toutes les plateformes : une image disque macOS universelle (`.dmg`, Apple silicon et Intel) remplace les archives ZIP, et Linux reçoit un AppImage en plus du `.deb`.
- Les fichiers de la version sont accompagnés d’une liste de sommes de contrôle `SHA256SUMS.txt`.

## 0.2.0 — 2026-11-10

- Import Stream Deck `.streamDeckProfile` exports and profile backup archives with pages, actions, images and retained original action settings. A preview reports unsupported actions before applying the import.
- Convert supported website, file, text, hotkey, media, delay, sequence and page navigation actions. Plugin actions remain visible but inactive.
- Add ZIP size limits, archive path checks, import tests and a moderate severity npm audit gate.

- Import des exports `.streamDeckProfile` et des sauvegardes de profils Stream Deck : pages, actions, images et réglages d’origine conservés. Un aperçu signale les actions non exécutables.
- Conversion des actions compatibles : sites, fichiers, texte, raccourcis, médias, pauses, séquences et navigation entre pages. Les actions des plugins restent visibles mais inactives.
- Limites de taille des archives ZIP, contrôle des chemins, tests d’import et audit npm à partir du niveau modéré.

## 0.1.0 — 2026-11-08

- Virtual Stream Deck layouts and custom grid for Windows, macOS and Linux.
- USB device detection, screen key images, key presses and Plus/Plus XL dial actions through the `elgato-streamdeck` driver.
- Profiles, pages, folders, actions, sequences and JSON backup.
- Eight interface languages and local only design.
