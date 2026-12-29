// eslint-disable-next-line import/no-cycle
import { decorateMain } from '../../scripts/scripts.js';
import { loadSections } from '../../scripts/aem.js';
import fetchFragment from '../../scripts/fragment-resolver.js';

export async function loadFragment(path) {
  if (!path) return null;

  const result = await fetchFragment(path);
  if (!result) return null;

  const main = document.createElement('main');
  main.innerHTML = result.html;

  // resolve relative media against the origin the fragment came from
  // (hub or localhost), not the current page
  main.querySelectorAll('img[src^="./media_"], source[srcset^="./media_"]').forEach((el) => {
    const attr = el.tagName === 'IMG' ? 'src' : 'srcset';
    el.setAttribute(attr, new URL(el.getAttribute(attr), result.base).href);
  });

  decorateMain(main);
  await loadSections(main);
  return main;
}

export default async function decorate(block) {
  const link = block.querySelector('a');
  const path = link ? link.getAttribute('href') : block.textContent.trim();
  const fragment = await loadFragment(path);
  if (fragment) {
    const fragmentSection = fragment.querySelector(':scope .section');
    if (fragmentSection) {
      block.closest('.section').classList.add(...fragmentSection.classList);
      block.closest('.fragment').replaceWith(...fragment.childNodes);
    }
  }
}
