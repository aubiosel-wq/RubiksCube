import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advancedLessons } from '../dist/advanced.js';
import { lessons } from '../dist/lessons.js';
import { resolveLocale } from '../dist/i18n.js';
import { localizeLessons } from '../dist/lesson-locales.js';

test('the locale follows the share URL, saved preference, browser languages, then English', () => {
  assert.equal(resolveLocale({ requested: 'ja-JP', saved: 'zh-CN', languages: ['en-US'] }), 'ja');
  assert.equal(resolveLocale({ requested: 'unknown', saved: 'zh-Hans', languages: ['en-US'] }), 'zh-CN');
  assert.equal(resolveLocale({ languages: ['fr-FR', 'ja-JP'] }), 'ja');
  assert.equal(resolveLocale({ languages: ['fr-FR'] }), 'en');
});

for (const locale of ['zh-CN', 'ja']) {
  test(`${locale} lesson text covers each stage and demo without changing turn sequences`, () => {
    const localScript = locale === 'ja' ? /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u : /\p{Script=Han}/u;
    const original = [...lessons, ...advancedLessons];
    const localized = localizeLessons(original, locale);
    assert.deepEqual(localized.map(({ id }) => id), original.map(({ id }) => id));
    original.forEach((lesson, i) => {
      const copy = localized[i];
      assert.equal(copy.moves, lesson.moves, lesson.id);
      assert.equal(copy.setup, lesson.setup, lesson.id);
      for (const key of ['heading', 'summary', 'intro', 'tip', 'goalCaption', 'demoCaption']) {
        assert.match(copy[key], localScript, `${lesson.id}.${key}`);
      }
      assert.equal(copy.steps.length, lesson.steps.length, lesson.id);
      copy.steps.forEach(({ title, text }) => {
        assert.match(title, localScript, lesson.id);
        assert.match(text, localScript, lesson.id);
      });
      copy.cases?.forEach((example, index) => {
        assert.equal(example.moves, lesson.cases[index].moves, lesson.id);
        assert.equal(example.setup, lesson.cases[index].setup, lesson.id);
        assert.match(example.text, localScript, lesson.id);
      });
    });
  });
}
