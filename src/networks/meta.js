// Meta (Facebook, Instagram, Audience Network): store CTA calls FbPlayableAd.onCTAClick();
// the store URL is configured on the platform side.
export function createNetwork() {
  return {
    name: 'meta',
    ready: () => Promise.resolve(),
    onVisibility: (fn) => {
      const listener = () => fn(!document.hidden);
      document.addEventListener('visibilitychange', listener);
      return () => document.removeEventListener('visibilitychange', listener); // paired exit for the listener
    },
    openStore: () => window.FbPlayableAd?.onCTAClick(),
    gameEnd: () => {},
  };
}
