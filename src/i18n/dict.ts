import type { Lang } from './context';

/** A string translated into all three supported languages. */
export type Tri = Record<Lang, string>;

export function t(entry: Tri, lang: Lang): string {
  return entry[lang];
}

/** Order of the [zh, en, fr] tuple used by Project.desc. */
export const LANG_ORDER: Lang[] = ['zh', 'en', 'fr'];

/** Pick the right entry from a [zh, en, fr] tuple for the given language. */
export function pickTuple(tuple: readonly [string, string, string], lang: Lang): string {
  return tuple[LANG_ORDER.indexOf(lang)];
}

/**
 * All static UI copy, grouped by area. Data-driven copy (projects, photos)
 * lives alongside the data in src/data and is translated there.
 */
export const dict = {
  nav: {
    home: { zh: '首页', en: 'Home', fr: 'Accueil' },
    projects: { zh: '项目', en: 'Projects', fr: 'Projets' },
    photos: { zh: '照片', en: 'Photos', fr: 'Photos' },
    about: { zh: '关于', en: 'About', fr: 'À propos' },
    cv: { zh: '履历', en: 'CV', fr: 'CV' },
    contact: { zh: '联系', en: 'Contact', fr: 'Contact' },
    available: { zh: '可接单', en: 'Available', fr: 'Disponible' },
    downloadCv: { zh: '下载履历 ↓', en: 'Download CV ↓', fr: 'Télécharger le CV ↓' },
  },

  home: {
    room: {
      hint: { zh: '点击物品进入 · 拖拽旋转', en: 'Click an object · Drag to rotate', fr: 'Cliquez un objet · Glissez pour tourner' },
      night: { zh: '关灯', en: 'Lights off', fr: 'Éteindre' },
      day: { zh: '开灯', en: 'Lights on', fr: 'Allumer' },
    },
    heroTag: {
      zh: '全栈开发 × 风光摄影 · 巴黎',
      en: 'Full-stack Development × Landscape Photography · Paris',
      fr: 'Développement full-stack × Photographie · Paris',
    },
    bio: {
      zh: '全栈开发者，巴黎西岱大学（Université Paris Cité）计算机 BUT 毕业，现 M1 网络安全工程师（alternance）。用代码构建应用，也用镜头记录山川的光与地貌。可接开发与风光摄影合作。',
      en: 'Full-stack developer in Paris — Computer Science BUT graduate of Université Paris Cité, now an M1 Cybersecurity engineer (work-study). I build applications with code and capture the light and landscapes of the wild through my lens. Open to development and landscape-photography collaborations.',
      fr: "Développeur full-stack à Paris — diplômé d'un BUT Informatique de l'Université Paris Cité, en M1 Cybersécurité en alternance. Je construis des applications et photographie les paysages — ouvert aux collaborations.",
    },
    ctaProjects: { zh: '查看项目 →', en: 'View Projects →', fr: 'Voir les projets →' },
    ctaCv: { zh: '下载履历 ↓', en: 'Download CV ↓', fr: 'Télécharger le CV ↓' },
    featuredLabel: {
      zh: '精选项目 · Travaux sélectionnés',
      en: 'Selected Work · Featured Projects',
      fr: 'Travaux sélectionnés',
    },
    featuredTitle: { zh: '最近在做的', en: 'Recent Work', fr: 'Travaux récents' },
    featuredAll: { zh: '全部项目 →', en: 'All projects →', fr: 'Tous les projets →' },
    aboutLabel: { zh: '关于 · À propos', en: 'About · À propos', fr: 'À propos' },
    aboutText: {
      zh: '我相信好照片和好代码都来自同一种注意力 —— 对光、节奏与细节的执着。',
      en: 'I believe good photos and good code come from the same kind of attention — a devotion to light, rhythm and detail.',
      fr: 'Je crois que les bonnes photos et le bon code naissent de la même attention — au rythme, à la lumière et au détail.',
    },
    aboutLink: { zh: '了解更多 →', en: 'Learn more →', fr: 'En savoir plus →' },
  },

  about: {
    tag: { zh: '关于我 · À propos · About', en: 'About Me · À propos', fr: 'À propos de moi' },
    portraitLabel: {
      zh: 'PORTRAIT · 替换为你的照片',
      en: 'PORTRAIT · Replace with your photo',
      fr: 'PORTRAIT · Remplacez par votre photo',
    },
    statCyber: { zh: '网络安全 / Cybersécurité', en: 'Cybersecurity', fr: 'Cybersécurité' },
    statBased: { zh: '常驻 / Basé à', en: 'Based in', fr: 'Basé à' },
    statLangs: { zh: '语言 / langues', en: 'languages', fr: 'langues' },
    bio: {
      zh: '我是王世洪（Shihong），一名全栈开发者，巴黎西岱大学（Université Paris Cité）计算机 BUT 毕业，现 M1 网络安全工程师（alternance）。多年的开发经验让我能独立完成从前端、后端到数据库与运维的完整项目。工作之外，我是一名风光摄影爱好者，喜欢在旅途中记录自然的光线与地貌。',
      en: "I'm Shihong Wang — a full-stack developer in Paris, graduate of a Computer Science BUT from Université Paris Cité, currently pursuing an M1 in Cybersecurity (work-study). My experience lets me carry projects end to end: frontend, backend, databases and ops. Off the clock, I'm a landscape photographer chasing natural light on the road.",
      fr: "Développeur full-stack à Paris, diplômé d'un BUT Informatique de l'Université Paris Cité, en M1 Cybersécurité en alternance. Je mène les projets de bout en bout, du frontend à l'ops, et je photographie les paysages en voyage.",
    },
    approachHeader: { zh: '怎么工作 · Approche', en: 'How I Work · Approach', fr: 'Ma façon de travailler' },
    approach1Title: { zh: '先看，再拍 / Observer', en: 'Look first, then shoot', fr: 'Observer' },
    approach1Desc: {
      zh: '每个项目都从观察开始 —— 理解场景、光和人，再决定按下快门或写下第一行代码。',
      en: 'Every project starts with observation — understanding the scene, the light and the people before pressing the shutter or writing the first line of code.',
      fr: "Chaque projet commence par l'observation — comprendre la scène, la lumière et les gens avant de déclencher ou d'écrire la première ligne de code.",
    },
    approach2Title: { zh: '克制即风格 / Restraint', en: 'Restraint is style', fr: 'La retenue' },
    approach2Desc: {
      zh: '少即是多。删掉多余的元素，让光、留白和节奏自己说话。',
      en: 'Less is more. Remove the excess and let light, negative space and rhythm speak for themselves.',
      fr: "Moins, c'est plus. Retirer le superflu et laisser parler la lumière, le vide et le rythme.",
    },
    approach3Title: { zh: '交付到底 / Ship it', en: 'Ship it', fr: 'Livrer' },
    approach3Desc: {
      zh: '从想法到成片、从原型到上线 —— 我对最终的完成度负责。',
      en: 'From idea to final frame, from prototype to production — I own the finish.',
      fr: "De l'idée à l'image finale, du prototype à la mise en ligne — je réponds du résultat final.",
    },
    workspace: {
      tag: { zh: '工作台 · Setup', en: 'Workspace · Setup', fr: 'Espace de travail · Setup' },
      title: { zh: '我的房间', en: 'My Room', fr: 'Ma pièce' },
      desc: {
        zh: '代码和照片都是在这张桌子上完成的：桃木色升降桌、白色海景房主机、双屏和一把人体工学椅。',
        en: 'Where the code and the photo edits happen: a peach-wood standing desk, a white panoramic PC build, dual monitors and an ergonomic chair.',
        fr: "Là où naissent le code et les retouches : bureau assis-debout couleur bois de pêcher, tour blanche panoramique, double écran et fauteuil ergonomique.",
      },
      hint: { zh: '拖拽旋转视角', en: 'Drag to look around', fr: 'Glissez pour explorer' },
      stand: { zh: '升到站姿', en: 'Raise desk', fr: 'Monter le bureau' },
      sit: { zh: '降回坐姿', en: 'Lower desk', fr: 'Baisser le bureau' },
      night: { zh: '关灯', en: 'Lights off', fr: 'Éteindre' },
      day: { zh: '开灯', en: 'Lights on', fr: 'Allumer' },
    },
  },

  cv: {
    subtitle: {
      zh: '全栈开发者 · 风光摄影 · Développeur full-stack',
      en: 'Full-stack Developer · Landscape Photography',
      fr: 'Développeur full-stack · Photographie de paysage',
    },
    download: { zh: '导出 PDF / Télécharger ↓', en: 'Export PDF ↓', fr: 'Télécharger le PDF ↓' },
    expertise: { zh: '专长 · Expertise', en: 'Expertise', fr: 'Expertise' },
    fullstackTitle: { zh: '全栈开发 · Full-stack', en: 'Full-stack Development', fr: 'Développement full-stack' },
    fullstackSub: {
      zh: '前端 · 后端 · 数据库 · 运维',
      en: 'Frontend · Backend · Databases · Ops',
      fr: 'Frontend · Backend · Bases de données · Ops',
    },
    fullstackDesc: {
      zh: '独立完成从前端、后端到数据库设计与部署运维的完整项目，注重工程质量与性能。',
      en: 'Delivering complete projects end to end — frontend, backend, database design, deployment and ops — with a focus on engineering quality and performance.',
      fr: "Projets menés de bout en bout — frontend, backend, conception de bases de données, déploiement et ops — avec un souci de qualité et de performance.",
    },
    appTitle: { zh: '应用软件开发 · Applications', en: 'Application Development', fr: 'Développement applicatif' },
    appSub: {
      zh: 'Web & 软件 · 数据库管理',
      en: 'Web & software · Database management',
      fr: 'Web & logiciel · Gestion de bases de données',
    },
    appDesc: {
      zh: '构建可用、可维护的应用软件，负责数据库管理与项目长期运维。',
      en: 'Building usable, maintainable software, handling database management and long-term project operations.',
      fr: "Applications utilisables et maintenables, gestion des bases de données et exploitation à long terme.",
    },
    education: { zh: '教育 · Formation', en: 'Education', fr: 'Formation' },
    eduLabelOngoing: { zh: '在读 / En cours', en: 'Ongoing', fr: 'En cours' },
    eduLabelObtained: { zh: '已获 / Obtenu', en: 'Obtained', fr: 'Obtenu' },
    masterTitle: { zh: '网络工程硕士 (M1)', en: "Master's in Network Engineering (M1)", fr: 'Master 1 Ingénierie Réseau' },
    masterSub: {
      zh: 'Master 1 Ingénierie Réseau · Université Paris Cité',
      en: 'M1 Network Engineering · Université Paris Cité',
      fr: 'Master 1 Ingénierie Réseau · Université Paris Cité',
    },
    licenceTitle: { zh: '计算机科学 学士', en: "Bachelor's in Computer Science", fr: 'Licence Informatique' },
    licenceSub: {
      zh: 'Licence Informatique · Université Paris Cité',
      en: 'Licence Informatique · Université Paris Cité',
      fr: 'Licence Informatique · Université Paris Cité',
    },
    skills: { zh: '技能 · Compétences', en: 'Skills', fr: 'Compétences' },
    skillPhoto: { zh: '摄影 / Photographie', en: 'Photography', fr: 'Photographie' },
    skillDev: { zh: '开发 / Développement', en: 'Development', fr: 'Développement' },
    tagPaysage: { zh: '风光 / Paysage', en: 'Landscape', fr: 'Paysage' },
    tagVoyage: { zh: '旅行 / Voyage', en: 'Travel', fr: 'Voyage' },
    tagLr: { zh: '后期 LR', en: 'Editing (LR)', fr: 'Retouche LR' },
    tagCompo: { zh: '构图 / Compo', en: 'Composition', fr: 'Composition' },
    tagFullstack: { zh: '全栈开发', en: 'Full-stack', fr: 'Full-stack' },
    tagApp: { zh: '应用开发', en: 'App development', fr: 'Développement applicatif' },
    tagDb: { zh: '数据库管理', en: 'Database management', fr: 'Gestion de BDD' },
    tagOps: { zh: '项目运维', en: 'Project ops', fr: 'Exploitation' },
    langs: { zh: '语言 · Langues', en: 'Languages', fr: 'Langues' },
    langZh: { zh: '中文 / Chinois', en: 'Chinese', fr: 'Chinois' },
    langEn: { zh: 'English / Anglais', en: 'English', fr: 'Anglais' },
    langFr: { zh: 'Français / 法语', en: 'French', fr: 'Français' },
    levelNative: { zh: '母语 · Natif', en: 'Native', fr: 'Natif' },
  },

  contact: {
    tag: {
      zh: '联系 · Contact · 一起做点东西',
      en: 'Contact · Let’s make something',
      fr: 'Contact · Faisons quelque chose',
    },
    title: { zh: '勾搭一下', en: 'Get in touch', fr: 'Contactez-moi' },
    titleSub: { zh: 'Travaillons ensemble.', en: "Let's work together.", fr: 'Travaillons ensemble.' },
    copy: { zh: '复制 / Copier', en: 'Copy', fr: 'Copier' },
    copied: { zh: '已复制 ✓ Copié', en: 'Copied ✓', fr: 'Copié ✓' },
    labelName: { zh: '姓名 / Nom', en: 'Name', fr: 'Nom' },
    labelEmail: { zh: '邮箱 / Email', en: 'Email', fr: 'Email' },
    labelMessage: { zh: '消息 / Message', en: 'Message', fr: 'Message' },
    phName: { zh: '你的名字', en: 'Your name', fr: 'Votre nom' },
    phEmail: { zh: 'your@email.com', en: 'your@email.com', fr: 'votre@email.com' },
    phMessage: { zh: '说说你的想法...', en: 'Tell me your idea...', fr: 'Dites-moi votre idée...' },
    errName: { zh: '姓名至少 2 个字符', en: 'Name must be at least 2 characters', fr: 'Le nom doit faire au moins 2 caractères' },
    errEmail: { zh: '请输入有效的邮箱地址', en: 'Please enter a valid email address', fr: 'Veuillez saisir une adresse e-mail valide' },
    errMessage: { zh: '消息至少 10 个字符', en: 'Message must be at least 10 characters', fr: 'Le message doit faire au moins 10 caractères' },
    errSubmit: { zh: '提交失败，请稍后重试', en: 'Submission failed, please try again later', fr: "Échec de l'envoi, réessayez plus tard" },
    errNetwork: { zh: '网络错误，请稍后重试', en: 'Network error, please try again later', fr: 'Erreur réseau, réessayez plus tard' },
    success: { zh: '消息已发送 ✓ Message envoyé', en: 'Message sent ✓', fr: 'Message envoyé ✓' },
    submitting: { zh: '发送中...', en: 'Sending...', fr: 'Envoi...' },
    submit: { zh: '发送 / Envoyer', en: 'Send', fr: 'Envoyer' },
    cardPhotoLabel: { zh: '风光摄影 / Photo', en: 'Photography', fr: 'Photographie' },
    cardCodeLabel: { zh: '代码 / Code', en: 'Code', fr: 'Code' },
    cardEmailLabel: { zh: '邮件 / Email', en: 'Email', fr: 'Email' },
    cardStatusLabel: { zh: '状态 / Statut', en: 'Status', fr: 'Statut' },
    cardStatus: { zh: '● 可接单', en: '● Available', fr: '● Disponible' },
    cardReply: {
      zh: '通常 24h 内回复 · Réponse sous 24h',
      en: 'Usually replies within 24h',
      fr: 'Réponse sous 24h',
    },
    location: { zh: '巴黎 · Paris · France · GMT+1', en: 'Paris · France · GMT+1', fr: 'Paris · France · GMT+1' },
  },

  projects: {
    label: { zh: '作品 · Travaux · Selected Work', en: 'Selected Work · Travaux', fr: 'Travaux sélectionnés' },
    filterAll: { zh: '全部 / Tout', en: 'All', fr: 'Tout' },
    filterPhoto: { zh: '摄影 / Photo', en: 'Photo', fr: 'Photo' },
    filterDev: { zh: '开发 / Dev', en: 'Dev', fr: 'Dev' },
    filterFilm: { zh: '影像 / Film', en: 'Film', fr: 'Film' },
    count: { zh: '个项目', en: 'projects', fr: 'projets' },
  },

  projectDetail: {
    breadcrumb: { zh: '项目 / Projets', en: 'Projects', fr: 'Projets' },
    role: { zh: '角色 / Rôle', en: 'Role', fr: 'Rôle' },
    client: { zh: '客户 / Client', en: 'Client', fr: 'Client' },
    year: { zh: '年份 / Année', en: 'Year', fr: 'Année' },
    tags: { zh: '标签 / Tags', en: 'Tags', fr: 'Tags' },
    viewWork: { zh: '查看作品 ↗', en: 'View work ↗', fr: "Voir le projet ↗" },
  },

  photos: {
    tag: { zh: '影像 · Photographie · Gallery', en: 'Photography · Gallery', fr: 'Photographie · Galerie' },
    filterAll: { zh: '全部 · Tout', en: 'All', fr: 'Tout' },
    italy: { zh: '意大利 · Italie', en: 'Italy', fr: 'Italie' },
    nice: { zh: '尼斯 · Nice', en: 'Nice', fr: 'Nice' },
    spain: { zh: '西班牙 · Espagne', en: 'Spain', fr: 'Espagne' },
    strasbourg: { zh: '斯特拉斯堡 · Strasbourg', en: 'Strasbourg', fr: 'Strasbourg' },
    paris: { zh: '巴黎 · Paris', en: 'Paris', fr: 'Paris' },
    chine: { zh: '中国 · Chine', en: 'China', fr: 'Chine' },
    'mont-saint-michel': { zh: '圣米歇尔山 · Mont-Saint-Michel', en: 'Mont-Saint-Michel', fr: 'Mont-Saint-Michel' },
  },

  footer: {
    ctaLabel: { zh: '有项目想聊聊? · On en parle?', en: 'Got a project? · Let’s talk', fr: 'Un projet ? · On en parle ?' },
    ctaTitle: { zh: '勾搭一下 ↗', en: 'Get in touch ↗', fr: 'Contactez-moi ↗' },
    rights: { zh: '© 2026 王世洪 · Tous droits réservés', en: '© 2026 Shihong Wang · All rights reserved', fr: '© 2026 Shihong Wang · Tous droits réservés' },
    backToTop: { zh: '↑ 回到顶部', en: '↑ Back to top', fr: '↑ Haut de page' },
  },

  room: {
    hint: { zh: '拖拽旋转 · 点物品试试 · 滚轮开始导览', en: 'Drag to look around · Click things · Scroll for a tour', fr: 'Glissez pour tourner · Cliquez les objets · Défilez pour la visite' },
    hintTouch: { zh: '拖动旋转 · 双指缩放 · 点物品试试', en: 'Drag to rotate · Pinch to zoom · Tap things', fr: 'Glissez · Pincez pour zoomer · Touchez les objets' },
    menu: { zh: '菜单', en: 'Menu', fr: 'Menu' },
    close: { zh: '关闭', en: 'Close', fr: 'Fermer' },
    back: { zh: '← 回到房间', en: '← Back to the room', fr: '← Retour à la pièce' },
    night: { zh: '关灯', en: 'Lights off', fr: 'Éteindre' },
    day: { zh: '开灯', en: 'Lights on', fr: 'Allumer' },
    tour: { zh: '导览', en: 'Tour', fr: 'Visite' },
    play: { zh: '玩游戏', en: 'Play', fr: 'Jouer' },
    prev: { zh: '上一站', en: 'Back', fr: 'Précédent' },
    next: { zh: '下一站', en: 'Next', fr: 'Suivant' },
    endTour: { zh: '结束导览', en: 'End tour', fr: 'Terminer' },
    open: { zh: '打开这一部分 →', en: 'Open this section →', fr: 'Ouvrir cette section →' },
    toys: { zh: '玩偶', en: 'Toys', fr: 'Figurines' },
    toyFound: { zh: '找到一个玩偶！', en: 'Toy found!', fr: 'Figurine trouvée !' },
    toysDone: { zh: '全部集齐！机箱解锁彩虹灯效', en: 'All collected! Rainbow RGB unlocked', fr: 'Collection complète ! RGB arc-en-ciel débloqué' },
    secret: { zh: '你发现了暗号 ✦', en: 'You found the secret word ✦', fr: 'Mot secret trouvé ✦' },
    gameHelp: { zh: '方向键 / WASD：收集星星，躲开史莱姆', en: 'Arrows / WASD: grab stars, dodge slimes', fr: 'Flèches / ZQSD : étoiles oui, slimes non' },
    gameOver: { zh: '时间到', en: 'Time’s up', fr: 'Temps écoulé' },
    best: { zh: '最高', en: 'Best', fr: 'Record' },
    again: { zh: '再来一局', en: 'Play again', fr: 'Rejouer' },
    quit: { zh: '退出', en: 'Quit', fr: 'Quitter' },
    loading: { zh: '房间加载中…', en: 'Loading the room…', fr: 'Chargement de la pièce…' },
    intro: { zh: '这是我的房间，也是我的作品集。', en: 'This is my room — and my portfolio.', fr: 'Voici ma pièce — et mon portfolio.' },
    stops: [
      { title: { zh: '工作台', en: 'The desk', fr: 'Le bureau' }, text: { zh: '两块屏幕、一把键盘：我做的应用和网站都从这里出来。', en: 'Two screens and a keyboard: every app and site I build starts here.', fr: 'Deux écrans, un clavier : toutes mes applis naissent ici.' } },
      { title: { zh: '主机', en: 'The machine', fr: 'La machine' }, text: { zh: '全栈开发，网络安全工程硕士在读。点一下机箱可以换灯效。', en: 'Full-stack developer, studying network security. Click the case to change its lights.', fr: 'Développeur full-stack, en master cybersécurité. Cliquez le boîtier pour changer ses lumières.' } },
      { title: { zh: '柜子与地图', en: 'The shelf & the map', fr: 'L’étagère et la carte' }, text: { zh: '镜头带我去过的地方都在这幅地图里；柜上的玩偶可以逐个点一遍。', en: 'The map holds the places my camera took me. Try tapping every toy on the shelf.', fr: 'La carte garde les lieux photographiés. Essayez de toucher chaque figurine.' } },
      { title: { zh: '墙上的手稿', en: 'Sketches on the wall', fr: 'Croquis au mur' }, text: { zh: '写代码之外，我喜欢画画、拍风光。想了解我可以从这里开始。', en: 'Beyond code I draw and shoot landscapes. Start here to know me better.', fr: 'Au-delà du code : dessin et paysages. Commencez ici pour me connaître.' } },
    ],
  },

  preloader: {
    subtitle: { zh: 'Développeur full-stack · Paris', en: 'Full-stack Developer · Paris', fr: 'Développeur full-stack · Paris' },
    enter: { zh: '点击进入 · Cliquez pour entrer', en: 'Click to enter · Cliquez pour entrer', fr: 'Cliquez pour entrer' },
  },
} as const;
