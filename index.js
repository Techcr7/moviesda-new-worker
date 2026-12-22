export default {
  async fetch(request, env) {
    // Serve the Moviesda static site through Cloudflare Workers Static Assets.
    return env.ASSETS.fetch(request);
  }
};
