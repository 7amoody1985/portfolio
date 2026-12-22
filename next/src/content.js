/* Every word on the site and in the CV. Facts come from the previous site,
   the earlier CVs and the public READMEs; dates come from the first and last
   working commits of each repo and from the submitted reports.
   After editing, run `npm run cv` to print the CV PDF again. */
export const person = {
  name: 'Mohammed Dasouqi',
  title: 'AI / ML Engineer',
  site: 'https://dasouqi.com',
  description: 'Mohammed Dasouqi is an AI/ML engineer working on deep learning for medical imaging, NLP agents and data-driven backends.',
};

export const links = {
  github: 'https://github.com/7amoody1985',
  linkedin: 'https://linkedin.com/in/mohammeddasouqi',
  email: 'mohammeddasouqi@hotmail.com',
};

export const cvs = [
  { id: 'sa', label: 'Download my CV', file: '/assets/files/Mohammed_Dasouqi_CV.pdf', place: 'Riyadh, Saudi Arabia', phone: '+966 53 862 2526', note: 'Transferable Iqama: can join without new visa sponsorship' },
];

const gh = (name) => `https://github.com/7amoody1985/${name}`;
const report = (name) => `/assets/files/reports/${name}.pdf`;

/* Newest first. `site` is what the page says, `cv` the bullets in the PDF. */
export const projects = [
  {
    id: 'cursor-smoother', title: 'Cursor Smoother', when: 'Dec 2026', year: 2026, kind: 'Windows app', anchor: '#cursor',
    tech: 'C#, .NET Framework, Windows API',
    line: 'Makes slow wireless mice look smooth on fast monitors.',
    links: [['Source code', gh('cursor-smoother')], ['Download', `${gh('cursor-smoother')}/releases/latest`]],
    cv: [
      'Built a Windows tray app that makes low polling rate mice (about 125 Hz) move smoothly on 144–240 Hz monitors, using a low-level mouse hook and a render thread synchronised to each screen refresh',
      'Wrote offline and live tests that measure how evenly the cursor moves at every refresh; released publicly on GitHub',
    ],
  },
  {
    id: 'bmw', title: 'BMW iDrive 7 apps', when: 'Nov 2026', year: 2026, kind: 'In-car software', anchor: '#car',
    tech: 'JavaScript, Python',
    line: 'Classic instrument clusters and other apps for my own X5.',
    links: [['Source code', gh('mgu-apps')]],
    cv: [
      'Developed Heritage Cluster, an app that redraws classic BMW instrument clusters on the 12.3-inch digital cluster of iDrive 7 cars, following the car’s live data, lights and drive mode; tested on my own X5',
      'Published it through my own catalogue for a community app store, and modified an open-source video app to stream in memory instead of writing to the head unit’s flash storage',
    ],
  },
  {
    id: 'portfolio', title: 'This website', cvTitle: 'Personal Portfolio Website', when: 'Jun 2026, rebuilt Dec 2026', short: 'Jun 2026', cvWhen: 'Jun – Dec 2026', year: 2026, kind: 'Web',
    tech: 'Astro, Three.js, Cloudflare Workers, Claude API',
    line: 'First version in June, rebuilt in 3D in December.',
    site: 'One particle cloud that turns into each project, then a dashboard you can operate. It lowers its own detail on slower devices. The assistant in the corner is Claude behind a Cloudflare Worker, limited to what it knows about my work.',
    links: [['Source code', gh('portfolio')]],
    cv: [
      'Built an interactive 3D portfolio in which one particle system morphs between projects on the GPU, with quality that adapts to the visitor’s device',
      'Deployed a serverless AI assistant (Claude behind a Cloudflare Worker) grounded in a curated knowledge base, with rate limiting, daily cost caps and bot protection',
    ],
  },
  {
    id: 'sql', title: 'Chat SQL Agent', when: 'Aug – Sep 2025', year: 2025, kind: 'AI web app', anchor: '#sql',
    tech: 'Python, FastAPI, LlamaIndex, Ollama, SQLAlchemy',
    line: 'Ask a database in plain English, with a local language model.',
    links: [['Source code', gh('chat-sql-agent')]], demo: 'sql',
    cv: [
      'Built a natural-language-to-SQL application that lets non-technical users query relational databases through a FastAPI backend',
      'Integrated LlamaIndex with a locally hosted Ollama LLM for schema reasoning and SQL generation: fully offline, with no per-query API cost',
    ],
  },
  {
    id: 'brain', title: 'Brain Tumor Detection & Segmentation', when: 'Submitted May 2025', short: 'May 2025', year: 2025, kind: 'Final-year project', anchor: '#work',
    tech: 'PyTorch 2.6, YOLO, RepVGG-GELAN, EfficientUNet++, CUDA',
    line: 'Finds tumors in MRI scans, then traces their outline.',
    links: [['Source code', gh('Brain-Tumor-Detection-Segmentation')], ['Report', report('brain-tumor-detection-segmentation')]],
    figures: [['Dice', '93.75%'], ['IoU', '89.44%'], ['Precision', '95.09%'], ['Recall', '95.92%']],
    cv: [
      'Designed and trained a two-stage pipeline on the BR35H MRI dataset (800 scans): a custom RepVGG-GELAN detector feeding a nested EfficientUNet++ segmentation network; Dice 93.75%, IoU 89.44%, precision 95.09% and recall 95.92% on the held-out test set',
      'Met or exceeded the original RepVGG-GELAN paper (precision 98.6% vs 98.2%, AP50:95 73.0% vs 72.3%), training from scratch without pretrained detection weights',
      'Filtered out imprecise circular and elliptical ground-truth masks, improving Dice by 1.5% and removing a systematic bias in predicted masks',
      'Built the full ML pipeline: YOLO-format conversion, detection-to-segmentation cropping, joint augmentation, TensorBoard logging and per-epoch visual validation',
    ],
  },
  {
    id: 'crawler', title: 'Intelligent Web Crawler', when: 'Mar – Apr 2025', year: 2025, kind: 'AI agent, two-person project', anchor: '#crawler',
    tech: 'Python, asyncio/aiohttp, Sentence-BERT, BERT QA',
    line: 'Scores links by meaning and retrains itself as it crawls.',
    links: [['Source code', gh('intelligent-web-crawler')], ['Report', report('intelligent-web-crawler')]], demo: 'crawler',
    figures: [['Precision', '95.4%'], ['Recall', '85.6%'], ['F1', '90.1%']],
    cv: [
      'Built a budget-aware asynchronous crawler that ranks URLs with Sentence-BERT semantic scoring, anchor-text weighting and a BERT-based QA snippet extractor, replacing static breadth-first traversal',
      'Implemented closed-loop online fine-tuning that retrains the embedding and snippet models on data collected mid-crawl, improving relevance in 80% of runs',
      'Averaged 95.4% precision, 85.6% recall and 90.1% F1 across 25 runs, outperforming breadth-first and TF-IDF baselines while keeping semantic diversity above 60%',
    ],
  },
  {
    id: 'autoconnect', title: 'AutoConnect', when: 'Nov – Dec 2024', year: 2024, kind: 'Android app',
    tech: 'Kotlin, Jetpack Compose, Firestore, Retrofit, Google Maps APIs',
    line: 'Roadside assistance with live driver tracking.',
    site: 'A roadside-assistance app with eight screens and separate roles for customers, drivers and admins. Customers watch the driver approach on a live map, and get notified as the tow request moves along.',
    links: [['Source code', gh('AutoConnect')], ['Report', report('autoconnect')]],
    cv: [
      'Designed and built a roadside-assistance Android app with a 4-layer architecture, 8 screens and role-based access for customers, drivers and admins',
      'Implemented live driver tracking through Firestore listeners with 30-second background location sync, plus push notifications for tow-request status',
    ],
  },
  {
    id: 'brick', title: 'Brick Breaker', cvTitle: 'Brick Breaker Game (refactor and extension)', when: 'Oct – Dec 2023', year: 2023, kind: 'Java game',
    tech: 'Java 17, JavaFX, Maven, JUnit 5',
    line: 'Took over a buggy game, fixed 40+ bugs and extended it.',
    site: 'I inherited a buggy JavaFX game and fixed more than 40 bugs, from race conditions to a ball that passed through bricks at speed. Then I split it into clear packages, added tests, and gave it menus, sound and saved games.',
    links: [['Source code', gh('Basic-Brick-Breaker-Game')]], play: true,
    cv: [
      'Inherited a buggy JavaFX codebase and resolved 40+ bugs, including race conditions, inconsistent ball physics and broken hit detection at high speed',
      'Refactored a monolith into focused packages with JUnit 5 tests, and added menus, sound and save/load',
    ],
  },
];
/* The CV leads with the AI work; every entry carries its date. */
export const cvOrder = ['brain', 'crawler', 'sql', 'bmw', 'portfolio', 'cursor-smoother', 'autoconnect', 'brick'];
export const project = (id) => projects.find((p) => p.id === id);

export const jobs = [
  {
    title: 'Automotive Diagnostics Technician', org: 'Digital Engineering, Riyadh', when: 'May 2026', cvWhen: 'May 2026 (1 month)', year: 2026,
    line: 'Traced electronic and software faults with OBD-II and manufacturer tools, and calibrated ECUs.',
    cv: [
      'Diagnosed vehicle electronic and software faults with OBD-II tools and manufacturer software, identifying root causes across multiple vehicle systems',
      'Performed ECU parameter calibration and software updates to bring systems back to manufacturer specification',
    ],
  },
];

export const degree = {
  title: 'BSc (Hons) Software Engineering', org: 'University of Nottingham', result: 'Upper Second Class Honours (2:1)',
  when: 'Sep 2021 – Jul 2025', from: 2021, to: 2025,
};

export const skills = [
  ['Machine learning', 'PyTorch, YOLO, EfficientUNet++, Sentence-BERT, question-answering models, LlamaIndex, Ollama, semantic embeddings, model evaluation'],
  ['Languages', 'Python, JavaScript, Java, Kotlin, C#, C++, PHP, SQL, HTML/CSS'],
  ['Backend and data', 'FastAPI, SQLAlchemy, REST API design, asyncio/aiohttp, Retrofit, MySQL, Firebase/Firestore'],
  ['Foundations', 'Data structures and algorithms, object-oriented design, software development lifecycle, design patterns (Observer, Repository, MVVM)'],
  ['Tools', 'Git/GitHub, CUDA, TensorBoard, Three.js, Astro, Cloudflare Workers, Maven, JUnit 5, Google Maps APIs'],
];
export const languages = 'Arabic (native), English (fluent)';

export const cvSummary = 'AI/ML Engineer with hands-on, end-to-end experience across the machine learning lifecycle, from data preprocessing and model training to evaluation and deployment. Built deep learning systems for medical image analysis (PyTorch, YOLO, EfficientUNet++), NLP and semantic-search pipelines (Sentence-BERT, LlamaIndex, local LLM deployment) and data-driven backends (FastAPI, SQL). Seeking an AI/ML Engineer or Data Engineer role building scalable, production-grade intelligent systems.';

/* What the dial turns through. `cluster` is an image in public/cluster;
   without one the cluster screen is drawn in cockpit.js. */
export const stops = [
  {
    id: 'e-series', app: 'Heritage Cluster', name: 'E-series, night', cluster: 'x5_e53_night', glow: '#ff9a4d',
    text: 'Classic instrument clusters, redrawn for the 12.3-inch digital cluster of an iDrive 7 car. This one is in the manner of the X5 E53 and 5 Series E39.',
    link: { label: 'Heritage Cluster on GitHub', href: gh('mgu-apps') },
  },
  {
    id: 'f-series', app: 'Heritage Cluster', name: 'F-series, night', cluster: 'x5_f15_night', glow: '#ff7a3a',
    text: 'The digital display of the X5 F15 generation, in its Comfort look at night. The app can follow the car’s own lights to switch between day and night.',
    link: { label: 'Heritage Cluster on GitHub', href: gh('mgu-apps') },
  },
  {
    id: 'f-sport', app: 'Heritage Cluster', name: 'F-series, Sport', cluster: 'x5_f15_sport', glow: '#ff4a3a',
    text: 'The Sport face of the same cluster. In the car it follows the drive mode.',
    link: { label: 'Heritage Cluster on GitHub', href: gh('mgu-apps') },
  },
  {
    id: 'f-m', app: 'Heritage Cluster', name: 'F-series M, night', cluster: 'f80_m3', glow: '#e9ecff',
    text: 'The analogue instruments of the M3 F80 and M4 F82, redrawn for a digital screen.',
    link: { label: 'Heritage Cluster on GitHub', href: gh('mgu-apps') },
  },
  {
    id: 'carlink', app: 'CarLink', name: 'Experimental', screen: ['Phone to cluster', 'Shows the turn card on the instrument cluster and as a home-screen widget.'], glow: '#ffb454',
    text: 'Sends the next turn from HudHud or Google Maps on the phone to the middle of the instrument cluster. An early experiment on my own car.',
    link: { label: 'MGU lab on GitHub', href: gh('mgu-apps-lab') },
  },
  {
    id: 'ridetube', app: 'RideTube', name: 'My fork', screen: ['Streams in memory', 'Video never has to be written whole to the head unit’s storage.'], glow: '#ff5a5a',
    text: 'My fork of JustAnotherPU’s video app for iDrive 7. I changed it to stream video in memory instead of writing it to the head unit’s flash storage.',
    link: { label: 'RideTube fork on GitHub', href: gh('ridetube') },
  },
];
