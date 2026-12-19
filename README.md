<div align="center">

# Anatomie d'une montre mécanique

**Démontez une montre automatique dans votre navigateur, et regardez-la battre.**

<a href="https://montre-mecanique.vercel.app">
  <img src="docs/demo.webp" width="860" alt="La montre se retourne, son boîtier s'efface, puis le mouvement s'éclate pièce par pièce le long de son axe">
</a>

### [▶ Ouvrir la démo](https://montre-mecanique.vercel.app)

![Three.js](https://img.shields.io/badge/Three.js-0.187-0b1d44?logo=threedotjs&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-no_framework-f2c14e?logo=javascript&logoColor=black)
![Build](https://img.shields.io/badge/Build-web-3fd6c2)

<sub>🇬🇧 An interactive 3D teardown of an automatic watch: wind it, explode it, slow it down to see the escapement work. Interface in French.</sub>

</div>

---

Comment un ressort enroulé dans un tambour d'à peine plus d'un centimètre peut-il donner l'heure pendant 42 heures ? Ce site répond en huit chapitres, avec une montre de **38 pièces** que l'on peut faire tourner, éclater, ralentir, accélérer et dérégler.

**Aucun fichier 3D dans ce dépôt.** Chaque dent, chaque pont, chaque spire du ressort est calculée en JavaScript au chargement de la page.

## Au cœur du tic-tac

<img src="docs/echappement.webp" width="800" alt="Échappement à ancre suisse au ralenti : la roue avance d'une demi-dent à chaque bascule de l'ancre">

Dans la vraie montre, cette scène se joue six fois par seconde. Le site la ralentit jusqu'à ×1/40 et les phases s'affichent en direct : repos, dégagement, impulsion, chute, verrouillage.

## À essayer en premier

1. **Retirez l'ancre** (chapitre *Transmission*). Plus rien ne freine le rouage : une réserve pleine de 42 heures se vide en six secondes environ.
2. **Remontez la montre** en faisant glisser la couronne de bas en haut. Le ressort s'enroule autour de son arbre et le cliquet claque.
3. **Déréglez-la** avec la raquette (chapitre *Balancier*), passez en ×3600 et regardez l'écart avec l'heure exacte se creuser.
4. **Activez le son.** Le tic, le tac et le cliquet sont synthétisés, sans aucun fichier audio.

## Visite guidée

<table>
  <tr>
    <td width="50%"><img src="docs/energie.webp" alt="Le barillet, le ressort moteur et la couronne"><br><b>① Le barillet</b><br>La source d'énergie</td>
    <td width="50%"><img src="docs/rouage.webp" alt="Les roues du rouage de finissage"><br><b>② La transmission</b><br>Du barillet à l'échappement</td>
  </tr>
  <tr>
    <td><img src="docs/balancier.webp" alt="Le balancier doré et son spiral"><br><b>④ Le balancier-spiral</b><br>La référence de temps, à 3 Hz</td>
    <td><img src="docs/minuterie.webp" alt="Les aiguilles et les roues de la minuterie"><br><b>⑤ La minuterie</b><br>Des minutes aux heures</td>
  </tr>
</table>

Le chapitre ③ est l'échappement, juste au-dessus. Les cinq sous-systèmes forment une chaîne, avec une boucle qui fait tout l'intérêt de la mécanique :

```mermaid
flowchart LR
    B["① Barillet"] --> T["② Transmission"]
    T --> E["③ Échappement"]
    E -- impulsions --> O["④ Balancier"]
    O -. rythme .-> E
    T --> M["⑤ Minuterie"]
    M --> A["Aiguilles"]
```

<details>
<summary><b>Voir l'interface complète</b></summary>
<br>
<img src="docs/interface.webp" alt="Interface : chapitres à gauche, vue éclatée à droite, commandes de vitesse et de remontage en bas">
</details>

## Sous le capot

- **Les rouages s'engrènent vraiment.** Les nombres de dents fixent les rapports et les positions des axes : 75/10, 80/10, 75/10 puis 72/6. Les aiguilles se déduisent de l'angle de la roue d'échappement.
- **L'ancre suit la géométrie.** Sa position vient de la cheville du balancier dans la fourchette, pas d'une animation enregistrée.
- **Les ressorts se déforment à chaque image**, aussi bien le ressort moteur que le spiral.
- **Les pièces squelettées naissent de champs de distance signés**, dont on extrait les contours avant de les extruder.
- **Les textures sont procédurales** : grain sablé, brossage soleillé, graduation du cadran.

| Fichier | Rôle |
|---|---|
| [`js/core.js`](js/core.js) | Cotes du mouvement, nombres de dents, registre des pièces |
| [`js/geometry.js`](js/geometry.js) | Engrenages, ponts, vis, rubis |
| [`js/springs.js`](js/springs.js) | Ressort moteur et spiral déformables |
| [`js/movement.js`](js/movement.js) | Assemblage du mouvement |
| [`js/watch.js`](js/watch.js) | Boîtier, cadran, verre et bracelet |
| [`js/materials.js`](js/materials.js) | Matières et textures |
| [`js/sim.js`](js/sim.js) | Simulation : balancier, ancre, rouage, réserve de marche |
| [`js/audio.js`](js/audio.js) | Sons synthétisés avec Web Audio |
| [`js/chapters.js`](js/chapters.js) | Textes et cadrages des chapitres |
| [`js/labels.js`](js/labels.js), [`js/ui.js`](js/ui.js) | Étiquettes, commandes et lectures en direct |
| [`js/main.js`](js/main.js) | Rendu, caméra, interactions et boucle principale |

## Lancer en local

Rien à installer ni à compiler, il suffit d'un serveur de fichiers :

```bash
git clone https://github.com/arthurmath/montre-mecanique.git
cd montre-mecanique
python3 -m http.server 8123
```

Ouvrez ensuite <http://localhost:8123>. Three.js et la police viennent d'un CDN : il faut donc une connexion internet.

**Raccourcis :** <kbd>←</kbd> <kbd>→</kbd> pour changer de chapitre, <kbd>Échap</kbd> pour fermer une fiche. Chaque chapitre a son adresse, par exemple [`#echappement`](https://montre-mecanique.vercel.app/#echappement).

## Fidélité du modèle

La montre s'inspire de la Copilote 308G161 de Pierre Lannier et de son mouvement Seagull TY2809. C'est un modèle pédagogique, pas un plan de fabrication : la simulation est cinématique, la courbe de couple est simplifiée et la masse oscillante n'est pas animée. Projet indépendant, sans lien avec ces marques.

---

<div align="center">

Si la mécanique vous a plu, une ⭐ aide d'autres curieux à la trouver !

</div>
