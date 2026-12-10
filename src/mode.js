/* One test for "picture first, words below" (tall or narrow screens), shared by the
   stylesheet and the 3D camera so they always agree. Keep in step with main.css. */
export const STACKED = '(max-width: 699.98px), (max-aspect-ratio: 999/1000)';
const mq = typeof matchMedia === 'function' ? matchMedia(STACKED) : null;
export const isStacked = () => (mq ? mq.matches : false);
