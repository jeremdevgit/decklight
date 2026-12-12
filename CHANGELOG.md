# Changelog / Journal des changements

## 0.4.0 — 2026-12-12 — Mise à jour automatique / Unreleased

### Français
- Mise à jour automatique : une vérification 10 secondes après le lancement, puis toutes les 24 heures, affiche un bandeau discret avec les nouveautés et les boutons « Installer » / « Plus tard ». Le téléchargement est vérifié avec une signature Minisign (clé publique intégrée à l'app) avant que l'installateur remplace l'app en silence, en gardant toutes les données, puis l'app se relance. Réglage « Rechercher les mises à jour automatiquement » (activé par défaut) et bouton « Rechercher maintenant » dans les Paramètres. Seule connexion ajoutée : GitHub ; rien de personnel n'est envoyé. Les installations Linux .deb ne peuvent pas se mettre à jour sur place : le bandeau renvoie vers la page des versions. Les mises à jour suivent le canal des préversions.
- Versions : la CI signe les installateurs et l'archive de mise à jour macOS et publie `latest.json` (aussi dans la préversion permanente `canal-maj`) avec la version.
- Dernière installation manuelle : il faut installer à la main la première version qui contient ce système ; les suivantes se mettent à jour seules.

### English
- Automatic updates: a check 10 seconds after launch, then every 24 hours, shows a discreet banner with the release notes and "Install" / "Later" buttons. The download is verified against a Minisign signature (public key embedded in the app) before the installer replaces the app silently, keeping all data, and the app relaunches. Setting "Check for updates automatically" (on by default) and "Check now" button in Settings. The only connection added is GitHub; nothing personal is sent. Linux .deb installs cannot update in place: the banner links to the releases page. Updates follow the pre-release channel.
- Releases: the CI signs the installers and the macOS update archive and publishes `latest.json` (also to the permanent `canal-maj` pre-release) with the release.
- Last manual installation: users must install the first version containing this system by hand; later ones update themselves.

## 0.3.1 — 2026-12-11 — Sécurité / Security

- `serde_json` 1.0.157 : corrige RUSTSEC-2026-0649, RUSTSEC-2026-0650 et RUSTSEC-2026-0659 (lecture de JSON non fiable). `serde` 1.0.230 (la 1.0.229 a été retirée). Aucune nouvelle fonctionnalité.
- `serde_json` 1.0.157: fixes RUSTSEC-2026-0649, RUSTSEC-2026-0650 and RUSTSEC-2026-0659 (untrusted JSON parsing). `serde` 1.0.230 (1.0.229 was yanked). No new features.

## 0.3.0 — 2026-12-03

- Folders: a folder action opens a sub-grid of keys with a back key; new "next page" and "previous page" actions navigate between pages. Existing profiles load unchanged (tested migration).
- Stream Deck import now keeps folders (open child / back to parent) and page navigation as real folders and next/previous actions.
- Script actions: run a local program or script with separate arguments, launched directly without a shell. Scripts coming from an imported profile are disabled until you explicitly confirm them, and the full path is always shown.
- Save format v2 (`decklight-v2`): v1 saves are read and migrated; the `decklight-v1` save is left untouched so you can go back to 0.2.1. File exports carry `version: 2`.
- Safer editing: changing a key no longer approves an imported script (only an unchanged path and arguments keep their state, anything else asks for confirmation); profiles are capped at 40 pages with a clear message and an invalid state is never saved; folders no longer reachable from any key are cleaned up (empty ones deleted, others detached as ordinary pages); parent cycles are repaired; empty script argument lines are kept except the last; error messages from the native side are translated in all 8 languages.
- Dependencies: Tauri 2.13, Vite 8.4, `cookie` 0.18.3 (RUSTSEC-2026-0594), `url` 2.5.9 (RUSTSEC-2026-0592).

- Dossiers : une action dossier ouvre une sous-grille de touches avec une touche retour ; de nouvelles actions « page suivante » et « page précédente » permettent de naviguer entre les pages. Les profils existants se chargent sans changement (migration testée).
- L’import Stream Deck conserve désormais les dossiers (ouvrir un sous-profil / retour au parent) et la navigation entre pages sous forme de vrais dossiers et d’actions suivante/précédente.
- Actions script : lancer un programme ou un script local avec des arguments séparés, directement et sans shell. Les scripts d’un profil importé sont désactivés tant que vous ne les confirmez pas explicitement, et le chemin complet est toujours affiché.
- Format de sauvegarde v2 (`decklight-v2`) : les sauvegardes v1 sont lues et migrées ; la sauvegarde `decklight-v1` reste intacte pour revenir à la 0.2.1. Les exports de fichier portent `version: 2`.
- Édition plus sûre : modifier une touche n’approuve plus un script importé (seuls un chemin et des arguments inchangés gardent leur état, sinon confirmation demandée) ; 40 pages maximum par profil avec un message clair, et un état invalide n’est jamais enregistré ; les dossiers que plus aucune touche n’ouvre sont nettoyés (vides supprimés, les autres détachés en pages ordinaires) ; les cycles de parents sont réparés ; les lignes vides d’arguments de script sont conservées sauf la dernière ; les messages d’erreur du côté natif sont traduits dans les 8 langues.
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
