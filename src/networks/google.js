// Google Ads (HTML5 playable in App campaigns): store CTA calls ExitApi.exit(),
// provided by the ad runtime environment.
export function createNetwork() {
  return {
    name: 'google',
    ready: () => Promise.resolve(),
    onVisibility: (fn) => {
      const listener = () => fn(!document.hidden);
      document.addEventListener('visibilitychange', listener);
      return () => document.removeEventListener('visibilitychange', listener); // paired exit for the listener
    },
    openStore: () => window.ExitApi?.exit(),
    gameEnd: () => {},
  };
}
