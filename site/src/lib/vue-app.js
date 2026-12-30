// In production, Vue only prints its errors, so error reports would miss them. This passes them to the browser, where
// errors.js sees them. It does not import that file, because the components must also start without it.
export default (app) => {
  // Not in the build, where an error must stop it.
  if (import.meta.env.PROD && !import.meta.env.SSR) {
    app.config.errorHandler = (error) => reportError(error);
  }
};
