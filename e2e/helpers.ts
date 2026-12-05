import { expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** Ouvre une page de l'application (routage par fragment) et attend son titre. */
export async function open(page: Page, path: string) {
  await page.goto(`./#${path}`);
  await expect(page.locator('main h1')).toHaveCount(1);
}

/** Aucune violation d'accessibilité grave ou critique (WCAG 2.1 A et AA). */
export async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id} : ${v.help} (${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')})`)).toEqual([]);
}

/** La page ne déborde pas horizontalement (mise en page adaptée à l'écran). */
export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

/** Remplace le contenu de l'éditeur CodeMirror. */
export async function setEditor(page: Page, text: string) {
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText(text);
}
