import { guideLayout } from './guideLayout.js';

export const guidePage = {
  title: 'Guide',
  draw: () =>
    guideLayout(
      'guide',
      'Guide',
      'What the numbers mean, how they are calculated, and how to use each page. The examples are batches from the demo and follow today’s date.',
    ),
};
