# Guide utilisateur de Deep Cut (v0.10)

Deep Cut ajoute un assistant IA de découverte musicale dans l'application Spotify pour
ordinateur. Ce guide explique comment l'installer, le connecter gratuitement et s'en servir,
sans connaissances techniques.

- [1. Ce dont tu as besoin](#1-ce-dont-tu-as-besoin)
- [2. Installer Spicetify](#2-installer-spicetify)
- [3. Installer Deep Cut](#3-installer-deep-cut)
- [4. Connecter l'IA (gratuit)](#4-connecter-lia-gratuit)
- [5. Ce que tu peux demander](#5-ce-que-tu-peux-demander)
- [6. C'est vraiment gratuit ?](#6-cest-vraiment-gratuit-)
- [7. Dépannage](#7-dépannage)
- [8. Mettre à jour ou désinstaller](#8-mettre-à-jour-ou-désinstaller)

> Les commandes ci-dessous sont pour **Windows (PowerShell)**. Sur Mac ou Linux, utilise le
> Terminal ; seule l'installation de Spicetify change (voir l'étape 2).

## 1. Ce dont tu as besoin

- **Spotify pour ordinateur**, téléchargé depuis spotify.com (de préférence pas la version du
  Microsoft Store). Ouvre-le et connecte-toi au moins une minute avant de commencer.
- **Node.js** version 22 ou plus récente : sur [nodejs.org](https://nodejs.org), télécharge la
  version « LTS » et installe-la avec les options par défaut.
- **Un compte Google** (un compte gratuit suffit) pour la clé Gemini.

Pour vérifier Node.js, ouvre PowerShell (touche Windows, tape « PowerShell ») :

```powershell
node -v
```

Un numéro `v22…` ou plus récent doit s'afficher.

## 2. Installer Spicetify

Ferme Spotify. Dans PowerShell (pas en administrateur) :

```powershell
iwr -useb https://raw.githubusercontent.com/spicetify/cli/main/install.ps1 | iex
```

Sur Mac ou Linux :

```bash
curl -fsSL https://raw.githubusercontent.com/spicetify/cli/main/install.sh | sh
```

Si l'installateur propose d'installer aussi le Marketplace, réponds oui. Ferme puis rouvre le
terminal et vérifie :

```powershell
spicetify -v
```

## 3. Installer Deep Cut

1. Sur [github.com/Mat-Est/Deep-Cut](https://github.com/Mat-Est/Deep-Cut), clique sur le bouton
   vert **Code** puis **Download ZIP**.
2. Dézippe le fichier, par exemple dans `Documents\Deep-Cut-main`.
3. Dans PowerShell, va dans ce dossier :

```powershell
cd "$HOME\Documents\Deep-Cut-main"
```

4. Installe les outils du projet (environ une minute) :

```powershell
npm install
```

5. Construis Deep Cut et copie-le dans Spicetify :

```powershell
npm run install-local
```

Le message doit se terminer par `[install] Copied to ...`.

6. Active l'extension :

```powershell
spicetify config extensions deep-cut.js
```

7. Applique les changements (Spotify redémarre tout seul) :

```powershell
spicetify apply
```

Une **orbe ✨** apparaît en haut à gauche de Spotify, à côté des flèches ← →.

## 4. Connecter l'IA (gratuit)

1. Clique sur l'orbe ✨ : le panneau Deep Cut s'ouvre à droite.
2. Clique sur **« Ouvrir aistudio.google.com »** et connecte-toi avec ton compte Google.
3. Clique sur **« Create API key »** et copie la clé affichée. Son début peut varier (`AQ.…`,
   `AIza…`), c'est normal.
4. Colle-la dans le panneau et clique sur **Connecter**.

Deep Cut choisit automatiquement le meilleur modèle Gemini « Flash » disponible avec ta clé. Le
modèle et le début de ta clé s'affichent en bas du panneau.

- **Modèle** (menu en bas du panneau) : change de modèle quand tu veux, sans perdre la
  conversation. Les modèles « Flash » sont rapides et ont les limites gratuites les plus
  larges ; les modèles « Pro » sont plus poussés mais ont en général des limites gratuites
  plus basses.
- **Nouvelle conversation** efface la discussion en cours.
- **Déconnecter mon IA** (deux clics pour confirmer) efface tes clés de l'ordinateur.

> Tu as une clé API Claude (payante) ? Elle se configure dans **⚙️ Options avancées**.

### Recommandé : ajouter Groq en secours (gratuit, 2 minutes)

Gemini est celui qui connaît le mieux la musique, mais son offre gratuite est parfois saturée.
**Groq** est gratuit lui aussi et répond en une à deux secondes. Avec les deux, Deep Cut passe
tout seul sur Groq quand Gemini est lent, saturé ou à sa limite du jour.

1. En bas du panneau, clique sur **« ⚡ Ajouter une IA de secours gratuite »**.
2. Clique sur **« Ouvrir console.groq.com »** et connecte-toi (avec ton compte Google par
   exemple).
3. Clique sur **« Create API Key »**, copie la clé (elle commence par `gsk_`).
4. Colle-la et clique sur **Connecter**.

En bas du panneau, tu vois alors **IA : Gemini** et **Secours : Groq**. **⇅ Inverser** met Groq
en premier si tu préfères la vitesse, et **Retirer** enlève le secours.

## 5. Ce que tu peux demander

Écris ta question en bas du panneau puis appuie sur **Entrée** (Maj+Entrée pour aller à la
ligne). La réponse s'affiche en direct ; le bouton **Stop** l'arrête.

**Exemples qui marchent bien :**

| Envie                     | Exemple                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------ |
| Découvrir selon tes goûts | « J'adore Radiohead et Massive Attack, fais-moi découvrir 10 artistes moins connus » |
| Des deep cuts             | « Quels sont les meilleurs morceaux méconnus de Fleetwood Mac ? »                    |
| Explorer un genre         | « Explique-moi le shoegaze avec 3 albums pour commencer »                            |
| Une ambiance              | « 15 titres chill pour travailler, sans rap, plutôt années 90 »                      |
| Comprendre                | « Quelle différence entre la house et la techno ? »                                  |
| Comparer                  | « Qu'ont en commun Daft Punk et Justice ? »                                          |
| Continuer                 | « Encore 5 comme le deuxième », « Moins connus s'il te plaît »                       |

Deep Cut se souvient des 20 derniers messages de la conversation.

**Les titres sont branchés sur Spotify.** Quand Deep Cut te recommande des morceaux, il les
cherche un par un dans Spotify et les affiche sous sa réponse, avec la pochette, l'album et la
durée :

- **▶** lance le titre, **+** l'ajoute à ta file d'attente ;
- **▶ Tout écouter** lance le premier et met les autres dans la file ;
- **+ Tout ajouter à la file** ajoute toute la liste à la suite de ce que tu écoutes.

Si un titre proposé par l'IA n'existe pas sur Spotify, il est simplement écarté (la liste
« Introuvables sur Spotify » te le dit) : Deep Cut ne le remplace jamais par un autre morceau.

**Deep Cut apprend tes goûts.** Il tient un **journal de tes écoutes** : chaque titre écouté
plus de 30 secondes est noté (sur ton ordinateur uniquement). Il lit aussi ta bibliothèque
(artistes suivis, albums sauvegardés). À chaque question, l'IA reçoit un petit résumé déjà
calculé : tes tops, le titre en cours, les artistes que tu connais déjà. Exemples :

- « Fais-moi découvrir 10 artistes que je ne connais pas encore » (ceux de ta bibliothèque et
  de ton journal sont exclus) ;
- « Qu'est-ce que j'écoute le plus en ce moment ? » ;
- « Plus comme ce que j'écoute là ».

Le bouton **📊** en haut du panneau montre tout ce que Deep Cut sait : ton journal, tes tops,
le nombre d'artistes connus. Le journal commence vide et s'enrichit à mesure que tu écoutes ;
**Effacer mon journal** le remet à zéro.

> Pourquoi un journal ? Spotify ne donne plus tes « tops » aux extensions (son API répond
> « trop de requêtes »). Deep Cut les calcule donc lui-même, à partir de ce que tu écoutes.

**Ce qu'il ne sait pas encore faire :**

- _(plus rien d'important : les playlists sont arrivées, voir ci-dessous !)_
- **Garder la conversation** après un redémarrage de Spotify.

### Graphiques 📈

Demande par exemple « Montre-moi mes top artistes du mois en graphique », « À quelles heures
j'écoute le plus ? » ou « Combien j'ai écouté ces deux dernières semaines ? ». L'IA choisit le
graphique, et **c'est Deep Cut qui le dessine avec tes vraies données** : l'IA ne fournit
jamais les chiffres. L'écran **📊** montre aussi ces graphiques.

### Créer une playlist 💾

Sous chaque liste de titres, **💾 Créer une playlist** ouvre un aperçu :

- le **nom** est proposé par l'IA (tu peux le changer) ;
- **décoche** les titres que tu ne veux pas ;
- **Créer la playlist** : elle apparaît en haut de ta bibliothèque, et **Ouvrir la playlist**
  t'y emmène. Rien n'est créé sans ton clic.

Exemples : « Une playlist de 25 titres pour courir, énergie croissante », « Une playlist
rock indé des années 2000 que je ne connais pas ».

### Clic droit : « Deep Cut : plus comme ça »

Fais un **clic droit** sur un titre ou un artiste n'importe où dans Spotify, puis choisis
**Deep Cut : plus comme ça**. Le panneau s'ouvre et Deep Cut te propose des morceaux dans le
même esprit (ou des artistes proches), surtout d'artistes que tu ne connais pas encore.

### Personnaliser l'orbe 🎨

Le bouton **🎨** en haut du panneau ouvre la personnalisation, avec un aperçu en direct :

- **Icône** : l'orbe d'origine, un **chat 8-bit**, une note 8-bit, un cœur 8-bit ou un vinyle ;
- **Couleur** : celle de ton thème Spotify, une couleur toute prête ou n'importe laquelle
  (le dernier carré ouvre un sélecteur) ;
- **Animation** : **réagit à la musique** (bouge seulement quand ça joue : le chat danse, le
  vinyle tourne), **toujours animée** ou **fixe**.

Tout s'applique tout de suite et reste enregistré. **Revenir à l'orbe d'origine** annule tout.

## 6. C'est vraiment gratuit ?

Oui. La clé créée sur Google AI Studio utilise **l'offre gratuite de l'API Gemini** :

- **pas de carte bancaire**, et un simple compte Google suffit ;
- un **nombre de requêtes limité par jour**. Quand la limite est atteinte, Deep Cut affiche
  « Limite de requêtes atteinte » : rien n'est facturé, il suffit d'attendre ;
- tu ne peux être débité que si tu actives toi-même la facturation sur ton projet Google
  (« Set up billing » / « Upgrade »). Ne clique pas dessus si tu veux rester gratuit ;
- en contrepartie, **Google peut utiliser tes messages** pour améliorer ses produits (et ils
  peuvent être relus par des humains) : n'y écris pas d'informations personnelles.

Les abonnements (Google AI Pro, ChatGPT Plus, Claude Pro ou Max) ne s'appliquent pas aux
applications externes comme Deep Cut, et ne sont pas nécessaires. Les API d'OpenAI (ChatGPT) et
d'Anthropic (Claude) sont payantes à l'usage ; Gemini est la seule option gratuite intégrée pour
l'instant.

**« Les serveurs de l'IA sont saturés »** : sur l'offre gratuite, Google est parfois débordé.
Deep Cut passe alors tout seul sur un autre modèle Gemini, ou sur Groq si tu l'as ajouté en
secours (le plus efficace) ; une petite note sous la réponse indique qui a répondu. Si le
message s'affiche quand même, attends une minute ou choisis un autre modèle dans le menu.

**Groq** (secours) est gratuit aussi : environ 30 requêtes par minute et 1 000 par jour, sans
carte bancaire.

Les conditions exactes (limites, pays) peuvent évoluer : la page « Pricing » de la
documentation de l'API Gemini fait foi.

## 7. Dépannage

| Problème                                            | Solution                                                                                                            |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Spicetify (et l'orbe) ont disparu                   | Spotify s'est mis à jour : ferme-le et lance `spicetify backup apply`                                               |
| `spicetify apply` parle de « backup » ou de version | `spicetify backup apply`, sinon `spicetify restore backup apply`                                                    |
| Version de Spotify non prise en charge              | `spicetify upgrade`, puis `spicetify backup apply`                                                                  |
| `spicetify` ou `npm` « n'est pas reconnu »          | Ferme et rouvre PowerShell ; sinon réinstalle Spicetify ou Node.js                                                  |
| L'orbe n'apparaît pas                               | Vérifie `spicetify config extensions` (doit lister `deep-cut.js`) puis `spicetify apply`                            |
| « Clé API refusée »                                 | Recopie la clé en entier depuis AI Studio                                                                           |
| « Limite de requêtes atteinte »                     | Limite gratuite : attends quelques minutes, ou le lendemain                                                         |
| « Les serveurs de l'IA sont saturés »               | Google est débordé : attends une minute ou change de modèle (menu **Modèle**)                                       |
| « Impossible de joindre le service d'IA »           | Vérifie ta connexion internet                                                                                       |
| « Impossible de chercher dans Spotify »             | Lance `spicetify apply` (Spicetify relit alors la recherche interne de ta version de Spotify), puis relance Spotify |

Pour un problème plus précis, ouvre la console de Spotify et regarde les lignes rouges qui
commencent par `[Deep Cut]` :

```powershell
spicetify enable-devtools
```

puis **Ctrl+Shift+I** dans Spotify, onglet **Console**. Tape `DeepCut.diagnose()` puis Entrée :
Deep Cut affiche un rapport (version de Spotify, recherche utilisée, journal, IA connectées,
jamais tes clés) à copier pour signaler un problème.

## 8. Mettre à jour ou désinstaller

**Mettre à jour** : retélécharge le ZIP depuis GitHub, puis dans le nouveau dossier :

```powershell
npm install
```

```powershell
npm run install-local
```

```powershell
spicetify apply
```

Ta clé reste enregistrée : pas besoin de te reconnecter.

**Désinstaller Deep Cut** :

```powershell
spicetify config extensions deep-cut.js-
```

```powershell
spicetify apply
```
