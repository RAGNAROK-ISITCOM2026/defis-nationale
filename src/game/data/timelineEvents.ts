export interface TimelineEvent {
    id: string;
    year: number;
    title: string;
    category: string;
    description: string;
    detail: string;
    kind: 'documented' | 'imagined';
    source?: string;
    x: number;
    y: number;
}

/** Historical entries are sourced; entries after the present are explicitly imagined. */
export const TIMELINE_EVENTS: TimelineEvent[] = [
    {
        id: 'first-signal', year: 2006, title: 'A first signal goes public', category: 'CONNECTION',
        description: 'A tiny message starts a very large conversation.',
        detail: 'Jack Dorsey sent the first post on the service then called Twttr. A new kind of public, real-time conversation had begun.',
        kind: 'documented', source: 'https://blog.x.com/en/company/nine-years-and-counting', x: 5, y: 38
    },
    {
        id: 'pocket-computer', year: 2007, title: 'The pocket becomes a portal', category: 'INVENTION',
        description: 'Touchscreens bring the internet into everyday life.',
        detail: 'Apple introduced iPhone as a phone, music player, and internet communicator in one touchscreen device.',
        kind: 'documented', source: 'https://www.apple.com/newsroom/2007/01/09Apple-Reinvents-the-Phone-with-iPhone/', x: 12, y: 27
    },
    {
        id: 'higgs', year: 2012, title: 'A missing piece of the universe', category: 'DISCOVERY',
        description: 'The Higgs boson is observed at CERN.',
        detail: 'ATLAS and CMS announced a new particle consistent with the long-sought Higgs boson, confirming a key part of our picture of matter.',
        kind: 'documented', source: 'https://home.cern/science/physics/higgs-boson/', x: 19, y: 43
    },
    {
        id: 'paris-agreement', year: 2015, title: 'A promise shared across borders', category: 'PLANET',
        description: 'Countries agree to work together on climate change.',
        detail: 'The Paris Agreement was adopted by 195 parties. It set a shared direction for limiting warming and strengthening climate action.',
        kind: 'documented', source: 'https://unfccc.int/process-and-meetings/the-paris-agreement', x: 26, y: 30
    },
    {
        id: 'black-hole', year: 2019, title: 'The unseen gets an image', category: 'DISCOVERY',
        description: 'A planet-sized telescope array images a black hole’s shadow.',
        detail: 'The Event Horizon Telescope collaboration revealed the first direct visual evidence of a supermassive black hole and its shadow in galaxy M87.',
        kind: 'documented', source: 'https://eventhorizontelescope.org/press-release-april-10-2019-astronomers-capture-first-image-black-hole', x: 33, y: 41
    },
    {
        id: 'mrna', year: 2020, title: 'A new platform answers an urgent call', category: 'MEDICINE',
        description: 'mRNA vaccines move from decades of research to pandemic response.',
        detail: 'Earlier discoveries about modified mRNA enabled effective COVID-19 vaccines to be developed and approved in 2020.',
        kind: 'documented', source: 'https://www.nobelprize.org/prizes/medicine/2023/advanced-information/', x: 40, y: 25
    },
    {
        id: 'malaria-vaccine', year: 2021, title: 'A first vaccine against malaria', category: 'MEDICINE',
        description: 'WHO recommends a malaria vaccine for children.',
        detail: 'WHO recommended the RTS,S malaria vaccine for children in regions with moderate to high malaria transmission.',
        kind: 'documented', source: 'https://www.who.int/news-room/questions-and-answers/item/q-a-on-rts-s-malaria-vaccine', x: 47, y: 40
    },
    {
        id: 'webb', year: 2022, title: 'A deeper look into the cosmos', category: 'SPACE',
        description: 'The James Webb Space Telescope releases its first images.',
        detail: 'Webb’s first images revealed galaxies, stars, and planetary atmospheres in unprecedented infrared detail.',
        kind: 'documented', source: 'https://science.nasa.gov/mission/webb/webbs-first-images/', x: 54, y: 28
    },
    {
        id: 'crispr-therapy', year: 2023, title: 'Editing a path to treatment', category: 'MEDICINE',
        description: 'The first FDA-approved CRISPR therapy reaches patients.',
        detail: 'The FDA approved Casgevy, the first treatment using CRISPR/Cas9 gene editing, for sickle cell disease.',
        kind: 'documented', source: 'https://www.fda.gov/news-events/press-announcements/fda-approves-first-gene-therapies-treat-patients-sickle-cell-disease', x: 61, y: 43
    },
    {
        id: 'ai-act', year: 2024, title: 'A rulebook for responsible AI', category: 'SHARED FUTURE',
        description: 'The EU AI Act enters into force.',
        detail: 'The European Union’s AI Act established a common, risk-based framework for artificial intelligence across member states.',
        kind: 'documented', source: 'https://commission.europa.eu/news-and-media/news/ai-act-enters-force-2024-08-01_en', x: 68, y: 28
    },
    {
        id: 'nuit-2026', year: 2026, title: 'One night, one human museum', category: 'YOUR MISSION',
        description: 'The 20th Nuit de l’Info invites teams to imagine a museum of human achievement.',
        detail: 'This is your expedition’s present. You and your crew are looking back twenty years and forward twenty more to collect the ideas that help humanity grow.',
        kind: 'documented', source: 'https://www.nuitdelinfo.com/', x: 75, y: 42
    },
    {
        id: 'neighborhood-grids', year: 2030, title: 'The neighbourhood power loop', category: 'ENERGY',
        description: 'Blocks share locally stored clean energy.',
        detail: 'In this imagined chapter, homes, schools, and workshops pass spare solar power to nearby neighbours through a community grid.',
        kind: 'imagined', x: 82, y: 27
    },
    {
        id: 'living-coastlines', year: 2038, title: 'Coastlines learn to breathe again', category: 'RESTORATION',
        description: 'Communities restore wetlands as living coastal protection.',
        detail: 'This future memory imagines cities working with wetlands, reefs, and local knowledge to protect shorelines and bring habitats back.',
        kind: 'imagined', x: 89, y: 42
    },
    {
        id: 'human-archive', year: 2046, title: 'The Human Archive opens', category: 'THE MUSEUM',
        description: 'A museum gathers the ideas that helped humanity move forward.',
        detail: 'This is the future you glimpsed: a living museum where inventions, discoveries, brave experiments, and everyday acts of care are kept for everyone.',
        kind: 'imagined', x: 96, y: 28
    }
];
