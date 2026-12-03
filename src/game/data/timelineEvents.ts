export type Category = 'TECHNOLOGY & AI' | 'MEDICINE & BIOTECH' | 'SPACE & ASTRONOMY' | 'PHYSICS' | 'FUTURES';

export interface TimelineEvent {
    id: string;
    year: number;
    /** Shown instead of `year` when an achievement spans several years. */
    yearLabel?: string;
    title: string;
    category: Category;
    description: string;
    detail: string;
    kind: 'documented' | 'imagined';
    source?: string;
}

export const CATEGORIES: Category[] = ['TECHNOLOGY & AI', 'MEDICINE & BIOTECH', 'SPACE & ASTRONOMY', 'PHYSICS', 'FUTURES'];

/**
 * Major technological and scientific achievements, 2006–2026, followed by
 * three clearly labelled imagined future chapters. Order = walking order in the museum.
 */
export const TIMELINE_EVENTS: TimelineEvent[] = [
    // ── Gallery 1 · The Digital Dawn ──────────────────────────────────
    {
        id: 'aws', year: 2006, title: 'Amazon Web Services and the rise of the cloud', category: 'TECHNOLOGY & AI',
        description: 'Computing power becomes something you rent, not something you own.',
        detail: 'AWS launched storage (S3) and compute (EC2) services that anyone could rent by the hour. Start-ups no longer needed their own data centres, and cloud computing became the foundation of the modern internet.',
        kind: 'documented', source: 'https://en.wikipedia.org/wiki/Amazon_Web_Services'
    },
    {
        id: 'iphone', year: 2007, title: 'Introduction of the iPhone', category: 'TECHNOLOGY & AI',
        description: 'The pocket becomes a portal to the internet.',
        detail: 'Apple introduced the iPhone as a phone, music player and internet communicator in one multi-touch device, setting the template for the modern smartphone.',
        kind: 'documented', source: 'https://www.apple.com/newsroom/2007/01/09Apple-Reinvents-the-Phone-with-iPhone/'
    },
    {
        id: 'bitcoin', year: 2008, title: 'Bitcoin: decentralized digital currency', category: 'TECHNOLOGY & AI',
        description: 'Money that no bank or government controls.',
        detail: 'The pseudonymous Satoshi Nakamoto published the Bitcoin white paper, describing a peer-to-peer electronic cash system secured by a public ledger: the blockchain. The network went live in January 2009.',
        kind: 'documented', source: 'https://bitcoin.org/bitcoin.pdf'
    },
    {
        id: 'kepler', year: 2009, title: 'Kepler Space Telescope launched', category: 'SPACE & ASTRONOMY',
        description: 'A telescope built to find worlds around other stars.',
        detail: 'NASA’s Kepler watched more than 150,000 stars for tiny dips in brightness caused by passing planets. It confirmed thousands of exoplanets and showed that planets are common in our galaxy.',
        kind: 'documented', source: 'https://en.wikipedia.org/wiki/Kepler_space_telescope'
    },
    {
        id: 'higgs', year: 2012, title: 'Higgs boson discovered at CERN', category: 'PHYSICS',
        description: 'The missing piece of the Standard Model is found.',
        detail: 'The ATLAS and CMS experiments at the Large Hadron Collider announced a new particle consistent with the Higgs boson, confirming how fundamental particles acquire mass.',
        kind: 'documented', source: 'https://home.cern/science/physics/higgs-boson'
    },
    {
        id: 'crispr', year: 2012, title: 'CRISPR gene editing', category: 'MEDICINE & BIOTECH',
        description: 'Precise scissors for DNA.',
        detail: 'Jennifer Doudna and Emmanuelle Charpentier showed in 2012 that CRISPR-Cas9 can be programmed to cut DNA at chosen locations, making it possible to modify genes and correct mutations. Its medical applications grew rapidly in the years that followed.',
        kind: 'documented', source: 'https://en.wikipedia.org/wiki/CRISPR_gene_editing'
    },
    {
        id: 'gans', year: 2014, title: 'Generative Adversarial Networks (GANs)', category: 'TECHNOLOGY & AI',
        description: 'Two neural networks compete, and machines learn to create.',
        detail: 'Ian Goodfellow and colleagues introduced GANs: a generator that creates images and a discriminator that judges them. The approach opened the era of AI-generated images.',
        kind: 'documented', source: 'https://arxiv.org/abs/1406.2661'
    },
    {
        id: 'bicep2', year: 2014, title: 'BICEP2: a possible Big Bang signal (later debunked)', category: 'PHYSICS',
        description: 'A thrilling claim, and a lesson in scientific caution.',
        detail: 'The BICEP2 team announced a possible signature of primordial gravitational waves from cosmic inflation. Later analysis with Planck data showed the signal was largely caused by galactic dust. It is a scientific event worth remembering, not a confirmed discovery.',
        kind: 'documented', source: 'https://en.wikipedia.org/wiki/BICEP_and_Keck_Array'
    },
    // ── Gallery 2 · The Intelligence Age ─────────────────────────────
    {
        id: 'alphago', year: 2016, title: 'AlphaGo defeats Lee Sedol', category: 'TECHNOLOGY & AI',
        description: 'A machine masters the most complex board game.',
        detail: 'DeepMind’s AlphaGo beat world champion Lee Sedol 4–1 at Go, a game long thought to need human intuition. Its famous “Move 37” surprised professional players.',
        kind: 'documented', source: 'https://en.wikipedia.org/wiki/AlphaGo_versus_Lee_Sedol'
    },
    {
        id: 'transformer', year: 2017, title: 'Transformer architecture introduced', category: 'TECHNOLOGY & AI',
        description: '“Attention Is All You Need.”',
        detail: 'Researchers at Google introduced the Transformer, a neural network built on attention. It became the foundation for almost every modern language model.',
        kind: 'documented', source: 'https://arxiv.org/abs/1706.03762'
    },
    {
        id: 'twisted-graphene', year: 2018, title: 'Superconductivity in magic-angle twisted graphene', category: 'PHYSICS',
        description: 'Twist two sheets of carbon, and electricity flows without resistance.',
        detail: 'Pablo Jarillo-Herrero’s team at MIT found that two layers of graphene twisted at about 1.1° become superconducting. The discovery launched the field of “twistronics”.',
        kind: 'documented', source: 'https://en.wikipedia.org/wiki/Twistronics'
    },
    {
        id: 'mrna', year: 2020, title: 'mRNA COVID-19 vaccines', category: 'MEDICINE & BIOTECH',
        description: 'Decades of research answer an urgent call.',
        detail: 'Earlier discoveries about modified mRNA enabled highly effective COVID-19 vaccines to be designed, tested and approved within a year of the pandemic beginning.',
        kind: 'documented', source: 'https://www.nobelprize.org/prizes/medicine/2023/advanced-information/'
    },
    {
        id: 'alphafold', year: 2021, title: 'AlphaFold predicts protein structures', category: 'MEDICINE & BIOTECH',
        description: 'A 50-year-old biology problem, largely solved.',
        detail: 'DeepMind announced AlphaFold 2 in 2020 and published its landmark paper in 2021. It predicts the 3D shape of proteins from their amino-acid sequence with near-experimental accuracy.',
        kind: 'documented', source: 'https://www.nature.com/articles/s41586-021-03819-2'
    },
    {
        id: 'jwst', year: 2021, title: 'James Webb Space Telescope launched', category: 'SPACE & ASTRONOMY',
        description: 'The deepest infrared eye ever sent to space.',
        detail: 'Webb launched in December 2021 and released its first scientific images in July 2022, revealing early galaxies, star nurseries and exoplanet atmospheres.',
        kind: 'documented', source: 'https://en.wikipedia.org/wiki/James_Webb_Space_Telescope'
    },
    {
        id: 'chatgpt', year: 2022, title: 'ChatGPT released', category: 'TECHNOLOGY & AI',
        description: 'Conversational AI reaches hundreds of millions of people.',
        detail: 'OpenAI released ChatGPT in November 2022. It became one of the fastest-growing consumer applications in history and brought large language models into everyday life.',
        kind: 'documented', source: 'https://en.wikipedia.org/wiki/ChatGPT'
    },
    {
        id: 'ai-agents', year: 2024, yearLabel: '2024–26', title: 'Rise of autonomous AI agents', category: 'TECHNOLOGY & AI',
        description: 'AI moves from answering questions to completing tasks.',
        detail: 'Between 2024 and 2026, AI systems began planning multi-step work, using tools, writing and running code, and operating software on people’s behalf.',
        kind: 'documented', source: 'https://en.wikipedia.org/wiki/Intelligent_agent'
    },
    // ── Gallery 3 · The Futures Wing (imagined) ──────────────────────
    {
        id: 'neighborhood-grids', year: 2030, title: 'The neighbourhood power loop', category: 'FUTURES',
        description: 'Blocks share locally stored clean energy.',
        detail: 'In this imagined chapter, homes, schools and workshops pass spare solar power to nearby neighbours through a community grid.',
        kind: 'imagined'
    },
    {
        id: 'living-coastlines', year: 2038, title: 'Coastlines learn to breathe again', category: 'FUTURES',
        description: 'Communities restore wetlands as living coastal protection.',
        detail: 'This future memory imagines cities working with wetlands, reefs and local knowledge to protect shorelines and bring habitats back.',
        kind: 'imagined'
    },
    {
        id: 'human-archive', year: 2046, title: 'The Human Archive opens', category: 'FUTURES',
        description: 'A museum gathers the ideas that helped humanity move forward.',
        detail: 'This is the future you glimpsed: a living museum where inventions, discoveries, brave experiments and everyday acts of care are kept for everyone.',
        kind: 'imagined'
    }
];

export const yearText = (event: TimelineEvent) => event.yearLabel ?? String(event.year);
