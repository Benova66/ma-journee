# Ma Journée — appli de tâches pour gérant de magasin

Appli Android 100 % hors connexion. Rien n'est hébergé, aucune donnée ne sort du téléphone.

## Ce qu'elle fait
- **Vue Jour** : tes tâches du jour, les urgentes en haut, les tâches en retard rappelées. Balaye à gauche ou à droite pour changer de jour.
- **Ajout à la voix** (gros bouton micro) **ou au clavier**. Phrase libre, l'appli comprend :
  - la date : « demain », « vendredi », « le 15 », « le 15 décembre », « 15/01 », « dans 3 jours », « semaine prochaine », « fin du mois »
  - l'heure : « à 9h », « 14h30 », « à 8 heures »
  - la priorité : « urgent », « important » → 🔴 · « pas urgent », « quand j'ai le temps » → basse
  - la répétition : « tous les jours », « tous les lundis », « chaque mardi et jeudi », « du lundi au vendredi », « toutes les deux semaines », « le 5 de chaque mois »
  - la catégorie, devinée d'après les mots : Commandes, Livraisons, Stock, Rayon, Équipe, Caisse, Clients, Entretien, Admin
- **Semaine** : aperçu des 7 jours.
- **Récurrentes** : toutes les tâches qui reviennent, modifiables.
- **Notification chaque matin** à l'heure choisie (7h30 par défaut) : « ☀️ Ta journée : 5 tâches (2 urgentes) ».
- **Sauvegarde / restauration** par copier-coller (Réglages).

## Obtenir l'APK — Option A : GitHub (gratuit, rien à installer) ✅ conseillé
1. Crée un compte sur github.com si tu n'en as pas.
2. Crée un **nouveau dépôt privé** (« New repository » → Private).
3. Sur la page du dépôt : « uploading an existing file » → glisse **tout le contenu** de ce dossier (pas le dossier lui-même ; le dossier caché `.github` doit être inclus) → « Commit changes ».
   - Astuce : avec GitHub Desktop, c'est plus simple pour les dossiers cachés.
4. Onglet **Actions** : la construction « Construire l'APK » démarre seule (environ 5 min).
5. Quand c'est vert ✅ : va dans **Releases** (colonne de droite de la page du dépôt) → télécharge `Ma-Journee.apk`, directement depuis le téléphone.

## Option B : Android Studio sur ton PC
1. Installe Node.js et Android Studio.
2. Dans ce dossier : `npm install` puis `npx cap sync android`.
3. Android Studio → Open → dossier `android` → menu **Build › Generate App Bundles or APKs › Generate APKs**.
4. L'APK est dans `android/app/build/outputs/apk/debug/`.

## Installer sur le téléphone
1. Ouvre `Ma-Journee.apk` → Android demande d'autoriser « sources inconnues » pour le navigateur ou l'appli Fichiers → autorise → Installer.
2. Au premier lancement, accepte **les notifications** et **le micro**.
3. ⚠️ Téléphone pro : si l'installation est bloquée (« bloqué par l'administrateur »), c'est la politique de ta société, il faut demander au service informatique.
4. Pour que la notification du matin arrive toujours : Paramètres › Applis › Ma Journée › Batterie › **Sans restriction**.
5. Dictée sans réseau : Paramètres › Google › Saisie vocale / Reconnaissance vocale › Langues hors connexion › **Français**.

## Mettre à jour l'appli
Modifie `www/index.html`, renvoie-le sur GitHub : un nouvel APK est construit. Il s'installe **par-dessus** l'ancien sans perdre tes tâches (la clé de signature est fixe : `android/app/ma-journee.keystore`, ne la supprime pas).

⚠️ Désinstaller l'appli efface les tâches : fais d'abord **Réglages › Copier la sauvegarde**.

## Fichiers
- `www/index.html` : toute l'appli (interface et logique)
- `www/parser.js` : l'analyseur de phrases en français
- `android/` : projet Android prêt à compiler
- `.github/workflows/build-apk.yml` : construction automatique de l'APK
