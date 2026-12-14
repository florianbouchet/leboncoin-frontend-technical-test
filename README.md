# Messagerie leboncoin — test technique front

🇬🇧 **[English version below](#english-version)**

**Démo en ligne : https://technicaltestlbc.florianbouchet.fr** (accès protégé : identifiant `demo`, mot de passe
`technicaltestlbc`) — puis se connecter avec l'identifiant d'un compte de l'API : `1` (Thibaut), `2` (Jeremie), `3` (Patrick) ou `4` (Elodie). Les données de la démo sont remises à
zéro chaque heure.

Interface de messagerie en Next.js 15 (Pages Router) / React 19 / TypeScript : liste des conversations,
conversation avec envoi de messages, création de conversation (bonus 1), gestion des pannes serveur (bonus 2),
responsive mobile et desktop. Temps passé : **environ 10 h** (le détail est dans le compte-rendu ci-dessous ; le
tag `checkpoint-4h` marque l'état à 4 h).

## Lancer le projet

Node 22.14 (`.nvmrc`).

```bash
npm ci
npm run start-server   # API json-server sur http://localhost:3005
npm run dev            # appli sur http://localhost:3000
```

Ou avec Docker : `docker compose -f docker-compose.local.yml up --build` (appli :3000, API :3005).

| Commande | Rôle |
|---|---|
| `npm test` | 220 tests Jest + Testing Library (dont règles d'accessibilité axe et tests de l'API) |
| `npm run test:e2e` | 16 parcours Playwright (8 en desktop, 8 en mobile) contre le build de production et la vraie API, avec axe dans le vrai navigateur |
| `npm run typecheck` / `npm run lint` / `npm run build` | Types, lint, build de production |

La CI GitHub (`.github/workflows/test.yml`) lance tout cela à chaque push : types, lint, tests et build dans un
job, parcours E2E dans un autre.

## Ce qui est fait

- **Liste des conversations** : le bon interlocuteur (que l'on soit expéditeur ou destinataire), date lisible,
  tri du plus récent au plus ancien.
- **Conversation** : messages groupés par série, séparateurs de jour, heure en fin de série, envoi avec
  affichage immédiat (mise à jour optimiste) et retour arrière en cas d'échec, messages et conversations reçus en
  temps réel.
- **Garde-fous** : double envoi impossible, message vide refusé, limite de 1000 caractères (compteur, texte jamais
  tronqué), erreurs réseau et HTTP traduites en messages clairs avec « Réessayer », états de chargement
  (squelettes), liste vide, conversation introuvable, données incohérentes de l'API traitées, données déjà
  affichées conservées si un rechargement échoue (bandeau « Connexion au serveur perdue »), filet en cas d'erreur
  de rendu (écran d'erreur avec « Recharger la page » au lieu d'une page blanche), pages 404 et 500 en français.
- **Bonus 1** : page « Nouvelle conversation » (sans soi-même, conversation existante ouverte au lieu d'un doublon).
- **Bonus 2** : sélecteur « Réseau » dans l'en-tête pour simuler une panne (serveur injoignable, erreur 500,
  serveur lent) ; un message non envoyé reste affiché avec « Réessayer » et « Supprimer ».
- **Connexion de démonstration** : choix du compte par son identifiant (cookie lu par le middleware Next.js).
  Ce n'est pas une authentification, seulement un sélecteur de compte pour tester l'appli.
- **Accessibilité** : navigation complète au clavier, lien d'évitement, focus sur le titre à chaque changement de
  page, zones annoncées aux lecteurs d'écran (nouveaux messages, chargements, erreurs), contrastes WCAG AA.

## Choix techniques

- **TanStack Query** pour l'état serveur (cache, nouvelles tentatives, mutations optimistes), plutôt que Redux
  (état client) ou SWR (moins outillé pour les mutations optimistes).
- **Trois couches** : `src/api/` (appels HTTP, erreurs typées, conversion des données brutes, testable sans
  React) → `src/hooks/` (TanStack Query) → composants. Les composants ne voient jamais le format brut de l'API.
- **Rendu côté serveur** (`getServerSideProps`, `src/lib/serverPrefetch.ts`) pour la liste et la conversation :
  le serveur lit le cookie, précharge les données dans TanStack Query et envoie la page déjà remplie ; le
  navigateur reprend sans refaire les requêtes. Si l'API est en panne ou met plus de 3 s, la page part sans
  données et le navigateur prend le relais (squelette, erreur, « Réessayer »). Les messages d'une conversation
  qui n'est pas la sienne ne sont jamais préchargés, et la navigation dans l'appli n'attend pas l'API (cache).
  Pas de Server Components : le projet est en Pages Router.
- **Temps réel par SSE** (Server-Sent Events, `src/server/middleware/events.js`) : l'API garde un flux ouvert par
  utilisateur et y envoie « la conversation N a changé » à ses deux participants, à chaque message ou conversation
  créé. Le navigateur recharge alors ce qui est concerné : l'API reste la seule source de vérité, sans doublon
  avec l'affichage immédiat. SSE plutôt que WebSocket : le flux ne va que du serveur au navigateur (l'envoi passe
  déjà par POST), reconnexion automatique native, aucune dépendance. L'interrogation régulière reste en secours :
  toutes les 30 s quand le flux est ouvert, toutes les 5 s quand il est coupé.
- **CSS Modules**, mobile d'abord ; dates et heures formatées avec locale et fuseau fixés (même HTML côté serveur
  et navigateur).

## Corrections apportées à l'API (`src/server/middleware/conversations.js`)

Le poste étant fullstack, j'ai corrigé l'API à la source plutôt que de contourner ses défauts côté front, avec des
tests (`src/server/middleware/__tests__/`) :

- le middleware lisait une **copie figée** de `db.json`, chargée au démarrage : une conversation créée
  n'apparaissait qu'après redémarrage → il lit désormais la base à jour ;
- `lastMessageTimestamp` est **calculé à partir des messages** (la valeur stockée pouvait annoncer un dernier
  message inexistant) ;
- la route documentée `POST /conversations/:userId` **perdait l'expéditeur** (réécriture de `routes.json`) et
  n'était pas validée → elle crée la conversation avec les pseudos, refuse un destinataire invalide (400) ou
  inexistant (404), et renvoie la conversation existante plutôt qu'un doublon (200).

Le swagger (`docs/api-swagger.yaml`) a été mis à jour pour décrire ce que l'API fait réellement, vérifié
avec curl : corps complet de `POST /messages` (`conversationId` et `authorId` obligatoires), codes et réponses
de la création de conversation, `lastMessageTimestamp` à `null` sans message, `GET /user/:id` qui renvoie un
tableau, routes de suppression signalées comme non fonctionnelles.

## Lighthouse (démo en ligne, mobile et desktop)

| Performance | Accessibilité | Bonnes pratiques | SEO |
|---|---|---|---|
| 100 | 100 | 100 | 60 |

LCP 0,8 à 0,9 s en mobile, CLS 0 à 0,001. Le SEO n'est pénalisé que par le `noindex` volontaire de la démo.
Mesures de laboratoire (Lighthouse 12, navigateur sans extension) sur la démo en production : elles varient d'une
machine et d'un passage à l'autre.

## Avec plus de temps

1. **Sécurité de l'API** : le client envoie lui-même `authorId`, donc n'importe qui peut écrire au nom d'un autre.
   Utiliser les tokens présents en base (en-tête `Authorization`, refus en 401) pour que l'API identifie l'auteur.
   Même faille et même correctif pour le flux temps réel, ouvert avec un `userId` déclaré par le client (il ne
   transmet que des numéros de conversation, aucun contenu).
2. **Clé d'idempotence** sur l'envoi : un « Réessayer » après une réponse perdue crée aujourd'hui un doublon.
3. **Pagination** des messages pour les longues conversations, et **virtualisation** des listes (seules les lignes
   visibles dans la page) si elles deviennent très longues.
4. **Limitation du nombre de requêtes** par client sur l'envoi, pour qu'un client ne puisse pas inonder l'API.
5. **Mise en cache de `/users`**, une liste qui change rarement.
6. **PWA** : l'envoi hors ligne demanderait une file d'attente des messages et la gestion des conflits.
7. **Suivi en production** : mesurer les Core Web Vitals chez les vrais utilisateurs (RUM) et remonter les erreurs
   (celles du filet d'erreur de rendu, des appels à l'API) vers un outil de suivi, avec des alertes.

## Méthode

Petites itérations, chacune cadrée par des questions-réponses, avec les tests écrits avant le code (l'historique
alterne les commits `test` puis `feat`). Chaque fonctionnalité est ensuite vérifiée en conditions réelles
(navigateur, curl, Lighthouse) en plus des tests. Cette vérification a trouvé des défauts que les tests ne
voyaient pas : une erreur d'envoi affichée en retard, une réponse vide de l'API à la création, la liste non
rafraîchie après un envoi, une boucle de redirection entre l'accueil et la connexion, et la vraie cause du
décalage de mise en page mesuré par Lighthouse.

## Compte-rendu

Dans un premier temps, je lis l'énoncé. Je me laisse une demi-heure pour lire et comprendre le projet, et au mieux anticiper les problématiques avant de me lancer dans le code. Première compréhension : il s'agit d'un repo avec serveur qui gère une messagerie, le but étant de créer l'interface de cette messagerie. Au premier abord, je vois qu'il faut penser l'application comme responsive (desktop et mobile). Je vois également que l'utilisateur doit avoir des safety guards robustes. Je comprends ici la gestion des erreurs réseau et API, des états de chargement et de liste vide, de la prévention du double envoi, des saisies trop longues ou vides, et les données incohérentes. Il y a 2 pages à faire : une pour lister et ouvrir les conversations, et une autre qui affiche une conversation avec les messages et la possibilité d'y répondre. A la lecture du bonus 1 j'imagine qu'il y a une route API dédiée à l'ouverture d'une nouvelle conversation, je le vérifierai une fois la lecture du code faite. Pour le bonus 2, je comprends qu'il faut afficher proprement les erreurs avec des messages clairs. Pour la dernière partie de la consigne, je vois que ce sont des choses avec un fort impact pour un faible effort : l'ajout des tests CI, et le point sur l'accessibilité. Pour ce qui est de la performance, je pense aux Core Web Vitals, au rendu serveur et aux Server Components, j'aviserai par la suite.

Une fois tout lu et compris, je fork le projet et l'installe en local avec Docker. J'en profite pour héberger le rendu sur mon site perso, afin de partager le rendu final : `https://technicaltestlbc.florianbouchet.fr/`. Une fois ouvert, je tombe sur la page Welcome, le projet semble fonctionnel. Petite précision, en essayant d'accéder à la documentation en ligne, je vois que le lien fourni n'est pas fonctionnel. Je lis tout de même la doc api-swagger. Je vois une API qui possède plusieurs endpoints :
- Lister toutes les conversations d'un utilisateur
- Créer une nouvelle conversation avec un utilisateur
- Supprimer une conversation
- Lister tous les messages d'une conversation
- Créer un nouveau message dans une conversation
- Supprimer un message dans une conversation
- Lister tous les utilisateurs
- Récupérer les informations d'un utilisateur.

Je vois comme imaginé qu'une route dédiée à l'ouverture d'une nouvelle conversation existe pour le bonus 1.

Sur les 30 minutes que je m'étais données (outre le temps de déployer sur mon infra), il me reste environ 5 minutes. Je vais donc regarder le code déjà écrit, je note ici en vrac ce que j'y vois :
- Le serveur est très rudimentaire, il possède une base de données en json qui fait office de seeder.
- Je vois que ce json est chargé au démarrage
- Je vois pour l'interface la déclaration de l'app dans le _app.tsx, ainsi que la page d'index
- Il y a dans utils un "getLoggedUserId" qui simplifie la gestion d'un utilisateur connecté, avec un commentaire qui permet de modifier ce système, à voir si c'est pertinent de passer par un contexte.

Je pense maintenant partir sur TanStack Query pour la couche de données vu que c'est principalement utilisé pour des états serveurs comme c'est le cas ici, contrairement à Redux par exemple, ou à SWR qui est plus léger mais moins pratique pour les mutations optimistes. Je commence par créer un module `api/` avec les fonctions basiques et typées pour transformer les timestamps qui sont en secondes, les erreurs HTTP en erreurs lisibles etc. de manière à ce que les composants ne voient que les données propres, et cette couche se teste sans React. Par-dessus ça, je crée des hooks (useConversations, useMessages, useSendMessage par exemple) qui utilisent TanStack Query. Et pour finir, des composants qui utilisent ces hooks.

Je présente maintenant mon plan à Claude Code et lui demande d'être critique. Il me fait remarquer que le middleware du json-server charge db.json une seule fois au démarrage et sert ensuite cette copie figée. Une conversation créée est bien enregistrée dans le fichier, mais elle n'apparaît pas dans GET /conversations/:id tant que le serveur n'a pas redémarré. Et GET /conversation/:id renvoie toujours un tableau vide : la route est réécrite en /conversations?id=…, le middleware l'intercepte et cherche un senderId qui n'existe pas. Je vérifie donc moi-même grâce à curl et je constate que c'est bien le cas. Je comprends donc que pour le bonus 1 il faut ajouter la nouvelle conversation directement dans le cache à partir de la réponse POST, et que pour ouvrir une conversation, je ne dois pas m'appuyer sur `/conversation/:id` mais sur la liste et `/messages/:id`. Il me remonte également ce que j'avais vu plus tôt : le loggedUserId est exporté depuis le _app.tsx mais n'est importé nulle part. Il faut donc appeler getLoggedUserId() directement depuis les hooks. Une fois le plan validé, je demande à Claude Code de générer cette base : le module `api/`, les hooks, le QueryClient et le provider dans _app.tsx. Pour pouvoir raisonnablement relire, je préfère lui demander d'écrire une seule logique à la fois en commençant par les tests, et une fois que je la valide je lui demande de passer à la suivante. Je n'ai vu aucun manque de logique ou coquille de sa part, le code me semble propre et je vérifie le tout en lançant les tests manuellement : tsc signale des erreurs dans tous les fichiers de test, celui d'origine compris, parce que @types/jest n'est pas installé. Jest passe quand même et ces erreurs ne seraient vues que par une vérification des types, ajoutée plus tard par la CI. Je l'installe donc avec `npm i -D @types/jest@29`. J'avais 2 petites corrections à faire : dans le test d'origine il y avait `toBeInTheDocument` comme erreur vu que les types de jest-dom n'étaient pas déclarés. J'avais également une variable typée unknown dans le client.spec.ts que je n'avais pas vue dans la relecture et que j'ai pu corriger. Toute cette étape m'a pris environ 1h, avec les tests curl, la relecture du plan, l'écriture du compte-rendu etc.

Pour la suite, je pense partir sur la liste, avec useConversations qui est prêt pour ça, puis l'affichage des conversations. Je demande à Claude Code si la logique se tient et les pièges à éviter : il me dit que oui, et en piège il y a la date qui peut casser l'hydratation (toLocaleDateString() sans locale ni fuseau donne un HTML différent entre serveur et navigateur). Pour la liste des conversations dans un premier temps, je demande à CC de me générer les tests en premier, en mode question-réponse (par exemple, pour les tests, est-ce qu'on simule l'API, le hook ou fetch, je lui réponds l'API, ensuite pour l'affichage de la date il me propose soit d'afficher la date comme sur le croquis, avec l'année si elle est différente d'aujourd'hui, ou en numérique (dd/mm/YY), je choisis de rester fidèle au croquis, ou encore autre exemple, pour le comportement en cas d'erreur de chargement : est-ce que je veux que le message d'erreur s'affiche seul, ou est-ce que je veux un bouton réessayer, je choisis le second choix pour correspondre au mieux aux attentes de l'énoncé). Une fois la suite de tests satisfaisante, je lui demande de créer la base du squelette de la liste en se basant sur les sketches du projet en gardant le responsive. Je lance les tests pour vérifier que tout concorde, puis je contrôle le code et le rendu de chaque page. Une fois validé, je réitère cela pour l'affichage des conversations. Pendant les questions, CC me demande si je juge utile de rajouter un séparateur de jour, je prends la décision de le rajouter pour augmenter la lisibilité des conversations. Ce qui a été mis en place pour l'accessibilité à ce niveau : role="log" sur la zone des messages pour l'annonce des lecteurs d'écran en cas de nouveau message, role="status" pour les chargements et role="alert" pour les erreurs. Egalement, le "Vous" lu par les lecteurs d'écran devant nos propres messages, ainsi qu'un libellé "Retour aux conversations" sur la flèche et un libellé sur le champ de saisie. Les bulles bleues sont assombries pour un contraste suffisant (WCAG AA) et les avatars sont ignorés par les lecteurs d'écran vu que le nom est écrit à côté. Il reste ensuite l'envoi des messages, je refais le même processus : génération des tests, relecture, génération de la base, exécution des tests, relecture. Cette fois-ci, il y avait un bug : une erreur restait bloquée derrière le rechargement. Après un envoi, useSendMessage rechargeait les messages pour se resynchroniser avec le serveur, sauf que le code attendait la fin du rechargement avant de déclarer l'envoi terminé. L'erreur arrivait après plusieurs secondes, et pendant ce temps l'utilisateur n'avait aucun retour visuel de ce qui se passait. Ce bug a pu être trouvé grâce aux tests manuels réalisés dans le navigateur. Deux nouveaux tests ont été écrits pour éviter toute régression future, avec un serveur qui ne répond plus et un serveur qui tombe pendant l'utilisation. Ce bloc m'a pris au total environ 1h pour les 3 itérations. A ce moment, j'ai passé environ 4h sur le test. Je rajoute un tag "checkpoint-4h" sur git.

Pour la suite (bonus), je pense qu'il va être utile de créer en haut de la page un en-tête pour pouvoir modifier l'id de l'utilisateur connecté, et activer ou désactiver la connexion au serveur pour pouvoir plus facilement tester tout ça. Je demande donc à Claude de me faire une proposition à ce sujet en me posant des questions. Je trouve les questions/réponses importantes et pertinentes pour être sûr de bien cadrer le besoin. Cependant, je pense qu'il est plus logique de développer un système ultra léger de connexion/déconnexion, avec simplement l'id du compte cible à saisir pour la connexion. Je refais donc une itération de questions/réponses avec cette nouvelle idée. L'utilisation des cookies est choisie pour que le serveur Next.js (son middleware) puisse voir qui est connecté (pas de HttpOnly, ce n'est pas une vraie authentification c'est juste un sélecteur de compte rapide pour la démo). Petit point : en vérifiant la connexion avec le compte 4 de la db puis en ouvrant la conversation 3, l'affichage disait "Dernier message le 7 juillet 2021" au-dessus de "Aucun message pour le moment", et en regardant le db.json on voit que cette conversation a bien un lastMessageTimestamp mais aucun message, il s'agit de données incohérentes (peut-être le timestamp pas mis à jour après la suppression d'un message par exemple). Je prends donc la décision que les messages chargés font foi et que la date n'est plus affichée quand une conversation est vide. Un test est ajouté pour reproduire le cas avant correction. Dans la liste, la date reste affichée, mais il faudrait charger les messages de chaque conversation. Je préfère faire une modification de l'API pour pallier cette problématique. Le middleware lit maintenant la base à jour plutôt que sa copie figée, ce qui rend visibles les conversations créées sans avoir à redémarrer le serveur. Il calcule également le lastMessageTimestamp à partir des données des messages. Pour une conversation sans message, je renvoie maintenant null au lieu de la valeur stockée, ce qui constitue un écart par rapport au swagger (qui attend un entier). Je vois également qu'un GET sur /user/:id renvoie un tableau (vide avec un statut 200 pour un compte inexistant), pas l'objet annoncé dans la doc swagger. Mon Claude étant configuré pour signaler les failles de sécurité dans le code écrit (plugin security-guidance), il me révèle une faille dans la connexion : la vérification de l'adresse de retour ne testait que le début avec la possibilité de redirection sur un site piégé. La correction étant rapide, elle est réalisée.

Je teste un peu l'application, et me rends compte qu'il n'y a pas d'heure affichée pour les messages, ce que je trouve compliqué pour suivre une vraie conversation. Je choisis de mettre en fin de série l'heure uniquement, comme on peut le voir sur WhatsApp par exemple, mais de garder l'heure (masquée visuellement) sur chaque message pour le reste pour l'accessibilité, de manière à ce qu'un lecteur d'écran puisse lire l'heure de chaque message. Je commence ensuite le bonus 1 : création d'une conversation. Je commence par faire un curl et je vois 3 problèmes : la route documentée ne fonctionne pas (réécriture de l'adresse par le routes.json), aucune validation, et aucun pseudo n'était renseigné. Je rajoute donc, après avoir écrit les tests, la route au middleware, je valide le destinataire (400/404), je renvoie la conversation existante plutôt qu'un doublon et je remplis les pseudos côté serveur. Un second curl révèle encore une réponse vide (écriture asynchrone du fichier) que les tests ne pouvaient pas voir, ce qui a été corrigé dans la foulée. Je peux donc sereinement passer au code de la création d'une nouvelle conversation. Pendant la vérification dans le navigateur, j'ai relevé un défaut qui concernait un précédent commit : après le premier message, la conversation avec Patrick restait en bas de la liste, sans date, alors que l'API renvoyait bien la nouvelle date. useSendMessage rechargeait les messages sans recharger la liste. Un test a été écrit pour reproduire le cas, l'envoi faisant maintenant recharger la liste. Pour le bonus 2, je rajoute dans l'en-tête le sélecteur pour modifier la liaison avec l'API, afin de mieux simuler les erreurs. Vu que ça se passe au niveau du request(), je suis assez libre des possibilités et ajoute 3 cas courants : serveur injoignable, erreur 500 et serveur lent (ajout d'un délai de 3 secondes aux requêtes). Cela me permet de rajouter une information quand un message n'est pas envoyé, en rouge, avec la possibilité de réessayer ou de supprimer le message. Techniquement, le message est lu dans les envois en échec qui sont conservés par TanStack Query, et pas dans le cache des messages. De cette manière, il survit au rechargement auto toutes les 5 secondes. Une fois tout fonctionnel, je me rends compte que dans l'URL, par défaut il est rajouté "?next=%2F", ce qui est le comportement normal mais alourdit l'URL par défaut. Je corrige cela, ce qui a permis au passage de simplifier le code, la règle de redirection après la connexion existait en double, une fois dans le middleware et une fois dans l'en-tête. Je refais des tests un peu dans tous les sens et pour moi il ne reste qu'une petite liste de choses à faire pour terminer mon rendu : la CI complète, l'accessibilité et la performance poussées avec le parcours au clavier, le focus placé sur le titre et un audit Lighthouse. Jusque-là, ça fait environ 6h que je suis sur le projet.

Pour la CI, cela consiste en l'ajout de la vérification des types (tsc), le lint et le build. Je teste sur ma propre CI qui est similaire à celle de GitHub. Pour l'accessibilité, je commence par mettre en place le parcours au clavier : focus sur le h1, évitement de l'en-tête avec un lien d'évitement "Aller au contenu". Pour les tests, je rajoute jest-axe dans les tests Jest (donc dans la CI) pour l'accessibilité. La bonne nouvelle, c'est que tous les écrans passent les règles axe. Une fois tout développé, je teste la navigation au clavier, puis je lance un test avec Lighthouse. Pour un éventuel préchargement des données côté serveur, j'attends de pouvoir mesurer le besoin avec Lighthouse, le score de performance étant finalement de 100, rien ne l'exige à ce stade. Le score de bonnes pratiques est lui à 96 (manque du favicon), et le SEO à 50 (expliqué par le noindex que j'ai rajouté pour ne pas indexer mon sous-domaine). Je peux toutefois rajouter une meta description pour faire augmenter le score au maximum possible.

Après relecture du code au global et tests finaux, je me permets quelques petits ajouts : un squelette d'affichage (sur 4 écrans : liste, en-tête de conversation, messages et nouvelle conversation, avec la taille des vrais éléments), un signal pour les échecs silencieux de la liste (un bandeau commun est maintenant affiché sur la liste, la page de nouvelle conversation et la conversation quand un rechargement en arrière-plan échoue alors que les données sont affichées), l'ajout de tests E2E avec Playwright (5 parcours, en desktop et en mobile, contre le build de production et la vraie API, avec axe dans le vrai navigateur avec les contrastes compris, lancés dans la CI), une protection contre la boucle de redirection (pendant l'audit Lighthouse, le navigateur bouclait entre / et /connexion : le serveur voyait la session, mais pas le navigateur, l'un renvoyait vers / et l'autre vers /connexion), et pour parfaire le score Lighthouse, l'ajout d'un favicon et d'une meta description. Suite à ces modifications, le score Lighthouse passe à 100 partout sauf en SEO, avec pour seul motif le noindex. J'ai également corrigé le décalage de la mise en page que m'avait retourné Lighthouse, que les squelettes n'avaient pas corrigé. Le bandeau de session était le fautif, et j'ai pu trouver l'info grâce à Lighthouse. Sa place étant maintenant réservée, le CLS passe de 0,06 à 0,001.

Au total, j'ai passé environ 9h sur l'ensemble du test, avec une bonne heure dédiée à la rédaction de ce compte-rendu. Je juge cependant utile de rajouter quelques points au rendu, avec surtout la mise à jour de la documentation Swagger (correction des divergences déjà existantes + report de mes modifications de l'API), aussi le SSR que j'ai tenu à développer dans ce test, parce que c'est utile dans ce type d'application (le serveur lit maintenant le cookie, précharge les données et envoie la page déjà remplie sans squelette. J'ai pu traiter plusieurs pièges comme les dates perdues au passage en JSON, les messages d'une conversation d'autrui qui ne doivent pas se retrouver dans le HTML, une API en panne ou lente qui ne doit pas bloquer la page). Dans la même logique, j'ai ajouté le temps réel où l'API prévient le navigateur par SSE dès qu'un message ou une conversation est créé, et seuls les deux participants sont prévenus. J'ai préféré le SSE aux WebSockets vu que l'information ne va que du serveur vers le client. Le signal ne contient que l'id de la conversation que l'app recharge. Un nouveau message apparaît maintenant en moins d'une seconde, contre jusqu'à 5 avant, et l'interrogation régulière passe en secours si le flux est coupé. Le principal piège était la compression des réponses par le serveur qui aurait retenu les signaux. Ces ajouts représentent environ 1h, ce qui fait monter le temps total à 10h.

Notes :
- J'ai utilisé Claude Code de manière raisonnée et vérifiée. Selon moi, Claude Code est utile pour pouvoir poser vite une base fonctionnelle dans un temps limité. Pour un code production-ready, l'intégration manuelle d'une maquette plus précise aurait été nécessaire. Le plus important est de générer de petits bouts à chaque fois pour pouvoir le relire, comme on peut se relire après avoir dev une fonctionnalité. Les bugs rencontrés et corrigés dans la foulée en sont un bon exemple, ils auraient probablement été noyés dans une génération de code plus large. La relecture du code prend certes du temps mais reste pour moi essentielle pour 1) être sûr que la logique correspond au besoin, 2) corriger les éventuelles erreurs : l'IA en fait aussi et 3) connaître le code reste important, par exemple pour savoir faire une modification si l'IA n'est plus disponible.
- Le test étant un test frontend, j'ai au mieux répondu aux problématiques front, cependant je me suis permis une certaine latitude concernant l'API elle-même, au vu de la nature fullstack du poste. Certaines modifications ont été faites directement sur l'API pour corriger la cohérence des données avant l'envoi au front.
- Avec plus de temps, j'aurais rajouté en priorité l'utilisation du token présent en db pour valider que les requêtes viennent bien de l'utilisateur connecté : aujourd'hui c'est le client qui envoie lui-même authorId, donc n'importe qui peut écrire au nom d'un autre (en-tête Authorization, refus en 401). C'est la grosse faille de sécurité de l'API. Cela demanderait de toucher à toute la chaîne : la base, le middleware, la connexion et request(). Ensuite, une clé d'idempotence sur l'envoi (aujourd'hui le fait de cliquer sur réessayer après une réponse perdue crée un doublon), la pagination des messages pour les longues conversations, la mise en place d'un rate-limit par client sur l'envoi, la mise en cache de /users vu que ça change rarement, et une PWA.

---

## English version

**Live demo: https://technicaltestlbc.florianbouchet.fr** (protected access: username `demo`, password
`technicaltestlbc`). Then log in with the id of an API account: `1`
(Thibaut), `2` (Jeremie), `3` (Patrick) or `4` (Elodie). The demo data is reset every hour.

Messaging interface built with Next.js 15 (Pages Router) / React 19 / TypeScript: conversation list, conversation
view with message sending, conversation creation (bonus 1), server failure handling (bonus 2), responsive on mobile
and desktop. Time spent: **about 10 h** (details in the report below; the `checkpoint-4h` tag marks the state at
4 h). The interface itself is in French.

### Running the project

Node 22.14 (`.nvmrc`).

```bash
npm ci
npm run start-server   # json-server API on http://localhost:3005
npm run dev            # app on http://localhost:3000
```

Or with Docker: `docker compose -f docker-compose.local.yml up --build` (app :3000, API :3005).

| Command | Purpose |
|---|---|
| `npm test` | 220 Jest + Testing Library tests (including axe accessibility rules and API tests) |
| `npm run test:e2e` | 16 Playwright journeys (8 on desktop, 8 on mobile) against the production build and the real API, with axe in the real browser |
| `npm run typecheck` / `npm run lint` / `npm run build` | Types, lint, production build |

The GitHub CI (`.github/workflows/test.yml`) runs all of this on every push: types, lint, tests and build in one
job, E2E journeys in another.

### What is done

- **Conversation list**: the right contact (whether you are the sender or the recipient), readable date, sorted
  from most recent to oldest.
- **Conversation**: messages grouped in series, day separators, time at the end of each series, sending with
  immediate display (optimistic update) and rollback on failure, messages and conversations received in real time.
- **Safety guards**: no double sending, empty messages refused, 1000-character limit (counter, text never
  truncated), network and HTTP errors turned into clear messages with « Réessayer » (retry), loading states
  (skeletons), empty list, conversation not found, inconsistent API data handled, data already on screen kept when
  a refetch fails (« Connexion au serveur perdue » banner), a safety net for rendering errors (an error screen
  with « Recharger la page » (reload) instead of a blank page), 404 and 500 pages in French.
- **Bonus 1**: « Nouvelle conversation » page (yourself excluded, an existing conversation is opened instead of a
  duplicate).
- **Bonus 2**: « Réseau » selector in the header to simulate an outage (server unreachable, 500 error, slow
  server); an unsent message stays on screen with « Réessayer » (retry) and « Supprimer » (delete).
- **Demo login**: pick the account by its id (cookie read by the Next.js middleware). This is not authentication,
  just an account switcher to test the app.
- **Accessibility**: full keyboard navigation, skip link, focus on the title on every page change, regions
  announced to screen readers (new messages, loading, errors), WCAG AA contrast.

### Technical choices

- **TanStack Query** for server state (cache, retries, optimistic mutations), rather than Redux (client state) or
  SWR (less tooling for optimistic mutations).
- **Three layers**: `src/api/` (HTTP calls, typed errors, raw data conversion, testable without React) →
  `src/hooks/` (TanStack Query) → components. Components never see the raw API format.
- **Server-side rendering** (`getServerSideProps`, `src/lib/serverPrefetch.ts`) for the list and the conversation:
  the server reads the cookie, prefetches the data into TanStack Query and sends a page that is already filled in;
  the browser takes over without repeating the requests. If the API is down or takes more than 3 s, the page is
  sent without data and the browser takes over (skeleton, error, « Réessayer »). Messages of a conversation that
  is not yours are never prefetched, and in-app navigation does not wait for the API (cache). No Server
  Components: the project uses the Pages Router.
- **Real time with SSE** (Server-Sent Events, `src/server/middleware/events.js`): the API keeps one open stream per
  user and sends "conversation N changed" to both participants whenever a message or conversation is created. The
  browser then refetches what is affected: the API stays the single source of truth, with no duplicate of the
  immediate display. SSE rather than WebSocket: the stream only goes from server to browser (sending already uses
  POST), native automatic reconnection, no dependency. Regular polling stays as a fallback: every 30 s while the
  stream is open, every 5 s when it is cut.
- **CSS Modules**, mobile first; dates and times formatted with a fixed locale and time zone (same HTML on the
  server and in the browser).

### Fixes to the API (`src/server/middleware/conversations.js`)

The position being fullstack, I fixed the API at the source instead of working around its flaws on the front end,
with tests (`src/server/middleware/__tests__/`):

- the middleware read a **frozen copy** of `db.json`, loaded at startup: a created conversation only appeared after
  a restart → it now reads the up-to-date database;
- `lastMessageTimestamp` is **computed from the messages** (the stored value could announce a last message that
  does not exist);
- the documented route `POST /conversations/:userId` **lost the sender** (rewritten by `routes.json`) and was not
  validated → it now creates the conversation with the nicknames, rejects an invalid (400) or unknown (404)
  recipient, and returns the existing conversation instead of a duplicate (200).

The swagger (`docs/api-swagger.yaml`) was updated to describe what the API actually does, checked with curl: full
`POST /messages` body (`conversationId` and `authorId` required), codes and responses of conversation creation,
`lastMessageTimestamp` set to `null` when there is no message, `GET /user/:id` returning an array, delete routes
flagged as not working.

### Lighthouse (live demo, mobile and desktop)

| Performance | Accessibility | Best practices | SEO |
|---|---|---|---|
| 100 | 100 | 100 | 60 |

LCP 0.8 to 0.9 s on mobile, CLS 0 to 0.001. SEO is only penalised by the demo's deliberate `noindex`. Lab
measurements (Lighthouse 12, browser without extensions) on the production demo: they vary from one machine and
one run to another.

### With more time

1. **API security**: the client sends `authorId` itself, so anyone can write on behalf of someone else. Use the
   tokens stored in the database (`Authorization` header, 401 refusal) so the API identifies the author. Same flaw
   and same fix for the real-time stream, opened with a `userId` declared by the client (it only carries
   conversation ids, no content).
2. **Idempotency key** on sending: a « Réessayer » after a lost response currently creates a duplicate.
3. **Pagination** of messages for long conversations, and **virtualization** of the lists (only the visible rows
   in the page) if they get very long.
4. **Rate limiting** per client on sending, so a client cannot flood the API.
5. **Caching `/users`**, a list that rarely changes.
6. **PWA**: offline sending would need a message queue and conflict handling.
7. **Production monitoring**: measure Core Web Vitals on real users (RUM) and report errors (from the rendering
   safety net and from API calls) to a monitoring tool, with alerts.

### Method

Small iterations, each one framed by questions and answers, with tests written before the code (the history
alternates `test` then `feat` commits). Each feature is then checked in real conditions (browser, curl,
Lighthouse) on top of the tests. This checking found defects the tests did not see: a sending error displayed
late, an empty API response on creation, the list not refreshed after sending, a redirect loop between the home
page and the login page, and the real cause of the layout shift measured by Lighthouse.

### Report

First, I read the instructions. I give myself half an hour to read and understand the project, and to anticipate
the problems as well as I can before starting to code. First understanding: it is a repo with a server that
handles messaging, and the goal is to build the interface of that messaging. At first glance, I see the
application has to be designed as responsive (desktop and mobile). I also see that the user must have robust
safety guards. I understand this as handling network and API errors, loading and empty-list states, preventing
double sending, input that is too long or empty, and inconsistent data. There are 2 pages to build: one to list
and open conversations, and another that shows a conversation with its messages and the ability to reply. Reading
bonus 1, I imagine there is an API route dedicated to opening a new conversation; I will check once I have read
the code. For bonus 2, I understand that errors must be displayed properly with clear messages. For the last part
of the instructions, I see high-impact, low-effort items: adding tests to the CI, and accessibility. As for
performance, I think of Core Web Vitals, server rendering and Server Components; I will decide later.

Once everything is read and understood, I fork the project and install it locally with Docker. I take the
opportunity to host it on my personal site, to share the final result: `https://technicaltestlbc.florianbouchet.fr/`.
Once opened, I land on the Welcome page; the project seems to work. Side note: trying to access the online
documentation, I see that the link provided is broken. I still read the api-swagger doc. I see an API with several
endpoints:
- List all conversations of a user
- Create a new conversation with a user
- Delete a conversation
- List all messages of a conversation
- Create a new message in a conversation
- Delete a message in a conversation
- List all users
- Get a user's information.

As I imagined, a route dedicated to opening a new conversation exists for bonus 1.

Of the 30 minutes I had given myself (not counting the time to deploy on my infrastructure), about 5 minutes are
left. So I look at the existing code; here are my raw notes:
- The server is very basic, it has a JSON database that acts as a seeder.
- I see this JSON is loaded at startup
- For the interface, I see the app declared in _app.tsx, as well as the index page
- In utils there is a "getLoggedUserId" that simplifies handling a logged-in user, with a comment about changing
  this system; worth checking whether a context makes sense.

I now plan to use TanStack Query for the data layer, since it is mainly meant for server state as is the case
here, unlike Redux for example, or SWR, which is lighter but less convenient for optimistic mutations. I start by
creating an `api/` module with basic typed functions to convert the timestamps, which are in seconds, turn HTTP
errors into readable errors, etc., so that components only see clean data, and this layer can be tested without
React. On top of that, I create hooks (useConversations, useMessages, useSendMessage for example) that use
TanStack Query. And finally, components that use these hooks.

I now present my plan to Claude Code and ask it to be critical. It points out that the json-server middleware
loads db.json only once at startup and then serves that frozen copy. A created conversation is indeed saved to the
file, but it does not appear in GET /conversations/:id until the server restarts. And GET /conversation/:id always
returns an empty array: the route is rewritten to /conversations?id=…, the middleware intercepts it and looks for a
senderId that does not exist. I check it myself with curl and confirm it is the case. So I understand that for
bonus 1 the new conversation must be added directly to the cache from the POST response, and that to open a
conversation I must not rely on `/conversation/:id` but on the list and `/messages/:id`. It also raises what I had
noticed earlier: loggedUserId is exported from _app.tsx but imported nowhere. So getLoggedUserId() must be called
directly from the hooks. Once the plan is approved, I ask Claude Code to generate this base: the `api/` module, the
hooks, the QueryClient and the provider in _app.tsx. To be able to review reasonably, I prefer to ask it to write
one piece of logic at a time, starting with the tests, and once I approve it I ask it to move on to the next. I saw
no missing logic or slip on its part, the code looks clean to me and I check everything by running the tests
manually: tsc reports errors in every test file, the original one included, because @types/jest is not installed.
Jest still passes, and these errors would only be caught by a type check, added later in the CI. So I install it
with `npm i -D @types/jest@29`. I had 2 small fixes to make: in the original test, `toBeInTheDocument` was flagged
as an error because the jest-dom types were not declared. I also had a variable typed unknown in client.spec.ts
that I had missed during review and was able to fix. This whole step took me about 1 h, including the curl tests,
reviewing the plan, writing the report, etc.

Next, I plan to tackle the list, with useConversations ready for it, then the conversation view. I ask Claude Code
whether the logic holds and what pitfalls to avoid: it says yes, and as a pitfall, the date can break hydration
(toLocaleDateString() without a locale or time zone produces different HTML on the server and in the browser). For
the conversation list first, I ask CC to generate the tests first, in question-and-answer mode (for example, for
the tests: do we mock the API, the hook or fetch? I answer the API; then for the date display it offers either to
show the date as in the sketch, with the year if it differs from the current one, or in numeric form (dd/mm/YY); I
choose to stay faithful to the sketch; or another example, for the behaviour on a loading error: do I want the
error message shown alone, or a retry button? I choose the second option to best match the expectations of the
instructions). Once the test suite is satisfactory, I ask it to create the base skeleton of the list based on the
project sketches while keeping it responsive. I run the tests to check everything matches, then I review the code
and the rendering of each page. Once approved, I repeat this for the conversation view. During the questions, CC
asks me whether I think a day separator is useful; I decide to add it to make conversations more readable. What
was put in place for accessibility at this stage: role="log" on the message area so screen readers announce new
messages, role="status" for loading and role="alert" for errors. Also, the "Vous" (you) read by screen readers
before our own messages, a "Retour aux conversations" (back to conversations) label on the arrow and a label on the
input field. The blue bubbles are darkened for sufficient contrast (WCAG AA) and avatars are ignored by screen
readers since the name is written next to them. Then comes sending messages; I repeat the same process: generating
the tests, review, generating the base, running the tests, review. This time there was a bug: an error stayed
stuck behind the refetch. After sending, useSendMessage refetched the messages to resync with the server, but the
code waited for the refetch to finish before declaring the send complete. The error arrived after several seconds,
and in the meantime the user had no visual feedback on what was happening. This bug was found thanks to manual
testing in the browser. Two new tests were written to prevent any future regression, with a server that stops
responding and a server that goes down during use. This block took me about 1 h in total for the 3 iterations. At
this point, I have spent about 4 h on the test. I add a "checkpoint-4h" tag in git.

Next (bonuses), I think it will be useful to create a header at the top of the page to change the logged-in
user's id, and to turn the connection to the server on or off, to test all this more easily. So I ask Claude to
make a proposal on this by asking me questions. I find the questions and answers important and relevant to make
sure the need is well framed. However, I think it is more logical to build an ultra-light login/logout system,
where you simply enter the target account's id to log in. So I do another round of questions and answers with this
new idea. Cookies are chosen so that the Next.js server (its middleware) can see who is logged in (no HttpOnly:
this is not real authentication, just a quick account switcher for the demo). A small point: while checking the
login with account 4 of the db and opening conversation 3, the display said "Dernier message le 7 juillet 2021"
(last message on 7 July 2021) above "Aucun message pour le moment" (no messages yet), and looking at db.json, this
conversation does have a lastMessageTimestamp but no messages: this is inconsistent data (perhaps the timestamp was
not updated after a message was deleted, for example). So I decide that the loaded messages are authoritative and
that the date is no longer shown when a conversation is empty. A test is added to reproduce the case before the
fix. In the list, the date is still shown, but the messages of each conversation would have to be loaded. I prefer
to change the API to solve this problem. The middleware now reads the up-to-date database instead of its frozen
copy, which makes created conversations visible without restarting the server. It also computes
lastMessageTimestamp from the message data. For a conversation without messages, I now return null instead of the
stored value, which is a deviation from the swagger (which expects an integer). I also see that a GET on /user/:id
returns an array (empty with a 200 status for a non-existent account), not the object announced in the swagger
doc. My Claude being configured to flag security flaws in the code it writes (security-guidance plugin), it reveals
a flaw in the login: the return-address check only tested the beginning, allowing a redirect to a malicious site.
The fix being quick, it is done.

I test the application a bit, and realise that no time is displayed for messages, which I find makes it hard to
follow a real conversation. I choose to show the time only at the end of each series, as WhatsApp does for
example, but to keep the time (visually hidden) on every message for accessibility, so that a screen reader can
read the time of each message. I then start bonus 1: creating a conversation. I start with a curl and see 3
problems: the documented route does not work (address rewritten by routes.json), no validation, and no nickname
filled in. So, after writing the tests, I add the route to the middleware, validate the recipient (400/404), return
the existing conversation instead of a duplicate and fill in the nicknames on the server side. A second curl still
reveals an empty response (asynchronous file write) that the tests could not see, which was fixed right away. I can
then confidently move on to the code for creating a new conversation. While checking in the browser, I noticed a
defect from a previous commit: after the first message, the conversation with Patrick stayed at the bottom of the
list, without a date, even though the API did return the new date. useSendMessage refetched the messages without
refetching the list. A test was written to reproduce the case, and sending now refetches the list. For bonus 2, I
add to the header the selector to change the link with the API, to better simulate errors. Since it happens in
request(), I have a lot of freedom and add 3 common cases: server unreachable, 500 error and slow server (a 3-second
delay added to requests). This lets me add an indication when a message is not sent, in red, with the option to
retry or delete the message. Technically, the message is read from the failed sends kept by TanStack Query, not
from the message cache. That way, it survives the automatic refetch every 5 seconds. Once everything works, I
notice that "?next=%2F" is added to the URL by default, which is normal behaviour but makes the default URL
heavier. I fix this, which also simplified the code: the post-login redirect rule existed twice, once in the
middleware and once in the header. I test again in every direction and, for me, only a short list of things
remains to finish my submission: the full CI, accessibility and performance pushed further with keyboard
navigation, focus placed on the title, and a Lighthouse audit. Up to this point, I have spent about 6 h on the
project.

For the CI, this means adding the type check (tsc), lint and build. I test it on my own CI, which is similar to
GitHub's. For accessibility, I start by setting up keyboard navigation: focus on the h1, skipping the header with a
"Aller au contenu" (skip to content) link. For tests, I add jest-axe to the Jest tests (and therefore to the CI)
for accessibility. The good news is that every screen passes the axe rules. Once everything is built, I test
keyboard navigation, then run a Lighthouse test. As for possible server-side data prefetching, I wait to measure
the need with Lighthouse; with a performance score of 100 in the end, nothing calls for it at this stage. The best
practices score is 96 (missing favicon), and SEO is 50 (explained by the noindex I added so my subdomain is not
indexed). I can still add a meta description to raise the score as high as possible.

After reviewing the code as a whole and final testing, I allow myself a few small additions: a loading skeleton (on
4 screens: list, conversation header, messages and new conversation, with the size of the real elements), a signal
for silent list failures (a shared banner is now shown on the list, the new conversation page and the conversation
when a background refetch fails while data is displayed), E2E tests with Playwright (5 journeys, on desktop and
mobile, against the production build and the real API, with axe in the real browser including contrast, run in the
CI), protection against a redirect loop (during the Lighthouse audit, the browser looped between / and /connexion:
the server saw the session but the browser did not, one redirected to / and the other to /connexion), and to
perfect the Lighthouse score, a favicon and a meta description. After these changes, the Lighthouse score reaches
100 everywhere except SEO, the noindex being the only reason. I also fixed the layout shift Lighthouse had reported,
which the skeletons had not fixed. The session banner was the culprit, and I was able to find this thanks to
Lighthouse. Its space now being reserved, CLS drops from 0.06 to 0.001.

In total, I spent about 9 h on the whole test, with a good hour dedicated to writing this report. I still find it
useful to add a few points to the submission, above all updating the Swagger documentation (fixing the existing
discrepancies + reflecting my API changes), as well as SSR, which I was keen to build in this test because it is
useful for this type of application (the server now reads the cookie, prefetches the data and sends a page already
filled in, without a skeleton. I handled several pitfalls such as dates lost when going through JSON, messages of
someone else's conversation that must not end up in the HTML, and an API that is down or slow and must not block
the page). In the same spirit, I added real time: the API notifies the browser through SSE as soon as a message or a
conversation is created, and only the two participants are notified. I preferred SSE to WebSockets since the
information only goes from the server to the client. The signal only contains the conversation id, which the app
refetches. A new message now appears in less than a second, versus up to 5 before, and regular polling becomes the
fallback if the stream is cut. The main pitfall was the server's response compression, which would have held back
the signals. These additions represent about 1 h, which brings the total time to 10 h.

Notes:
- I used Claude Code in a measured and verified way. In my view, Claude Code is useful to lay down a working base
  quickly within a limited time. For production-ready code, manually implementing a more precise mockup would have
  been necessary. The most important thing is to generate small pieces each time so they can be reviewed, just as
  you review yourself after developing a feature. The bugs encountered and fixed along the way are a good example:
  they would probably have been buried in a larger code generation. Reviewing code certainly takes time but remains
  essential to me in order to 1) make sure the logic matches the need, 2) fix possible mistakes: AI makes them too,
  and 3) knowing the code remains important, for example to be able to make a change if the AI is no longer
  available.
- This being a frontend test, I answered the front-end problems as best I could, but I allowed myself some latitude
  regarding the API itself, given the fullstack nature of the position. Some changes were made directly in the API
  to fix data consistency before it reaches the front end.
- With more time, my priority would have been to use the token stored in the db to validate that requests really
  come from the logged-in user: today the client sends authorId itself, so anyone can write on behalf of someone
  else (Authorization header, 401 refusal). This is the API's big security flaw. It would require touching the whole
  chain: the database, the middleware, the login and request(). Then, an idempotency key on sending (today, clicking
  retry after a lost response creates a duplicate), pagination of messages for long conversations, per-client rate
  limiting on sending, caching /users since it rarely changes, and a PWA.

---

<details>
<summary>Énoncé d'origine</summary>

# Context :

At leboncoin, our users can share messages about a transaction, or ask for informations about any products.

Your job is to create the interface to consult those messages.
The interface needs to work on both desktop & mobile devices.

In addition to your code, a README explaining your thought process and your choices would be appreciated.

# Exercise :

- Display a list of all the conversations
- Allow the user to select a conversation
  - Inside the conversation, there is a list of all the messages between these two users.
  - As a user, you can type and send new messages in this conversation

**As your application can be used by millions of users, make sure to provide some robust safety guards.**

### Sketches :

Obvisouly, it is up to you to make something nice and pretty, you are free to design it the way you like. The sketches are here to give you an idea on how it should look.

<details>
  <summary>Click to see the sketches</summary>
  
Mobile list :

![](./sketches/list-mobile.jpg)

Desktop list :

![](./sketches/list-desktop.jpg)

Mobile conversation :

![](./sketches/conv-mobile.jpg)

Desktop conversation :

![](./sketches/conv-desktop.jpg)

</details>

### API :

You can find the API swagger file in `docs/api-swagger.yaml`.

For a better readibility, you can view it on [https://leboncoin.tech/frontend-technical-test/](https://leboncoin.tech/frontend-technical-test/).

---

## Bonus 1 :

We provide some conversation samples, but can you improve the app so the user can now create new conversations ?

## Bonus 2 :

Our infrastructure is a bit shaky.. Sometimes the servers are crashing. “It’s not you, it’s me”, but maybe you can display something nice to warn the user and handle it gracefully.

## Do you want to make the app even better ?

Feel free to make as many improvements as you like.
We love creativity and technical challenges.

If you are out of ideas, here are some thoughts :

- As we want to reach our users anywhere, we need to make sure the app is performing well. What can you do to make it really fast ?

- Our goal is to support everybody in the country, including people with disabilities. As a good citizen and a good developer, can you make sure the app is accessible for everyone ?

- We all love to relax after a hard day’s work. It would be a shame if we didn’t feel confident enough about the upcoming automatic deployment. Are you sure everything has been tested thoroughly ?

</details>
