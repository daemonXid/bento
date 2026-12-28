// Where the web version is, whatever page of it this is: a walkthrough has its own (/try/map/). In the app, and in
// tests with no page at all, it's just here.
export const TRY =
  (typeof location === 'undefined' ? null : /^.*\/try\//.exec(location.pathname)?.[0]) || './';
