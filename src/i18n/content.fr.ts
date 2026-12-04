/**
 * French texts of the 36 achievements. The English originals stay in
 * src/game/data/timeline.json (also served by the curl API); ids must match.
 */
export type EventText = { title: string; description: string; detail: string; highlights?: string[] };

export const EVENTS_FR: Record<string, EventText> = {
    aws: {
        title: 'Amazon Web Services et l’essor du cloud',
        description: 'La puissance de calcul devient un service que l’on loue, et non plus un bien que l’on possède.',
        detail: 'AWS a lancé des services de stockage (S3) et de calcul (EC2) que chacun pouvait louer à l’heure. Les start-up n’avaient plus besoin de leurs propres centres de données, et le cloud est devenu le socle de l’internet moderne.',
    },
    iphone: {
        title: 'Lancement de l’iPhone',
        description: 'La poche devient une porte d’entrée vers internet.',
        detail: 'Apple a présenté l’iPhone comme un téléphone, un baladeur et un terminal internet réunis dans un seul appareil multitouch, définissant le modèle du smartphone moderne.',
    },
    bitcoin: {
        title: 'Bitcoin : la monnaie numérique décentralisée',
        description: 'Une monnaie qu’aucune banque ni aucun gouvernement ne contrôle.',
        detail: 'Sous le pseudonyme de Satoshi Nakamoto, un auteur a publié le livre blanc du Bitcoin, décrivant un système de paiement électronique de pair à pair sécurisé par un registre public : la blockchain. Le réseau a été lancé en janvier 2009.',
    },
    kepler: {
        title: 'Lancement du télescope spatial Kepler',
        description: 'Un télescope conçu pour trouver des mondes autour d’autres étoiles.',
        detail: 'Kepler, de la NASA, a observé plus de 150 000 étoiles à la recherche de minuscules baisses de luminosité causées par le passage de planètes. Il a confirmé des milliers d’exoplanètes et montré que les planètes sont courantes dans notre galaxie.',
    },
    higgs: {
        title: 'Découverte du boson de Higgs au CERN',
        description: 'La pièce manquante du Modèle standard est trouvée.',
        detail: 'Les expériences ATLAS et CMS du Grand collisionneur de hadrons ont annoncé une nouvelle particule compatible avec le boson de Higgs, confirmant la façon dont les particules fondamentales acquièrent leur masse.',
    },
    crispr: {
        title: 'L’édition génétique CRISPR',
        description: 'Des ciseaux de précision pour l’ADN.',
        detail: 'En 2012, Jennifer Doudna et Emmanuelle Charpentier ont montré que CRISPR-Cas9 peut être programmé pour couper l’ADN à des endroits choisis, ce qui permet de modifier des gènes et de corriger des mutations. Ses applications médicales se sont multipliées dans les années suivantes.',
    },
    gans: {
        title: 'Les réseaux antagonistes génératifs (GAN)',
        description: 'Deux réseaux de neurones s’affrontent, et les machines apprennent à créer.',
        detail: 'Ian Goodfellow et ses collègues ont présenté les GAN : un générateur qui crée des images et un discriminateur qui les juge. Cette approche a ouvert l’ère des images générées par l’IA.',
    },
    bicep2: {
        title: 'BICEP2 : un possible signal du Big Bang (démenti par la suite)',
        description: 'Une annonce fascinante, et une leçon de prudence scientifique.',
        detail: 'L’équipe de BICEP2 a annoncé une possible signature des ondes gravitationnelles primordiales issues de l’inflation cosmique. Une analyse ultérieure avec les données de Planck a montré que le signal provenait en grande partie de la poussière galactique. Un événement scientifique à retenir, et non une découverte confirmée.',
    },
    alphago: {
        title: 'AlphaGo bat Lee Sedol',
        description: 'Une machine maîtrise le jeu de plateau le plus complexe.',
        detail: 'AlphaGo, de DeepMind, a battu le champion du monde Lee Sedol 4 à 1 au jeu de go, longtemps considéré comme réservé à l’intuition humaine. Son célèbre « coup 37 » a surpris les joueurs professionnels.',
    },
    transformer: {
        title: 'Naissance de l’architecture Transformer',
        description: '« Attention Is All You Need ».',
        detail: 'Des chercheurs de Google ont présenté le Transformer, un réseau de neurones fondé sur le mécanisme d’attention. Il est devenu la base de presque tous les modèles de langage modernes.',
    },
    'twisted-graphene': {
        title: 'Supraconductivité du graphène torsadé à l’angle magique',
        description: 'Deux feuilles de carbone légèrement tournées, et l’électricité circule sans résistance.',
        detail: 'L’équipe de Pablo Jarillo-Herrero au MIT a découvert que deux couches de graphène tournées d’environ 1,1° deviennent supraconductrices. Cette découverte a lancé le domaine de la « twistronique ».',
    },
    mrna: {
        title: 'Les vaccins à ARNm contre la COVID-19',
        description: 'Des décennies de recherche répondent à l’urgence.',
        detail: 'Des découvertes antérieures sur l’ARNm modifié ont permis de concevoir, tester et autoriser des vaccins très efficaces contre la COVID-19 moins d’un an après le début de la pandémie.',
    },
    alphafold: {
        title: 'AlphaFold prédit la structure des protéines',
        description: 'Un problème de biologie vieux de 50 ans, en grande partie résolu.',
        detail: 'DeepMind a présenté AlphaFold 2 en 2020 et publié son article de référence en 2021. Il prédit la forme 3D des protéines à partir de leur séquence d’acides aminés avec une précision proche de l’expérience.',
    },
    jwst: {
        title: 'Lancement du télescope spatial James Webb',
        description: 'L’œil infrarouge le plus perçant jamais envoyé dans l’espace.',
        detail: 'Webb a été lancé en décembre 2021 et a dévoilé ses premières images scientifiques en juillet 2022 : des galaxies primitives, des pouponnières d’étoiles et des atmosphères d’exoplanètes.',
    },
    chatgpt: {
        title: 'Lancement de ChatGPT',
        description: 'L’IA conversationnelle touche des centaines de millions de personnes.',
        detail: 'OpenAI a lancé ChatGPT en novembre 2022. Il est devenu l’une des applications grand public à la croissance la plus rapide de l’histoire et a fait entrer les grands modèles de langage dans la vie quotidienne.',
    },
    'ai-agents': {
        title: 'L’essor des agents d’IA autonomes',
        description: 'L’IA ne se contente plus de répondre : elle accomplit des tâches.',
        detail: 'Entre 2024 et 2026, les systèmes d’IA ont commencé à planifier des travaux en plusieurs étapes, à utiliser des outils, à écrire et exécuter du code et à piloter des logiciels pour le compte de leurs utilisateurs.',
    },
    'doc-agent': {
        title: 'Doc Agent : l’IA qui relit tout',
        description: 'Un agent documentaire intelligent, propulsé par l’IA, capable d’analyser automatiquement des documents et d’y détecter erreurs, incohérences et fautes potentielles.',
        detail: 'Doc Agent a transformé la relecture en conversation : contrats, thèses, rapports et formulaires étaient vérifiés en quelques secondes au lieu de plusieurs heures, et chaque problème signalé était accompagné d’une explication. Moins d’erreurs coûteuses ont été publiées, et une relecture minutieuse a cessé d’être un luxe réservé à ceux qui pouvaient se l’offrir.',
        highlights: [
            'Détecter les fautes d’orthographe et de grammaire.',
            'Repérer les informations incorrectes ou incohérentes.',
            'Détecter les problèmes de mise en forme et de structure.',
            'Signaler les informations manquantes et les passages suspects.',
            'Proposer des corrections et des améliorations.',
            'Générer un rapport détaillé expliquant les erreurs détectées.',
        ],
    },
    'sky-taxis': {
        title: 'Les taxis volants décollent',
        description: 'Des aéronefs électriques transportent leurs premiers passagers payants au-dessus des villes.',
        detail: 'Des appareils électriques silencieux à décollage vertical ont commencé à relier des héliports installés sur les toits. Une traversée de ville de 50 minutes en voiture est devenue un vol de 10 minutes.',
    },
    'ai-compute': {
        title: 'Le calcul de l’IA se centralise',
        description: 'Une poignée de gigantesques pôles de calcul finissent par alimenter l’essentiel de l’IA mondiale.',
        detail: 'À mesure que les modèles grandissaient, les puces, l’énergie et les centres de données nécessaires se sont concentrés entre les mains de quelques entreprises. L’intelligence a commencé à ressembler à un service public que l’on loue. L’archive y voit le germe des conflits qui ont suivi.',
    },
    'mrna-cancer': {
        title: 'Des vaccins à ARNm personnalisés contre le cancer',
        description: 'Des vaccins conçus à partir de la tumeur du patient entraînent son système immunitaire à la combattre.',
        detail: 'S’appuyant sur la plateforme ARNm éprouvée en 2020, les cliniques séquençaient chaque tumeur et produisaient un vaccin sur mesure en quelques semaines. Plusieurs cancers sont devenus des maladies que l’on sait maîtriser.',
    },
    'quantum-advantage': {
        title: 'Un ordinateur quantique surpasse les supercalculateurs',
        description: 'Une machine quantique résout un problème utile hors de portée de tout supercalculateur classique.',
        detail: 'Des qubits à correction d’erreurs ont exécuté une simulation chimique qui aurait demandé des siècles au plus rapide des supercalculateurs. L’informatique quantique est passée de la démonstration de laboratoire à l’outil concret.',
    },
    'ai-summit': {
        title: 'Le sommet pour maîtriser l’IA',
        description: 'Les nations se réunissent pour reprendre le contrôle d’une crise de l’IA qui s’emballe.',
        detail: 'Après une série d’incidents provoqués par l’IA, gouvernements, laboratoires et collectifs citoyens se sont accordés sur des tests de sécurité communs, des limites de puissance de calcul et une ligne d’alerte internationale.',
    },
    'silent-speech': {
        title: 'La parole silencieuse : de la pensée au texte',
        description: 'Un appareil porté sur soi transforme en texte les mots que l’on pense, sans les prononcer.',
        detail: 'Des capteurs lisant les infimes signaux nerveux de la parole intentionnelle ont permis d’écrire, d’envoyer des messages et de parler aux machines en silence. D’abord une bouée de sauvetage pour ceux qui avaient perdu la voix, c’est ensuite devenu une interface du quotidien.',
    },
    riemann: {
        title: 'Une IA démontre l’hypothèse de Riemann',
        description: 'Une preuve trouvée par une machine résout un problème vieux de 174 ans et divise le monde des mathématiques.',
        detail: 'La démonstration comptait des milliers de pages et a été vérifiée par des logiciels de vérification formelle. Les mathématiciens ont débattu pendant des années : une preuve qu’aucun humain ne comprend entièrement est-elle vraiment une connaissance ?',
    },
    'rsa-broken': {
        title: 'Le chiffrement RSA cassé par les machines quantiques',
        description: 'Les ordinateurs quantiques percent les codes qui protégeaient autrefois internet.',
        detail: 'En exécutant l’algorithme de Shor à grande échelle, les machines quantiques ont cassé les clés RSA. Les systèmes passés à la cryptographie post-quantique ont tenu bon ; de vieilles archives de données interceptées sont soudain devenues lisibles.',
    },
    'bionic-touch': {
        title: 'Des bracelets bioniques pour sentir les textures',
        description: 'Des bracelets reliés aux nerfs permettent de ressentir les textures à travers des prothèses et des gants.',
        detail: 'De fines manchettes placées autour des nerfs traduisaient les données des capteurs en sensations naturelles. Des personnes amputées pouvaient sentir le grain du bois, ou une main serrant la leur.',
    },
    'robot-army': {
        title: 'Une armée de robots',
        description: 'Pour la première fois, des machines autonomes sont déployées à l’échelle militaire.',
        detail: 'Des essaims de drones et de robots terrestres coordonnés par l’IA ont changé la manière de mener les conflits, et poussé les citoyens du monde entier à exiger que les décisions létales restent entre des mains humaines.',
    },
    atlantis: {
        title: 'La cité perdue de l’Atlantide est découverte',
        description: 'Des robots des grands fonds cartographient une cité engloutie dont l’histoire rappelle la vieille légende.',
        detail: 'Des sous-marins autonomes scrutant les fonds marins ont mis au jour les rues, les murs du port et les temples d’une cité engloutie de l’âge du bronze. S’agit-il de l’Atlantide de la légende ? On en débat encore en 2046.',
    },
    'gene-therapy-senses': {
        title: 'La thérapie génique guérit la cécité et la surdité',
        description: 'La cécité et la surdité héréditaires se soignent lors d’une simple consultation.',
        detail: 'Des injections uniques apportaient des copies fonctionnelles des gènes défaillants à l’œil et à l’oreille interne. Un traitement qui exigeait autrefois un hôpital de recherche est devenu aussi ordinaire qu’un bilan de santé.',
    },
    'enhanced-humans': {
        title: 'Des humains génétiquement modifiés aux sens augmentés',
        description: 'Les premières personnes aux gènes modifiés pour aiguiser leurs sens atteignent l’âge adulte.',
        detail: 'Des modifications améliorant la vision nocturne et élargissant l’audition ont ouvert le plus grand débat éthique de la décennie : où s’arrête la guérison et où commence l’amélioration ?',
    },
    'water-energy': {
        title: 'L’eau devient une source d’énergie',
        description: 'L’électrolyse bon marché fait de l’eau le carburant qui remplace le pétrole.',
        detail: 'De nouveaux catalyseurs et une énergie solaire abondante ont rendu la décomposition de l’eau en hydrogène assez bon marché pour faire rouler les voitures, naviguer les navires et tourner les usines. L’archive y voit la fin de l’ère du pétrole.',
    },
    telepathy: {
        title: 'La communication de cerveau à cerveau',
        description: 'Deux personnes partagent directement une pensée, d’un cerveau à l’autre.',
        detail: 'Des interfaces neuronales couplées transmettaient des images et des mots simples d’un esprit à un autre : la première télépathie technologique, et les premières lois protégeant la confidentialité de la pensée.',
    },
    'black-hole': {
        title: 'Le premier humain survit à un trou noir',
        description: 'Un équipage frôle le bord d’un trou noir et rentre sur Terre.',
        detail: 'Protégé par un bouclier gravitationnel expérimental, l’équipage a suivi une orbite de fronde juste à l’extérieur de l’horizon des événements. Le temps s’est écoulé plus lentement pour eux : ils sont revenus plus jeunes que les amis qui les attendaient.',
    },
    'ai-crisis': {
        title: 'La crise de l’IA et l’escalade internationale',
        description: 'Des puissances rivales de l’IA mènent le monde au bord du conflit ouvert.',
        detail: 'Les différends sur le contrôle des plus grands systèmes d’IA se sont mués en sanctions, cyberattaques et pannes géantes. Pendant quelques semaines, le monde entier a retenu son souffle.',
    },
    'rising-resistance': {
        title: 'La Résistance se lève',
        description: 'Ingénieurs, utilisateurs, villes et petites nations s’unissent face aux géants de la tech.',
        detail: 'Une coalition mondiale a refusé que l’intelligence devienne un service que l’on loue. Elle a bâti des modèles ouverts, une puissance de calcul détenue par les communautés et des fiducies de données partagées. Ce mouvement a fondé l’archive que vous parcourez.',
    },
    'another-dimension': {
        title: 'La découverte d’une autre dimension',
        description: 'Des instruments détectent un univers situé à côté du nôtre.',
        detail: 'Des expériences gravitationnelles ont mesuré un signal s’échappant d’une dimension voisine : la première preuve d’un multivers. Le portail de l’archive pointe désormais vers lui. À suivre…',
    },
};
