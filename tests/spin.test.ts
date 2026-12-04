import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIRST_YEAR, LAST_YEAR, QUIZZES, SPIN_YEARS, randomYear, rankFor } from '../src/game/spin/spin.ts';
import type { Text } from '../src/game/spin/quizTypes.ts';

const filled = (t: Text) => (typeof t === 'string' ? t.trim().length > 0 : t[0].trim().length > 0 && t[1].trim().length > 0);

test('the wheel holds every year from 2006 to 2046', () => {
    assert.equal(SPIN_YEARS.length, 41);
    assert.equal(SPIN_YEARS[0], 2006);
    assert.equal(SPIN_YEARS.at(-1), 2046);
});

test('every year has its own quiz of 5 questions with 4 answers each', () => {
    const seen = new Set<string>();
    for (const year of SPIN_YEARS) {
        const quiz = QUIZZES[year];
        assert.ok(quiz, `missing quiz for ${year}`);
        assert.equal(quiz.year, year);
        assert.equal(quiz.speculative, year >= 2026, `${year} speculative flag`);
        assert.ok(filled(quiz.about), `${year} needs a significance text`);
        assert.equal(quiz.questions.length, 5, `${year} must have 5 questions`);
        for (const q of quiz.questions) {
            assert.equal(q.a.length, 4, `${year}: 4 answers`);
            assert.ok(q.c >= 0 && q.c <= 3, `${year}: valid correct index`);
            assert.ok(filled(q.q) && filled(q.x) && q.a.every(filled), `${year}: every text in both languages`);
            const answers = q.a.map(a => (typeof a === 'string' ? a : a[0]));
            assert.equal(new Set(answers).size, 4, `${year}: answers must differ`);
            const key = typeof q.q === 'string' ? q.q : q.q[0];
            assert.ok(!seen.has(key), `duplicate question: ${key}`);
            seen.add(key);
        }
    }
});

test('the random year is always in range and covers the whole wheel', () => {
    const hits = new Set<number>();
    for (let i = 0; i < 20000; i++) {
        const y = randomYear();
        assert.ok(Number.isInteger(y) && y >= FIRST_YEAR && y <= LAST_YEAR);
        hits.add(y);
    }
    assert.equal(hits.size, 41);
});

test('result titles follow the score bands', () => {
    assert.equal(rankFor(50), 'master');
    assert.equal(rankFor(40), 'master');
    assert.equal(rankFor(30), 'explorer');
    assert.equal(rankFor(39), 'explorer');
    assert.equal(rankFor(20), 'discoverer');
    assert.equal(rankFor(10), 'rookie');
    assert.equal(rankFor(0), 'rookie');
});

test('every quiz is about museum achievements, and every achievement has a quiz', async () => {
    const { default: timeline } = await import('../src/game/data/timeline.json', { with: { type: 'json' } });
    const ids = new Set(timeline.map((e: { id: string }) => e.id));
    const covered = new Set<string>();
    for (const year of SPIN_YEARS) {
        const quiz = QUIZZES[year];
        assert.ok(quiz.exhibits.length > 0, `${year} must be linked to at least one exhibit`);
        for (const id of quiz.exhibits) { assert.ok(ids.has(id), `${year}: unknown exhibit ${id}`); covered.add(id); }
        const own = timeline.filter((e: { year: number }) => e.year === year).map((e: { id: string }) => e.id);
        for (const id of own) assert.ok(quiz.exhibits.includes(id), `${year} quiz must cover its own exhibit ${id}`);
    }
    assert.equal(covered.size, ids.size);
});
