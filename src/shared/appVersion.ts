/** Reported version. Kept equal to package.json so a build never logs a stale "1.5.2" or "1.5.2-FIX". */
export const APP_VERSION = '1.0.3'
/** User-visible product name (Beta 1.0 rename from "Apex Sim Coach"). Internal ids, appId and the data folder are unchanged. */
export const APP_DISPLAY_NAME = 'Apex Career Sim'
/** User-visible version label. The internal package version stays numeric semver (1.0.0). */
export const APP_VERSION_LABEL = 'Beta 1.0.3'
/** Full user-visible app title with version. */
export const APP_TITLE = `${APP_DISPLAY_NAME} ${APP_VERSION_LABEL}`
