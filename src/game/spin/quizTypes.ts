/**
 * Lucky Time Spin quiz data.
 * A text is either one string (same in both languages, e.g. a proper name)
 * or a pair [english, french].
 */
export type Text = string | [en: string, fr: string];

export type SpinQuestion = {
    q: Text;
    /** Exactly four answers. */
    a: [Text, Text, Text, Text];
    /** Index of the correct answer in `a`. */
    c: 0 | 1 | 2 | 3;
    /** Short explanation shown after answering. */
    x: Text;
    /** In a speculative year, marks a question about real present-day science. */
    real?: boolean;
};

export type YearQuiz = {
    year: number;
    /** 2026–2046: imagined scenario from the museum's archive, not historical fact. */
    speculative: boolean;
    /** Ids of the museum achievements this quiz is about (see timeline.json). */
    exhibits: string[];
    /** The year's significance, shown on the results screen. */
    about: Text;
    questions: SpinQuestion[];
};

export const textIn = (text: Text, lang: 'en' | 'fr') => (typeof text === 'string' ? text : lang === 'en' ? text[0] : text[1]);
