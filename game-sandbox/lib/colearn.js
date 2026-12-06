// The one place this module reaches into the rest of the Colearn repository, read-only: the
// challenge validator, the vendored mechanics catalogue and the bundled book art.
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');

/** Colearn's own challenge validator and vendored mechanics catalogue — never copied here, so the two can't drift. */
function learningChallenges() {
  return require(path.join(REPO_ROOT, 'scripts', 'lib', 'learning-challenges.js'));
}

/** The app's bundled story art, for reusing real book pictures in concepts. */
function storiesArtDir() {
  return path.join(REPO_ROOT, 'grow-with-freya', 'assets', 'stories');
}

module.exports = { learningChallenges, storiesArtDir };
