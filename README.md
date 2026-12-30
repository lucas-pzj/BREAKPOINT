# BREAKPOINT

[**Jouer à BREAKPOINT**](https://lucas-pzj.github.io/BREAKPOINT/) · Tourne ton téléphone en paysage dès l’accueil. La sauvegarde reste dans le navigateur utilisé, à la même adresse.

<img src="dist/assets/cover.webp" width="300" alt="Jaquette de BREAKPOINT">

## Version 24 · Sous les projecteurs

Dans **Réglages → Qualité graphique**, choisis **Standard** ou **Élevée** avant le combat. Les deux modes WebGL utilisent les couleurs de ton organisation. Le mode **Économie** garde les matériaux simples et le public en arrière-plan.

1. Les huit rampes partagent une géométrie instanciée pour 80 LED en Standard ou 144 en Élevée.
2. Des textures procédurales de rugosité et de relief distinguent le grain du cuir et la trame du tapis. Les pommettes, le contour de la bouche et les muscles du dos ont été remodelés.
3. Une carte d’environnement fixe reproduit les reflets des lumières sur les gants et la peau. La brillance suit la transpiration enregistrée pendant le combat.
4. Des halos additifs simulent le bloom autour des rampes.
5. Seize faisceaux translucides simulent la lumière volumétrique derrière le grillage et réagissent au combat.
6. La courbe de rendu ACES comprime les hautes lumières. Les commandes et les jauges gardent leurs couleurs.

Les halos et les faisceaux sont des approximations conçues pour le mobile. Le rendu de secours sans WebGL conserve son propre éclairage.

## Version 23 · Le ralenti du KO

Après un KO debout, touche **Revoir le KO · Auto** sur l’écran de résultat. La caméra se rapproche du coup décisif, suit le combattant qui tombe et ralentit à nouveau au contact du tapis. Le jab, le crochet et le high kick produisent des rotations différentes selon la puissance et la direction du coup. La proximité de la cage limite la rotation.

- Touche **Auto** pour passer à **× 0,5**, puis **× 0,25**, **× 1** et revenir en automatique.
- **Impact** met le ralenti en pause juste après le coup. Fais glisser le curseur pour examiner la chute, puis appuie sur **Lire** pour reprendre.
- **Zoom** remplace le suivi automatique par un cadrage serré. **Large** rétablit le suivi si la vitesse est sur **Auto**.

## Version 22 · Le combat au sol

Dans **Entraînement → Départ**, choisis le contrôle latéral dessus ou dessous, le triangle depuis la garde ou la défense contre un triangle.

- **Contrôle latéral** — En demi-garde dessus, touche **Redresse** puis **Latéral**. Pour aller directement en montée, touche **Passe** sans te redresser.
- **Americana** — Depuis le contrôle latéral dessus, place deux frappes nettes puis touche **Americana** (U au clavier, RB sur Xbox).
- **Triangle** — En garde fermée dessous, place deux frappes nettes. **Triangle** remplace alors **Pont** (I au clavier, Y sur Xbox).

En attaque comme en défense, réussis au moins deux des trois commandes affichées avant que leur barre ne se vide. Le jeu indique chaque réussite et chaque erreur.

## Version 21 · Soir de combat

Dans **Carrière → Vestiaire → Show**, choisis ton entrée et ta célébration debout. Teste les deux avec **Entrée** et **Victoire**, ajuste l’angle, puis appuie sur **Enregistrer**.

- Quatre entrées sont disponibles. Salue les tribunes, monte la garde, ouvre les bras ou porte le poing sur le cœur.
- Trois gestes rejoignent les quatre célébrations existantes. Tu peux tendre l’oreille au public, croiser les poings ou saluer les spectateurs après une victoire debout.
- Pendant la marche vers la cage, la caméra suit le combattant depuis le tunnel éclairé. Le bandeau indique sa meilleure statistique. Le face-à-face compare les cinq notes des deux adversaires et le résultat affiche le portrait du vainqueur.

Pour voir les deux entrées, sélectionne **Réglages → Avant-combat → Complet**. Le bouton **Passer** reste disponible et le sparring démarre sans présentation.

## Version 20 · Les frappes au vestiaire

Dans **Carrière → Vestiaire → Frappes**, regarde ton combattant enchaîner un jab, un crochet et un high kick. Tu peux aussi ouvrir **Personnaliser** pendant la création de ta carrière.

- Choisis **Combo** ou travaille un seul geste parmi le jab, le crochet, le crochet au foie, le low kick et le high kick.
- Appuie sur **Impact** pour figer le mouvement au moment du contact, puis déplace le curseur **Angle de vue**. **Lecture** relance le mouvement et le bouton de vitesse alterne entre le ralenti et la vitesse normale.
- **Retour** rétablit l’angle du vestiaire. L’aperçu ne consomme ni énergie ni séance de camp. **Enregistrer** conserve tes choix d’apparence.

Les 16 modèles 3D ont été retravaillés au niveau du visage, des cheveux et de la musculature. En combat, les cinq disciplines ont chacune leur garde. Observe les appuis, la rotation des hanches et la remontée de l’épaule sur le jab. Les ralentis reproduisent ces mouvements et la caméra se rapproche quand les deux adversaires réduisent la distance.

## Version 19 · Calendrier et Hall of Fame

Dans **Carrière → Calendrier**, la simulation commence le 2 janvier 2027, à 21 ans. Une carrière importée garde ses résultats et son contrat. Les dates commencent à la V19. Chaque combat avance de 12 semaines. Entre deux contrats, tu peux passer 26 semaines sans gagner de séances supplémentaires.

- Dès 35 ans, chaque année coûte un point de cardio en combat, avec un maximum de dix. Les statistiques d’entraînement restent intactes.
- Les adversaires partent à 40 ans. Les recrues utilisent les modèles existants avec une nouvelle identité et leur propre classement. Les anciennes rivalités restent dans **Relève du circuit**.
- Après au moins un combat et sans contrat en cours, tu peux confirmer ta retraite définitive. **Palmarès → Hall of Fame** conserve ton bilan, tes fans, tes titres et tes records dans ce navigateur. Remplacer directement une carrière ne l’inscrit pas au Hall of Fame.

## Version 18 · Double champion

Ouvre **Carrière → Catégories** entre deux contrats. Chaque catégorie garde son bilan, son classement et sa progression dans chaque organisation. Le solde, le camp, les fans, les rivalités et le niveau du circuit restent communs.

- Gagne deux combats dans la même catégorie et la même organisation pour accéder au titre. Détiens deux ceintures de la même organisation dans deux catégories pour devenir double champion.
- Ouvre **Mes ceintures** pour retrouver les règnes, les séries de défenses et les records. Une défense perdue coûte la ceinture. Une victoire dans cette catégorie et cette organisation te donne une nouvelle chance.
- Si la pesée retire le titre de l’affiche, le combat ne compte pas comme défense. La ceinture reste acquise.
- Les titres et résultats antérieurs à la V18 sont rattachés à la catégorie d’origine. Les compteurs de défenses commencent à la V18.

## Version 17 · La pesée

Dans **Carrière**, le contrat indique le poids prévu. Termine la conférence facultative avant de valider la pesée. La validation verrouille le contrat. Les chiffres et les règles de poids sont propres au jeu.

- **Dans la limite** · Valide directement sans pénalité.
- **Au-dessus** · Réserve une séance gratuite disponible ou ajuste le camp sans frais avec −3 de cardio pour ce combat uniquement.
- **Dépassement accepté** · Tu combats en trois rounds, sans titre en jeu. La bourse de victoire ou de défaite baisse de 20 %. Les primes et les ceintures déjà acquises sont conservées.

Au **face-à-face**, ton attitude change les fans, la tension ou la puissance de frappe adverse. Le jeu enregistre chaque choix. Consulte ensuite le bilan du camp, les finances et l’historique des duels.

## Version 16 · Dernier mot

Dans **Carrière**, signe un contrat et ouvre **Conférence de presse**. La première réponse verrouille le contrat. Ton rival réagit selon son style et vos précédents duels. Tu peux fermer le micro et retrouver **Dernier mot** sur le contrat avant de combattre.

- **Poignée de main** · +45 fans et −15 de tension.
- **Provocation** · +20 de tension et +2 de cardio adverse, dans les limites de 100 et 99.
- **Défi du premier round** · +150 fans si tu gagnes avant la limite au premier round, −60 sinon. Ce pari se cumule avec la promesse de finish.

Dans **Réseau → Rivalités → Historique des duels**, consulte les six dernières rencontres enregistrées par rival. Les bilans antérieurs restent acquis. Les détails commencent avec la V16.

## Version 15 · Appuis et impacts

En entraînement, avance, recule et tourne autour du partenaire. Le pied d’appui reste posé pendant que l’autre revient en garde. Quand le cardio baisse, les mains descendent au repos. La garde manuelle reste disponible.

Sur un impact à la tête, le buste suit le mouvement de la mâchoire avec un léger décalage. En cas de KO, la zone touchée, la direction du coup et la proximité de la cage modifient la chute. Utilise le ralenti pour revoir la séquence.

## Version 14 · Soir de combat

Dans **Combat rapide → Organisation**, compare l’UFC (Nuit rouge), le PFL (Glace) et le RIZIN (Tokyo néon). Les organisations du catalogue se partagent huit ambiances originales. Les combats pour le titre en carrière ajoutent des touches dorées. La géométrie de la cage reste identique.

Le public réagit aux frappes, aux projections, aux soumissions et aux dix dernières secondes. Les mouvements des tribunes suivent le ralenti et se figent si l’option système de réduction des animations est active.

## Version 13 · Vestiaire 3D

Dans **Créer ma carrière → Personnaliser** ou **Carrière → Vestiaire**, choisis ton visage, ta carrure, ta coiffure et les couleurs de ton équipement. Place un double anneau, des chevrons ou une manchette sur un bras ou les deux. Fais tourner le modèle et utilise **Zoom** pour inspecter les détails.

Dans **Tenue**, sélectionne une célébration puis touche **Tester la victoire**. Les quatre animations s’appliquent aux victoires debout. **Enregistrer** conserve les choix, fermer le vestiaire les annule. Les changements concernent le modèle 3D et préservent les statistiques et le portrait de la fiche.

## Version 12 · Trois juges

Consulte **Cartes des juges** entre les rounds, sur l’écran du résultat ou dans **Palmarès**. Les trois juges pondèrent différemment les impacts, le volume de frappes et la lutte. Déplie une reprise pour examiner ses statistiques. Seuls les rounds terminés au gong sont notés. Les anciens résultats restent disponibles sans carte rétroactive.

Le verdict dépend des totaux de chaque juge. Une victoire peut être unanime, partagée ou majoritaire. BREAKPOINT utilise une règle maison si aucun coin ne gagne deux cartes. Une prolongation de 30 secondes est ajoutée et renouvelée si nécessaire, y compris en tournoi.

## Version 11 · Médecin de cage

À mesure que les frappes passent la garde, les deux côtés du visage évoluent séparément. La sueur augmente avec la durée et les efforts. Le bilan en pause et à la fin du combat détaille les marques visibles.

Un œil très atteint déclenche un examen automatique avec arrêt du chrono et gros plan en 3D. Le médecin autorise la reprise ou met fin au combat par TKO. Les seuils sont des règles fictives du jeu. L’entraînement reste libre. Entre deux rounds, le soin **Visage** diminue les gonflements et traite les arcades.

## Version 10 · Adversaires et conseils du coin

Les cinq styles ont leurs propres distances, enchaînements et choix de lutte. Les adversaires peuvent amorcer un jab sans toucher, interrompre une série et reculer pour reprendre leur souffle. Le niveau change notamment leur délai de réaction et la fréquence des enchaînements.

En combat rapide, en tournoi et en carrière, l’adversaire tient compte de tes huit derniers gestes debout et du temps passé en garde haute. Cette mémoire disparaît à la fin du combat. Ouvre **Pause** ou attends la fin du round pour lire le conseil de ton coin. Le partenaire d’entraînement garde ses exercices guidés.

## Version 9 · Frappes et KO

Le pied d’appui pivote avant l’extension d’un kick. Sur un crochet, la main libre protège la tempe. Le recul dépend du coup et de son angle, avec un appui de rattrapage. Une garde réussie amortit le choc.

Les KO debout utilisent des animations articulées selon la zone touchée et la proximité de la cage. Le ralenti reprend le mouvement enregistré et indique la zone du KO ou la chute contre la cage. Les dégâts de base et les coûts en endurance restent identiques.

## Version 8 · Soir de combat

Chaque duel en combat rapide, tournoi ou carrière commence par deux entrées en 3D, puis un face-à-face qui compare les cinq aptitudes. Les combattants ont de nouveaux détails sur le visage, le buste, les gants et le short. Le chrono et le ralenti démarrent après la présentation.

Touche **Passer**, appuie sur **Espace** ou **Entrée**, ou utilise **A** sur une manette Xbox. Dans **Réglages → Avant-combat**, choisis la présentation complète, le face-à-face seul ou la désactivation. La réduction des animations privilégie le face-à-face par défaut. L’entraînement démarre directement.

## Version 7.2 · Paysage uniquement

Le jeu demande le mode paysage à l’installation et au passage en plein écran. Quand le navigateur laisse la rotation libre, un écran d’attente bloque les commandes en portrait. Si nécessaire, désactive le verrouillage de la rotation sur ton téléphone.

En combat, repasse en paysage puis touche **Reprendre**. Le chrono et les actions restent suspendus pendant la rotation. En ralenti, touche **Lire**. Les menus et les résultats ouverts restent en place. Les commandes de la V7.1 conservent la protection contre le zoom au double appui.

## Version 7 · Road to Glory

Depuis **Créer ma carrière**, choisis ton portrait et ouvre **Personnaliser** pour régler le teint, la coiffure, la barbe, la carrure et la tenue. Fais pivoter le modèle 3D avant de l’enregistrer. Tu peux aussi modifier ton apparence en cours de carrière dans **Vestiaire**. Le portrait reste fixe.

Pour ton premier combat, ouvre **Finances** et signe avec Premier Round. Tu toucheras 90 € par combat pendant trois combats. Reviens au camp, sélectionne une offre à 400 € et choisis ta formule.

| Contrat à 400 € | Victoire | Défaite |
| --- | ---: | ---: |
| Équilibré | 400 € | 100 € |
| Garantie | 320 € | 240 € |
| Tout pour la gagne | 560 € | 0 € |

- **Conférence de presse** — Répondre aux journalistes verrouille le contrat. Si tu promets un finish à 400 € de base et gagnes avant la limite, tu ajoutes 200 € et 200 fans. Sinon tu perds 50 fans sur le bilan du combat. Une provocation augmente le cardio adverse et la tension.
- **Équipe** — Le Club du Rhône, à Romans-sur-Isère, est gratuit. Cinq coachs spécialisés donnent +4 au lieu de +2 dans leur discipline. Les frais d’inscription sont prélevés à chaque changement de salle.
- **Réseau** — Publie une séance entre deux combats. Retrouve tes rivaux, consulte votre bilan et propose une revanche dans l’organisation de votre dernière rencontre.
- **Classement** — Le classement simulé de la catégorie comprend 12 combattants ou 4 combattantes, dont ton personnage. Les points changent selon le niveau des adversaires et les combats simulés entre les autres membres. Les victoires continuent de débloquer les circuits.
- **Finances** — Les 30 dernières opérations détaillent les revenus, les primes, les frais de salle et les séances payantes. Deux sponsors supplémentaires se débloquent à 500 et 1 500 fans.

Les coachs, salles, sponsors, publications et classements sont fictifs. L’ancienne sauvegarde V6 du même navigateur et de la même adresse conserve son solde, ses titres et le contrat signé. Le classement initial et le nombre de fans tiennent compte du bilan antérieur. Les rivalités et les nouvelles opérations commencent en V7.

## Version 6 · Clinch et combat au sol

Dans **Entraînement**, choisis l’un des huit départs. Pour tester un enchaînement complet, sélectionne **Clinch au grillage**, projette avec U, place un direct puis un coup de marteau et lance la kimura avec U. Le menu Pause permet de recommencer l’exercice ou de revoir les échanges.

| Situation | Clavier | Manette Xbox |
| --- | --- | --- |
| Entrer en clinch au contact | Espace + U | LB + RB |
| Pousser vers le grillage | Avancer ou L | Stick vers la droite ou X |
| Coup court, genou, frappe au corps | J, K, O | A, B, RT |
| Projeter en clinch ou inverser le contrôle | U | RB |
| Sortir du clinch ou bloquer une transition signalée | E | LT |
| Direct, marteau, frappe aux côtes au sol | J, K, O | A, B, RT |
| Passer ou récupérer la garde | L | X |
| Se redresser au-dessus ou faire un pont en dessous | I | Y |
| Tenter une soumission au-dessus ou renverser en dessous | U | RB |
| Se relever en position dominante ou depuis la garde fermée | E | LT |

- Au contact, la lutte seule engage le clinch si ton adversaire est proche de la cage. Sinon, elle déclenche un balayage. En clinch, une projection contre le grillage mène à la demi-garde. Au centre, tu arrives en garde fermée.
- Au-dessus, passe de la garde fermée à la demi-garde puis à la montée. Te redresser rend tes frappes plus puissantes et t’expose aux renversements. En dessous, si le combattant en montée reste bas, fais un pont pour récupérer la demi-garde avant de tenter le renversement.
- Après deux frappes nettes en position dominante, tente une kimura en demi-garde ou un étranglement bras-tête en montée. Le bouton éclairé indique la commande du moment. La première lettre correspond au clavier et la deuxième à la manette. Sur téléphone, touche directement ce bouton. Réussis au moins deux temps sur trois pour finir ou défendre la prise.
- Hors entraînement, douze secondes sans action en lutte déclenchent une séparation. Le palmarès précise la prise gagnante et les statistiques détaillent le temps de contrôle, les frappes au sol, les passages, les renversements et les défenses.

## Version 5 · Frappes et ralenti interactif

- Les bras et les jambes suivent les mouvements des articulations avec un maillage continu. Les visages réagissent à l’effort, à la fatigue et aux frappes.
- Observe la rotation des épaules pendant le crochet, le pivot du pied d’appui sur les kicks et le retour en garde. Un low kick fait fléchir la jambe avant. Les coups au corps font plier le buste. La tête tourne sous un crochet et la garde absorbe une partie du choc.
- En entraînement, mets le jeu en pause et choisis **Revoir les échanges**. Après un combat, sélectionne **Revoir le final**. La mémoire conserve jusqu’à 4,25 secondes du round en cours.
- Appuie sur **Impact** pour arrêter la lecture juste après la dernière frappe reçue ou bloquée. Appuie à nouveau pour remonter aux précédentes. Fais glisser le curseur pour choisir un instant précis. **Zoom** rapproche la caméra et **Large** rétablit le cadrage.
- Le bouton de vitesse alterne entre × 0,5, × 0,25 et × 1. **Retour** ramène à la pause du sparring. **Reprendre** relance la séance sans changer les dégâts ni le cardio. Le ralenti reste en mémoire locale pendant la séance.

## Version 4 · Déplacements à 360°

- Sur téléphone, glisse le pouce sur le joystick de gauche. Vers la droite, tu avances. Vers la gauche, tu recules. Vers le haut ou le bas, tu tournes autour de ton adversaire. Une diagonale combine les deux mouvements. La caméra garde ton combattant à gauche.
- Sur le radar, tu es en jaune et ton adversaire en bleu. Surveille la distance et la portée des coups. Quand « Grillage » apparaît, un pas de côté peut te permettre de te dégager.
- Quand ton adversaire arme un jab, sors de sa trajectoire. Si le coup passe à côté alors que tu es à portée, tu as 0,52 s pour déclencher un contre. Les coups circulaires couvrent plus de largeur.
- Retrouve la distance parcourue et les sorties d’axe dans les statistiques du combat. Le ralenti conserve les changements d’angle de la caméra.

## Version 3 · Body & Damage

- Surveille les trois jauges orange sous les noms. Les dégâts à la tête augmentent la puissance des prochaines frappes reçues au visage. Les dégâts au corps ralentissent le retour du cardio et ceux aux jambes limitent les déplacements.
- Utilise la lutte au contact pour balayer ton adversaire (15 points de cardio). Avec un peu de recul, tu attaques ses deux jambes pour une projection plus puissante (20 points). Trop loin, la tentative échoue.
- Entre les rounds, le choix **Santé** rend 15 points de vie. Un soin ciblé en rend 9 et enlève jusqu’à 20 points de dégâts sur la zone choisie.
- En carrière, le style de ton adversaire détermine ton objectif. Le réussir rapporte 25 % de la prime de victoire, même en cas de défaite.
- Si une zone termine le combat avec au moins 32 points de nouveaux dégâts, la plus touchée en conserve une partie pour le prochain combat. Récupère au camp pour une séance ou 1 000 € si les deux séances gratuites sont épuisées. Les sauvegardes V1 et V2 restent compatibles dans le même navigateur à la même adresse.

## Version 2

Esquive un coup à la tête juste avant l’impact et déclenche ta riposte dans les 0,69 s pour gagner 40 % de puissance sur cette frappe. Les coups au corps, les low kicks et la lutte passent sous l’esquive. Un crochet au foie traverse la garde, coûte 17 points de cardio à l’adversaire et retarde sa récupération.

Le bouton **Revoir le final** rejoue jusqu’aux 4,25 dernières secondes du combat à mi-vitesse. Les images sont reconstituées en mémoire et disparaissent à la sortie du combat. La sauvegarde locale de la V1 est conservée à la même adresse dans le même navigateur.

Jeu de MMA indépendant signé CVG en français, jouable en solo sur téléphone et ordinateur. Les données de carrière sont stockées dans le navigateur, par adresse du jeu. Tous les visuels, sons, modèles et scripts nécessaires sont inclus.

## Lancer le jeu

Ouvrir dist/index.html dans un navigateur moderne ou, à la racine du dépôt, lancer `python3 -m http.server 8000 --directory dist` et ouvrir http://localhost:8000. Pour un hébergement statique, servir le contenu de dist à la racine. Aucune étape de compilation.

## Jouer

- Combat rapide. Choisir deux athlètes, une organisation, la catégorie, le niveau et le nombre de rounds.
- Carrière Road to Glory. Choisir une identité et une spécialité. Le camp offre deux séances par combat. Gagner deux fois dans une organisation donne accès à son combat de championnat. Les paliers suivants se débloquent à 2, 4, 7 et 10 victoires.
- Tournoi. Trois tours à élimination directe. Les autres rencontres sont simulées.
- Entraînement. Suivre sept consignes avec un partenaire qui déclenche un high kick pour travailler l’esquive.

| Action | Clavier | Manette Xbox |
| --- | --- | --- |
| Reculer, avancer | ← / → ou Q / D | Stick gauche ou croix, axe horizontal |
| Tourner dans un sens ou dans l’autre | ↑ / ↓ ou Z / S | Stick gauche ou croix, axe vertical |
| Jab, crochet | J, K | A, B |
| Low kick, high kick | L, I | X, Y |
| Crochet au foie | O | RT |
| Esquive haute | E | LT |
| Lutte, inversion, soumission | U | RB |
| Garde | Espace maintenu | LB |
| Pause | Échap | Menu |

La garde dépense du cardio. La décision utilise les scores par round, puis la santé et les touches pour départager. La manette doit être compatible avec l’API Gamepad du navigateur.

## Code et données

- dist/menu.js gère les menus, la sauvegarde, le camp et les tournois.
- dist/career.js gère la carrière, les contrats, les finances, les classements et le vestiaire.
- dist/grappling.js gère les contrôles au corps à corps, les positions au sol, les soumissions et les exercices.
- dist/fight.js contient la simulation en temps réel, l’IA, le score, les contrôles et les résultats.
- dist/scene.js construit la cage et les personnages articulés. WebGL est prioritaire avec rendu logiciel de secours.
- dist/promos.js contient 655 entrées. Chaque ligne de données contient le nom, le code pays, la ville de jeu, le niveau, la mention historique éventuelle, l’URL source et la zone.
- dist/assets contient les fichiers de jeu et les licences de Three.js et des polices Inter, Barlow Condensed et Oswald.

Le catalogue de 124 pays et territoires réunit des promotions, ligues et séries de galas, y compris amateurs et historiques. Il n'est pas exhaustif. La présence d'un nom ne garantit pas une activité actuelle. Les noms appartiennent à leurs titulaires. Les personnages, lieux de combat choisis, contrats, règles et niveaux sont fictifs. Aucune affiliation officielle.

Les visuels de menu, les portraits et le public sont des créations générées pour le jeu. Les effets et la musique instrumentale ont été générés avec Sound. Les modèles en combat sont procéduraux et stylisés.


## Test

Exécuter `node tests/simulation.cjs` à la racine pour vérifier le catalogue, les paliers, les tournois, les frappes, les transitions au sol, le ralenti, la sauvegarde et 60 combats automatisés. Les tests de mouvement couvrent aussi les tours complets, les limites de la cage, les sorties d’axe et les entrées tactiles et manette simulées. Les contrôles de la V5 vérifient les 16 modèles, les réactions par zone et le retour du ralenti sans modifier la partie. La suite V6 contrôle le clinch contre les huit parois, les transitions, la défense manuelle, les deux soumissions en attaque et en défense et le retour du ralenti pendant une prise.
