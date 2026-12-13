# EC2, en visuel : types d'instance, options de tarification et placement groups

*English version: [README.md](./README.md)*

**Budget : 3 à 5 minutes par scène**, quatorze scènes choisies le jour même, en trois chapitres,
dans l'ordre du cours : choisir l'instance (lire un nom, les familles, les processeurs, les
crédits CPU des instances T), les options de tarification (On-Demand, Savings Plans, Reserved
Instances, Spot, Dedicated Instances, Dedicated Hosts) et les placement groups (cluster, spread,
partition). Conçu pour **AWS Cloud Practitioner Essentials** et **AWS Discovery Day**, et aussi
pour **AWS Technical Essentials**, **Architecting on AWS** et **Cloud Operations on AWS**. Les
scènes marquées « approfondie » (4, 7, 12 et 14) sont écrites pour les cours de plus haut
niveau : Architecting on AWS et Cloud Operations on AWS.

**Le message :**
- *Instances :* on choisit la famille d'après la ressource qui s'épuise en premier ; la taille,
  ensuite, double tout. Un nom comme `c7gn.xlarge` dit tout cela.
- *Tarification :* le même serveur, la même grille. Ce qui change, c'est ce que vous promettez à
  AWS : rien, une durée, un budget, ou d'accepter d'être interrompu.
- *Placement :* serrées pour la vitesse, ou éloignées pour survivre à une panne. Vous choisissez
  ce que vous pouvez vous permettre de perdre.

**Ni compte AWS, ni réseau, ni installation.** Une page statique : double-cliquez sur
`index.html`. L'histoire est celle de la chaîne de cafés de la démo `coffee-shop` : son site, son
appli fidélité, ses statistiques de nuit, son logiciel de caisse, sa prévision des ventes et son
système de commandes tournent sur Amazon EC2. Chaque chiffre vient de petits moteurs dans la page
(`assets/instances.js`, `assets/engine.js`) qui appliquent les règles d'AWS : quand la salle demande « et sur 3 ans ? », la
réponse est calculée, pas écrite d'avance.

> [!WARNING]
> **C'est une animation, pas un client AWS.** La page n'appelle aucun service AWS et ne crée
> rien. Les règles et limites viennent de la documentation AWS (vérifiée les 2026-12-12 et
> 2026-12-13) ;
> certaines valeurs sont indicatives et signalées comme telles. Voir
> [Quelle fidélité ?](#quelle-fidélité-)

| Lire un nom | Les familles | Couvrir la courbe | Les placement groups côte à côte |
|---|---|---|---|
| ![Lire un nom](fallback/fr/01-decode.png) | ![Les familles](fallback/fr/02-families.png) | ![Couvrir la courbe](fallback/fr/08-layers.png) | ![Placement groups](fallback/fr/11-placement.png) |

---

## Lancer la démo

Ouvrez [`index.html`](./index.html) dans un navigateur récent (Edge, Chrome, Firefox ou Safari).
Pas de build, pas de serveur, fonctionne hors ligne. Double-cliquez sur le fichier, ou publiez le
dossier sur n'importe quel hébergement statique.

En haut à droite : **Indice / $** (prix), **EN / FR** (langue), 🌙/☀️ (thème). Les trois choix
sont mémorisés.

| Adresse (à ajouter à l'URL de la page) | Ouvre |
|---|---|
| `#decode`, `#layers`, `#spot`, `#placement`… | une scène directement (identifiants dans le menu ci-dessous) |
| `#placement?strategy=partition`, `#decode?name=r7iz.2xlarge` | une scène avec un réglage déjà choisi (identifiant et valeur du réglage) |
| `?lang=fr` / `?lang=en` | la page en français ou en anglais |
| `?price=usd` / `?price=index` | les prix en dollars ou en indice |
| `?theme=dark` / `?theme=light` | mode nuit ou mode jour |
| `?auto=1` | une boucle de présentation : joue chaque scène à tour de rôle (écran d'attente avant une session) |
| `?run=1` | chaque scène déjà jouée (sert aux captures d'écran) |

### Deux façons d'afficher les prix

| Mode | Ce qu'on voit | Quand l'utiliser |
|---|---|---|
| **Indice** (par défaut) | Le même usage, tout en On-Demand = 100. Une facture de 62 veut dire 38 % de moins que l'On-Demand. | Toujours : il ne dépend d'aucune Région ni d'aucun prix d'instance, donc il ne vieillit pas. |
| **$** | Des dollars pour une instance de référence : m7i.large, us-east-1, Linux, 0,1008 $/h (prix public, relevé le 2026-12-12). | Quand la salle veut des dollars. Vérifiez le prix avant de le citer. |

Les deux modes utilisent les mêmes ratios : les remises moyennes publiées par AWS (voir
[Quelle fidélité ?](#quelle-fidélité-)). Le chapitre 1 n'affiche aucun prix : il s'agit de lire
et de choisir.

Clavier : `←` `→` scènes · `1`…`9`, `0` scènes 1 à 10 (11 à 14 : flèches ou onglets) ·
`Origine` accueil · `Entrée` lancer · `R` réinitialiser. Dans la scène 1, tapez un nom dans la
case et appuyez sur `Entrée`.

---

## Avant la séance (la veille)

1. Ouvrez `index.html` **sur la machine qui projettera**. La police d'emojis de Windows 10 n'a
   pas certains glyphes récents ; la page les évite, mais vérifiez une fois.
2. Choisissez le thème selon la salle (mode jour pour une salle claire ou un projecteur faible),
   la langue et le mode de prix.
3. Zoomez à 110–125 % (`Ctrl +`) si la salle est profonde. La mise en page tient jusqu'à
   1 280 px de large.
4. Choisissez votre parcours (ci-dessous), et appuyez sur **R** dans chaque scène utilisée pour
   repartir des réglages par défaut.
5. En mode dollars, vérifiez le prix de la m7i.large dans `assets/engine.js` (`REF.odHour`) sur
   la page des prix EC2.
6. Copiez le dossier sur une clé USB : c'est la démo *et* sa solution de secours.

---

## Le menu

Chaque scène part d'un réglage par défaut qui est **déjà le cas intéressant** : appuyez d'abord
sur `Entrée`, puis suivez le parcours. Les chiffres ci-dessous sont en mode indice (tout
On-Demand = 100).

### Chapitre 1 : choisir l'instance

| # | Scène | Min | Parcours depuis les réglages par défaut | Ce qu'on dit |
| --- | --- | --- | --- | --- |
| 1 | **Lire un nom de type d'instance** ⭐ (`#decode`) | 3 | `c7gn.xlarge`, l'exemple d'AWS : les parties affichent **?** ; laissez la salle deviner, puis Lancer : série `c` (optimisé calcul), génération `7`, `g` Graviton, `n` réseau, taille `xlarge` (4 vCPU, 8 Gio). Cliquez `m7i.large`, puis `m7i.2xlarge` : tout double. Puis `r7iz.large`, `i4i.large`, `u7i-12tb.224xlarge`, `mac2-m2pro.metal`, ou un nom proposé par la salle. | « Série, génération, options, taille. La série donne la catégorie, la taille double tout. » |
| 2 | **Les grandes familles** ⭐ (`#families`) | 4 | Lancer (cache fidélité, 4 vCPU, 48 Gio) : **Optimisé mémoire** s'allume ; `r7i.2xlarge` suffit, C demande `c7i.8xlarge` avec **28 vCPU inutilisés**. Charge → *encodage* : C. → *site* : M, pile. → *2 Tio en mémoire* : aucune C, M ou R ne suffit, X ou U. → *modèle de prévision* : un accélérateur. → *torréfacteur* : Hpc. | « On choisit d'après la ressource qui s'épuise en premier. Équilibré ou incertain : M, puis on mesure. » |
| 3 | **Intel, AMD ou Graviton ?** (`#processors`) | 3 | Lancer (`m7g.large`, une AMI x86_64) : **refusé**, Graviton est en arm64. AMI → *arm64* : ça démarre. AMI → *Windows* : refusé, Graviton ne fait que Linux. Processeur → *Intel* : Windows tourne. Regardez les cœurs : Intel 1 cœur × 2 threads, Graviton 2 cœurs × 1 thread, les mêmes 2 vCPU. Génération → 5 : `m5.large`, sans lettre. → 9 : Graviton seulement. | « Une lettre, un processeur. Graviton : une AMI arm64, des logiciels compilés pour Arm, Linux seulement. » |
| 4 | **Instances T : les crédits CPU** (`#credits`), approfondie | 4 | Lancer (`t3.micro`, unlimited, coup de feu de midi) : jamais bridée, **70 crédits surplus** dus à minuit, remboursés par les heures calmes. Mode → *standard* : **bridée 75 min** au socle de 10 %. Instance → `t3.small` : ça passe. Retour à `t3.micro`, unlimited, journée → *occupé toute la journée* : **290 crédits surplus facturés**. | « Des crédits gagnés sous le socle, dépensés au-dessus. Unlimited (le défaut des T3) ne bride pas, il facture. Charge régulière : pas une T. » |

### Chapitre 2 : les options de tarification

| # | Scène | Min | Parcours depuis les réglages par défaut | Ce qu'on dit |
| --- | --- | --- | --- | --- |
| 5 | **Quelle option pour quelle charge ?** (`#choose`) | 3 | Lancer : les statistiques de nuit (interruptibles, régulières) allument **Savings Plans + Spot**. Interrompre → *Non* : Savings Plans seuls. Profil → *On ne sait pas* : On-Demand. Isolement → *Licences par cœur* : Dedicated Host. | « Le choix suit la charge. La plupart des entreprises combinent plusieurs options. » |
| 6 | **On-Demand, à la seconde** (`#ondemand`) | 3 | Lancer : **168 heures facturées** pour 45 d'usage. Horaires → *en semaine* : −71 %. → *oubliée le vendredi* : 108 h. Tests → *10 lancements de 40 s* : chacun facturé 60 s. | « Aucun engagement. La première économie, c'est d'arrêter ce qui ne sert pas. Le volume EBS, lui, coûte toujours. » |
| 7 | **RI ou Savings Plans** (`#commit`), approfondie | 4 | Lancer (3 ans, passage à Graviton) : RI Standard et EC2 Instance SP **❌, 108** : payées pour des m7i qui ne tournent plus. Convertible ✅ 53. Événement → *rien ne change* : la RI Standard gagne (−60 %). → *autre Région* : seul le Compute SP suit. | « Plus de souplesse, moins de remise. AWS recommande les Savings Plans. » |
| 8 | **Couvrir la courbe** ⭐ (`#layers`) | 5 | Lancer (engagement au pic de midi, 20) : **103**, plus cher que l'On-Demand. Engagement → 6 (le socle) : 87, rien de perdu. → 12 : 83, la meilleure ligne cette semaine. Statistiques → *Spot* : la meilleure ligne descend à 7, facture 75. Durée → 3 ans : meilleure 12, facture 59. | « Engagez-vous sur le socle dont vous êtes sûr, pas sur le pic. Les pics en On-Demand, ce qui peut s'arrêter en Spot. Cost Explorer calcule la ligne à partir de votre historique. » |
| 9 | **Spot** ⭐ (`#spot`) | 4 | Lancer (le site sur une seule instance Spot) : l'avis de 2 minutes ⏱, puis **le site tombe ~8 min**. Charge → *statistiques sans point de reprise* : 150 min perdues, pas fini en 6 h. → *avec points de reprise* : fini à 4 h 05. → *4 instances, 4 pools* : −25 % pendant 3 min. Prix maximal → 45 % : interrompue plus tôt, **à cause du prix**. | « Jusqu'à −90 %, pour ce qui accepte une interruption. Pas d'enchères : on paie le prix Spot du moment. Diversifiez. » |
| 10 | **Qui d'autre est sur mon serveur ?** (`#tenancy`) | 4 | Lancer (partagé, 24 instances) : vos instances à côté de celles d'autres clients. Location → *Dedicated Instance*, instances → 4 : **365**, les frais de 2 $/h par Région. → 96 : 116. Location → *Dedicated Host*, licences → *les nôtres* : **58**. Instances → 4 : 1 380, un hôte payé entier. | « La location partagée est déjà isolée. Le dédié sert la conformité et les licences par cœur, et un hôte est rentable quand il est plein. » |

### Chapitre 3 : les placement groups

| # | Scène | Min | Parcours depuis les réglages par défaut | Ce qu'on dit |
| --- | --- | --- | --- | --- |
| 11 | **Côte à côte** ⭐ (`#placement`) | 5 | 12 instances, un subnet par AZ, 3 AZ. Lancer (cluster, une baie tombe) : 10 Gbit/s par flux, **6 sur 12 perdues**, AZ b et c vides (*un groupe cluster ne peut pas couvrir plusieurs AZ*). Panne → *une AZ entière* : **12 sur 12**. Placement → *spread* : 4 perdues, *aucun* : 4, *partition* : 4 : contre une panne d'AZ, ce sont les **subnets** qui protègent. Panne → *une baie* : spread 1, partition **2, toutes dans a·P1** (8 partitions intactes), aucun 2, « rien ne disait lesquelles ». AZ → 1, *spread* : **seules 7 sur 12 démarrent**. Lisez à chaque fois la tuile *EC2 garantit*. | « L'AZ vient de vos subnets et vous protège d'une panne d'AZ. Le placement group décide de ce qu'emporte une panne de baie. » |
| 12 | **Cluster** (`#cluster`), approfondie | 3 | Lancer (8, puis 4 de plus une semaine après) : **`InsufficientInstanceCapacity`**. Lancement → *toutes en une requête* : ça passe. Cochez la panne de baie : 4 sur 8 à terre. | « Une AZ, une requête, un type d'instance. » |
| 13 | **Spread** (`#spread`) | 3 | Lancer (8 instances, 1 AZ, une baie tombe) : **la 8e ne démarre pas**, la panne en emporte 1. AZ → 3 : 8 en marche, capacité 21. Panne → *une AZ entière* : 3 sur 8 (avec 1 AZ : toutes). | « Peu d'instances critiques, une baie chacune. 7 par AZ. Les AZ viennent de vos subnets. » |
| 14 | **Partition** (`#partition`), approfondie | 4 | Lancer (1 AZ, copies Kafka au hasard, une baie tombe) : **4 partitions de topic sur 24 n'acceptent plus d'écritures**. Copies → *une par numéro de partition* : 0. Panne → *une AZ entière* : 24 sur 24, une seule AZ est un seul panier. AZ → 3, panne *une AZ entière* : *une par numéro de partition* **9 bloquées** (le numéro ne dit pas l'AZ), *au hasard* 8, *une par AZ* **0**. | « Le groupe donne à chaque partition ses propres baies. L'application doit s'en servir (`broker.rack`) ; sur plusieurs AZ, le rack nomme l'AZ. » |

### Parcours suggérés

| Créneau | Parcours | Total |
| --- | --- | --- |
| **Cloud Practitioner Essentials**, EC2 (types d'instance, puis tarification) | 1 → 2, puis 5 → 8 → 9 → 10 | 7 + 16 min, sur la section |
| Cloud Practitioner Essentials, court | 2 → 8 → 9 | 13 min |
| **Discovery Day** | 2, puis Accueil (l'hôtel) → 8, puis 11 | environ 14 min |
| **AWS Technical Essentials**, module calcul | 1 → 2 → 3, puis 5 → 8 → 9, puis 11 | 10 + 12 + 5 min |
| **Architecting on AWS**, calcul (choix d'instance, options d'achat, placement groups) | 2 → 3, puis 7 → 8, puis 11 → 12 → 14 | 7 + 9 + 12 min |
| **Cloud Operations on AWS**, coûts, performance et résilience | 3 → 4, puis 7 → 8 → 9, puis 11 → 14 | 7 + 13 + 9 min |

## Minute par minute (Cloud Practitioner Essentials, parcours court)

| Min | Écran | Ce qu'on dit |
| --- | --- | --- |
| 0:00 | Scène 2 (touche `2`), `Entrée` | « Le cache fidélité : c'est la mémoire qui s'épuise en premier. » Montrez la ligne C. « 28 vCPU payés à ne rien faire. » |
| 1:30 | Charge → *encodage*, `Entrée` | « Cette fois, c'est le CPU qui s'épuise en premier : C. » |
| 2:30 | Charge → *modèle de prévision*, `Entrée` | « Ni l'un ni l'autre : un accélérateur. » Puis revenez à la liste des familles des slides. |
| 3:30 | Accueil, la carte de l'hôtel | « Six façons de payer la même chambre. » Lisez deux ou trois lignes. |
| 4:15 | Scène 8 (touche `8`), `Entrée` | « La finance s'est engagée sur le pic de midi. » Montrez la zone rouge. « Payé chaque heure, utilisé ou non. » |
| 5:15 | Engagement → 6, `Entrée` | « Le socle de nuit : jamais perdu. » |
| 6:00 | Engagement → 12, `Entrée` | « Un peu plus haut, c'est mieux : la remise paie quelques heures inutilisées. Cost Explorer le calcule. » |
| 7:00 | Statistiques → Spot, `Entrée` | « Les statistiques de nuit savent s'arrêter et reprendre : du Spot. » |
| 8:00 | Scène 9 (touche `9`), `Entrée` | « Un site sur une seule instance Spot. » Regardez le ⏱. « Deux minutes de préavis, puis plus rien. » |
| 9:30 | Charge → *avec points de reprise*, `Entrée` | « Interrompu, pas perdu. » |
| 10:30 | Prix maximal → 45 %, `Entrée` | « Pas d'enchères. Un prix maximal ajoute seulement une raison d'être interrompu. » |
| 11:30 | Retour aux slides | « La famille d'après la ressource qui s'épuise en premier. Puis : engagement sur le socle, Spot pour ce qui peut s'arrêter, On-Demand pour le reste. » |

## Ordre de coupe

1. L'étape du prix maximal de la scène 9 : dites-la plutôt.
2. L'étape 3 ans de la scène 8.
3. Scène 2 : trois charges suffisent (cache, encodage, modèle de prévision).
4. Scène 10 : gardez la vue partagée et une phrase sur les options dédiées.

---

## Solution de secours

- La page n'a aucune dépendance : si la machine de projection lâche, ouvrez-la depuis la clé USB
  sur n'importe quel portable.
- Des captures de l'accueil et de chaque scène, déjà jouées, dans `fallback/en/` et
  `fallback/fr/` (réglages par défaut, mode jour, prix en indice). Pour les régénérer après une
  modification : `powershell -ExecutionPolicy Bypass -File .\make-fallback.ps1` (ajoutez
  `-Theme dark`, ou `-Only spot,partition`), ou, sous Linux, macOS ou Git Bash,
  `./make-fallback.sh` (`--theme dark`, `--only spot,partition`). Il faut Chrome, Chromium ou
  Edge ; `BROWSER=/chemin/vers/chrome` en impose un.

---

## Quelle fidélité ?

Vérifié dans la documentation et les pages de prix AWS le 2026-12-12 (tarification, placement)
et le 2026-12-13 (types d'instance).

| Dans la page | En réalité |
|---|---|
| La scène 1 décode n'importe quel nom selon la convention : série, génération, options, taille. | La convention est celle d'AWS (*Amazon EC2 instance type naming conventions*). Un nom qui se décode ne prouve pas que le type existe : la page le dit et renvoie à `describe-instance-types`. Une lettre absente de la table de nommage (le `h` de `u7inh`) s'affiche comme inconnue. |
| vCPU et mémoire : lus dans les tables AWS pour une soixantaine de types ; sinon calculés pour C, M et R à partir de la génération 5 (`xlarge` = 4 vCPU, `Nxlarge` = 4 × N, 2 / 4 / 8 Gio par vCPU). | La règle tient dans toutes les tables lues (c7i, m7i, r7i, c7g, m7g, r7g, m5, c5, r5…). Les variantes avec `e`, les autres familles et les anciennes générations ne la suivent pas : la page ne calcule rien pour elles. |
| Scène 2 : la plus petite taille Intel de 7ᵉ génération qui couvre les vCPU et la mémoire. | Des tailles réelles. Un vrai choix pèse aussi la bande passante réseau et EBS, le prix et l'usage mesuré (AWS Compute Optimizer). Certaines familles ont des tailles intermédiaires (`c5.9xlarge`). |
| Scène 3 : le lancement est refusé avec une AMI de l'autre architecture, ou Windows sur Graviton. | Exigences réelles : une AMI arm64 pour Graviton, Linux seulement. Le message d'erreur exact n'est pas reproduit. Processeurs, cœurs et threads viennent des tables AWS. |
| Scène 4 : une journée par pas de 15 minutes ; sans crédits, le CPU retombe d'un coup au socle. | Les règles sont celles documentées : rythme de gain, réserve plafonnée à 24 heures de gains, socle, surplus remboursé par les gains suivants, facturé au-delà de 24 heures de gains (fin de l'heure) ou à l'arrêt. Les crédits se gagnent et se dépensent à la milliseconde, et la baisse est progressive (*« gradually comes down to baseline »*). Les profils de journée sont indicatifs. |
| Remises : RI Standard 40 % (1 an) / 60 % (3 ans), Convertible 31 % / 54 %. | Ce sont les **moyennes** publiées par AWS sur la page des prix des Reserved Instances. Maximums : 72 % (RI Standard, EC2 Instance Savings Plans), 66 % (RI Convertible, Compute Savings Plans). Les taux de votre instance diffèrent. |
| EC2 Instance SP = taux des RI Standard ; Compute SP = taux des RI Convertible. | Une simplification : AWS aligne leurs remises maximales, pas chaque taux. Les taux du Compute SP sur Fargate et Lambda sont différents. |
| Un engagement est dessiné en nombre d'instances. | Un Savings Plan est un engagement en **$ par heure**, sur 1 ou 3 ans ; l'usage au-delà est facturé en On-Demand. Paiement tout, partiel ou rien d'avance : la page utilise « rien d'avance ». |
| Le prix Spot bouge lentement autour de 42 % de l'On-Demand ; le pool A est repris au bout de 2 h 30. | Le prix est fixé par EC2 et ajusté progressivement selon l'offre et la demande à long terme (jusqu'à −90 %). Les interruptions arrivent surtout quand EC2 a besoin de reprendre la capacité ; leur moment est indicatif. L'**avis de deux minutes** est réel. |
| Pas d'enchères ; un prix maximal facultatif. | Réel. Ne pas fixer de prix maximal est la recommandation d'AWS ; on paie toujours le prix Spot du moment. |
| Dedicated Instance = On-Demand + 10 % ; un hôte = 96 instances + 10 %. | **Indicatif.** Réel et vérifié : les frais de **2 $ par heure et par Région** des Dedicated Instances, **96 m7i.large par hôte m7i** (2 sockets, 96 cœurs), la licence Windows incluse à **0,046 $ par vCPU-heure**. |
| Vos propres licences Windows Server ne s'appliquent que sur un Dedicated Host. | Simplifié : le BYOL sur Dedicated Instances est « partiel » (SQL Server avec License Mobility, Windows VDA) ; des licences Windows Server par cœur demandent des cœurs visibles. Les conditions de licence de Microsoft font foi. |
| Des baies de 8 emplacements, avec les instances numérotées. | Une image. AWS documente des baies « avec leur propre réseau et leur propre alimentation » pour les groupes spread et partition, pas leur nombre ni leurs emplacements. |
| Cluster : les instances sur deux baies voisines. | AWS dit « serrées dans une zone de disponibilité », pas « une seule baie ». Les débits de 10 Gbit/s contre 5 Gbit/s par flux sont réels (réseau amélioré). |
| Sans placement group, deux instances partagent une baie. | EC2 *essaie* de répartir les instances sur le matériel ; la page montre le cas où ça n'arrive pas, puisque rien ne le garantit. |
| Les instances distribuées tour à tour sur 3 AZ, un subnet chacune. | C'est ce qu'on obtient en lançant dans un subnet par AZ (ou avec un Auto Scaling group qui les couvre). L'AZ vient du subnet, pas du placement group. |
| Les partitions dessinées P1 à P3 dans chaque AZ. | Chaque AZ a ses propres baies, donc ses propres baies par partition. La documentation ne dit pas comment les numéros de partition se correspondent d'une AZ à l'autre. |
| Copies Kafka : une par numéro de partition, ou une par AZ. | `broker.rack` réglé sur le numéro de partition (lu dans les métadonnées de l'instance) ou sur l'AZ. La page choisit elle-même les brokers des copies ; l'affectation de Kafka diffère dans le détail, pas dans ce qu'une panne peut emporter. |
| La 8e instance spread affiche une erreur. | Limite réelle : 7 instances en marche par AZ et par groupe ; AWS documente que la 8e « ne démarre pas ». |
| L'ajout au cluster échoue avec `InsufficientInstanceCapacity`. | Le risque documenté quand on ajoute des instances plus tard ; ce code est l'erreur de capacité d'EC2. AWS conseille d'arrêter puis de redémarrer toutes les instances du groupe, puis de réessayer. |
| Calcul de prévision : 40 min dans le groupe, 64 dehors. | Indicatif. |

**Volontairement non montré :** les prix des types d'instance et des crédits surplus (le
chapitre 1 parle de lire et de choisir), les instances Mac et U en détail, les FPGA, la bande
passante réseau et EBS par taille, les options CPU (désactiver des threads), les crédits de
lancement des T2 (cités), le Reserved Instance Marketplace (cité), les On-Demand Capacity
Reservations (citées), les Capacity Blocks for ML, les Savings Plans SageMaker et base de données,
le spread au niveau hôte sur Outposts, les taux exacts des options de paiement.

---

## Les questions qu'on vous posera

**« C'est quoi, un vCPU ? »** Un thread : *« Each thread is represented as a virtual CPU (vCPU)
on the instance. »* Sur Intel, 1 cœur = 2 threads = 2 vCPU ; sur Graviton (et sur AMD depuis
`m7a`), 1 cœur = 1 vCPU ([Optimize CPU options](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-optimize-cpu.html)).

**« Peut-on changer le type d'une instance en marche ? »** On l'arrête, on change le type, on la
redémarre (instances sur EBS). Le nouveau type doit prendre en charge l'architecture de l'AMI :
passer à Graviton demande une nouvelle AMI arm64, pas un simple changement de type.

**« Quelle génération prendre ? »** La dernière, sauf raison particulière : les générations
précédentes *« are still fully supported »*, et AWS *« encourage you to use the latest generation
of instances to get the best performance »*.

**« Pourquoi ma t3 rame-t-elle l'après-midi ? »** En mode standard, ses crédits sont épuisés et
elle est retombée à son socle. Surveillez `CPUCreditBalance` dans CloudWatch. En mode unlimited
(le défaut des T3), elle n'est pas bridée, mais le surplus est facturé si la moyenne sur 24 h
reste au-dessus du socle.

**« Peut-on enchérir sur le Spot ? »** Plus maintenant. On paie le prix Spot en vigueur, fixé par
EC2 et ajusté progressivement. On peut fixer un prix maximal, mais AWS recommande de ne pas le
faire : il ajoute seulement une raison d'être interrompu
([Spot Instances, EC2 User Guide](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-spot-instances.html)).

**« Savings Plans ou Reserved Instances ? »** *« We recommend Savings Plans over Reserved
Instances »* (EC2 User Guide). Mêmes remises maximales, plus de souplesse. Les RI restent utiles
dans des cas précis, par exemple une RI **zonale** qui réserve aussi de la capacité dans une AZ.

**« Un Savings Plan garantit-il de la capacité ? »** Non : c'est une remise. Pour de la capacité
dans une AZ, utilisez une On-Demand Capacity Reservation (ou une RI zonale).

**« La location partagée est-elle sûre ? »** Oui : les instances sont isolées les unes des autres
par l'hyperviseur. Les options dédiées répondent à des règles de conformité et à des licences,
pas à une faille de sécurité.

**« Une instance arrêtée est-elle gratuite ? »** Son calcul, oui. Ses volumes EBS (et ses
adresses IP élastiques) restent facturés.

**« Un groupe spread répartit-il mes instances sur les AZ ? »** Non : les AZ viennent des subnets
dans lesquels vous lancez. Dans chaque AZ, le groupe garde une instance par baie.

**« Combien d'instances dans un placement group ? »** Cluster : ce qui tient serré dans une AZ.
Spread : 7 en marche par AZ et par groupe. Partition : 7 partitions par AZ, instances limitées
seulement par les limites du compte.

**« Un placement group coûte-t-il quelque chose ? »** Non. Une instance appartient à un seul
groupe à la fois, et les Dedicated Hosts ne peuvent pas être lancés dans un placement group.

---

## Pour aller plus loin

- La démo `coffee-shop` (Amazon SQS, Amazon SNS, ELB et Auto Scaling) utilise la même chaîne de
  cafés.
- Documentation AWS : [Amazon EC2 instance types](https://docs.aws.amazon.com/ec2/latest/instancetypes/instance-types.html),
  [Instance type naming conventions](https://docs.aws.amazon.com/ec2/latest/instancetypes/instance-type-names.html),
  [Burstable performance instances](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/burstable-performance-instances.html),
  [AWS Graviton](https://aws.amazon.com/ec2/graviton/),
  [Amazon EC2 pricing](https://aws.amazon.com/ec2/pricing/),
  [Savings Plans](https://docs.aws.amazon.com/savingsplans/latest/userguide/what-is-savings-plans.html),
  [Reserved Instances](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-reserved-instances.html),
  [Spot Instances](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-spot-instances.html),
  [Dedicated Instances](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/dedicated-instance.html),
  [Dedicated Hosts](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/dedicated-hosts-overview.html),
  [Placement groups](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/placement-groups.html).

## Sous le capot

```text
quick-demo-ec2-visuals/
├── index.html                la page (sans build, scripts classiques, marche en file://)
├── assets/
│   ├── i18n.js               aides anglais/français, format des nombres et des prix (indice ou $)
│   ├── instances.js          règles du chapitre 1 : décodeur de noms, familles, processeurs, crédits CPU (sans DOM)
│   ├── engine.js             chapitres 2 et 3 : les règles et les chiffres, sans DOM (tourne sous Node pour les tests)
│   ├── charts.js             graphiques SVG et tuiles de chiffres
│   ├── scenes-instances.js   scènes 1 à 4
│   ├── scenes-pricing.js     scènes 5 à 10
│   ├── scenes-placement.js   scènes 11 à 14
│   ├── overview.js           la page d'accueil
│   ├── app.js                navigation, langue, prix, thème, clavier, boucle de présentation
│   └── styles.css            thèmes jour et nuit
├── tests/
│   ├── instances.test.js     chapitre 1 : un test par comportement affirmé par la page
│   ├── engine.test.js        chapitres 2 et 3 : un test par comportement affirmé par la page
│   └── ui.test.js            affiche chaque scène, chaque combinaison, dans les deux langues et les deux modes de prix
├── fallback/en, fallback/fr  captures de chaque page, déjà jouée
└── make-fallback.sh / .ps1   régénère les captures (Chrome ou Edge sans interface)
```

Lancez les tests avec Node.js 18 ou plus récent, depuis ce dossier :

```bash
node --test
```
