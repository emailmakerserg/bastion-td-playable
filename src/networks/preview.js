// Browser & showcase preview build. Inside the showcase iframe, "store" posts a message to the parent page;
// when opened standalone, it opens the URL in a new tab.
// Adapter contract (shared across all networks):
//   ready() → Promise — environment is ready to display the ad
//   onVisibility(fn(visible)) → unsubscribe — ad became hidden or visible again
//   openStore() — install CTA clicked
//   gameEnd() — gameplay finished
export function createNetwork({ storeUrl }) {
  const embedded = window.parent !== window;
  const tell = (type) => window.parent.postMessage({ source: 'bastion', type }, '*');
  return {
    name: 'preview',
    ready: () => Promise.resolve(),
    onVisibility: (fn) => {
      const listener = () => fn(!document.hidden);
      document.addEventListener('visibilitychange', listener);
      return () => document.removeEventListener('visibilitychange', listener); // paired exit for the listener
    },
    openStore: () => (embedded ? tell('cta') : window.open(storeUrl, '_blank')),
    gameEnd: () => embedded && tell('end'),
  };
}
